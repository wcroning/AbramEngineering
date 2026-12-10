import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import { STATUS_LABELS, STATUSES } from "@ae/rules";
import { eq } from "drizzle-orm";
import Fastify, { type FastifyInstance } from "fastify";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { endSession, isAllowed, newState, sessionEmail, startSession, takeState } from "./auth.js";
import { settings, type AppConfig } from "./config.js";
import { encrypt } from "./crypto.js";
import type { Db } from "./db/client.js";
import { auditEvent, googleCredential } from "./db/schema.js";
import type { OAuthProvider } from "./google/oauth.js";
import { MAILBOX_SCOPES, SIGN_IN_SCOPES, missingScopes } from "./google/scopes.js";
import { isStatus, listJobs } from "./jobs.js";

export interface AppDeps {
  db: Db;
  config: AppConfig;
  oauth: OAuthProvider;
  webDist?: string;
}

declare module "fastify" {
  interface FastifyRequest {
    userEmail?: string;
  }
}

const JobsQuery = z.object({
  status: z.string().optional(),
  q: z.string().max(200).optional(),
  showClosed: z.enum(["true", "false"]).optional(),
  sort: z.enum(["date", "id"]).optional(),
  dir: z.enum(["asc", "desc"]).optional(),
});

export async function buildApp({ db, config, oauth, webDist }: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: config.NODE_ENV === "development" ? { level: "info" } : config.NODE_ENV === "production" });
  await app.register(cookie);

  const loginRedirect = `${config.APP_URL}/auth/callback`;
  const mailboxRedirect = `${config.APP_URL}/google/callback`;

  // Everything under /api and /google needs a signed-in, allowed user.
  app.addHook("onRequest", async (req, reply) => {
    if (!req.url.startsWith("/api/") && !req.url.startsWith("/google/")) return;
    const email = await sessionEmail(db, req);
    if (!email || !isAllowed(config, email)) return reply.code(401).send({ error: "Sign in required" });
    req.userEmail = email;
  });

  // ---------- App sign-in ----------
  app.get("/auth/login", async (_req, reply) => {
    const state = await newState(db, "login");
    return reply.redirect(oauth.authUrl({ scopes: SIGN_IN_SCOPES, state, redirectUri: loginRedirect, offline: false }));
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>("/auth/callback", async (req, reply) => {
    if (req.query.error || !req.query.code) return reply.redirect("/?signin=cancelled");
    if (!(await takeState(db, req.query.state, "login"))) return reply.code(400).send({ error: "Sign-in link expired. Try again." });
    const who = await oauth.exchange(req.query.code, loginRedirect);
    if (!who.emailVerified || !isAllowed(config, who.email)) {
      await db.insert(auditEvent).values({ actor: who.email, action: "signin.refused" });
      return reply.redirect("/?signin=not-allowed");
    }
    await startSession(db, reply, config, who.email);
    await db.insert(auditEvent).values({ actor: who.email, action: "signin" });
    return reply.redirect("/");
  });

  // Development only: sign in without Google. loadConfig refuses DEV_LOGIN_EMAIL in production.
  if (config.NODE_ENV !== "production" && config.DEV_LOGIN_EMAIL) {
    app.post("/auth/dev-login", async (_req, reply) => {
      if (!isAllowed(config, config.DEV_LOGIN_EMAIL)) return reply.code(403).send({ error: "DEV_LOGIN_EMAIL is not in ALLOWED_EMAILS" });
      await startSession(db, reply, config, config.DEV_LOGIN_EMAIL);
      return { ok: true };
    });
  }

  app.post("/auth/logout", async (req, reply) => {
    await endSession(db, req, reply);
    return { ok: true };
  });

  app.get("/auth/me", async (req) => {
    const email = await sessionEmail(db, req);
    const allowed = !!email && isAllowed(config, email);
    return { signedIn: allowed, email: allowed ? email : null, devLogin: config.NODE_ENV !== "production" && !!config.DEV_LOGIN_EMAIL };
  });

  // ---------- One-time grant for the mailbox account ----------
  app.get("/google/connect", async (req, reply) => {
    const state = await newState(db, "mailbox", req.userEmail);
    return reply.redirect(
      oauth.authUrl({ scopes: MAILBOX_SCOPES, state, redirectUri: mailboxRedirect, offline: true, loginHint: config.MAILBOX_ADDRESS }),
    );
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>("/google/callback", async (req, reply) => {
    if (req.query.error || !req.query.code) return reply.redirect("/?google=cancelled");
    if (!(await takeState(db, req.query.state, "mailbox"))) return reply.code(400).send({ error: "Link expired. Try again." });
    const grant = await oauth.exchange(req.query.code, mailboxRedirect);
    if (grant.email !== config.MAILBOX_ADDRESS.toLowerCase()) return reply.redirect("/?google=wrong-account");
    if (missingScopes(grant.grantedScopes).length) return reply.redirect("/?google=missing-permissions");
    if (!grant.refreshToken) return reply.redirect("/?google=no-refresh-token");
    const values = {
      account: grant.email,
      scopes: grant.grantedScopes,
      refreshTokenEnc: encrypt(grant.refreshToken, config.TOKEN_ENC_KEY),
      grantedBy: req.userEmail!,
      grantedAt: new Date(),
      lastError: null,
    };
    await db.insert(googleCredential).values(values).onConflictDoUpdate({ target: googleCredential.account, set: values });
    await db.insert(auditEvent).values({ actor: req.userEmail!, action: "google.connected", after: { account: grant.email, scopes: grant.grantedScopes } });
    return reply.redirect("/?google=connected");
  });

  // ---------- API ----------
  app.get("/api/google/status", async () => {
    const [cred] = await db.select().from(googleCredential).where(eq(googleCredential.account, config.MAILBOX_ADDRESS.toLowerCase()));
    return {
      mailbox: config.MAILBOX_ADDRESS,
      connected: !!cred && !cred.lastError,
      grantedAt: cred?.grantedAt ?? null,
      missingScopes: cred ? missingScopes(cred.scopes) : [],
      lastError: cred?.lastError ?? null,
    };
  });

  app.get("/api/meta", async () => ({
    statuses: STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
    homeBase: settings.homeBase,
  }));

  app.get("/api/jobs", async (req, reply) => {
    const parsed = JobsQuery.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: "Bad query" });
    const q = parsed.data;
    if (q.status && !isStatus(q.status)) return reply.code(400).send({ error: "Unknown status" });
    return listJobs(db, {
      status: q.status && isStatus(q.status) ? q.status : undefined,
      q: q.q,
      showClosed: q.showClosed === "true",
      sort: q.sort,
      dir: q.dir,
    });
  });

  // ---------- Web app ----------
  const dist = webDist ?? fileURLToPath(new URL("../../web/dist", import.meta.url));
  if (existsSync(dist)) {
    await app.register(fastifyStatic, { root: dist, wildcard: false });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === "GET" && !req.url.startsWith("/api/")) return reply.sendFile("index.html");
      return reply.code(404).send({ error: "Not found" });
    });
  }

  return app;
}
