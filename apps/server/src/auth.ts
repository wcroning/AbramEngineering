import { and, eq, gt } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AppConfig } from "./config.js";
import { randomToken, sha256 } from "./crypto.js";
import type { Db } from "./db/client.js";
import { appSession, oauthState } from "./db/schema.js";

export const SESSION_COOKIE = "ae_session";
const SESSION_DAYS = 30;

export function isAllowed(cfg: AppConfig, email: string): boolean {
  return cfg.ALLOWED_EMAILS.includes(email.trim().toLowerCase());
}

export async function startSession(db: Db, reply: FastifyReply, cfg: AppConfig, email: string) {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(appSession).values({ tokenHash: sha256(token), email: email.toLowerCase(), expiresAt });
  reply.setCookie(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: cfg.APP_URL.startsWith("https://"),
    expires: expiresAt,
  });
}

export async function sessionEmail(db: Db, req: FastifyRequest): Promise<string | null> {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const [s] = await db
    .select()
    .from(appSession)
    .where(and(eq(appSession.tokenHash, sha256(token)), gt(appSession.expiresAt, new Date())))
    .limit(1);
  return s?.email ?? null;
}

export async function endSession(db: Db, req: FastifyRequest, reply: FastifyReply) {
  const token = req.cookies[SESSION_COOKIE];
  if (token) {
    // Sessions are auth records, not job data: expiring them is how sign-out works.
    await db.update(appSession).set({ expiresAt: new Date(0) }).where(eq(appSession.tokenHash, sha256(token)));
  }
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}

export async function newState(db: Db, purpose: "login" | "mailbox", email?: string): Promise<string> {
  const state = randomToken();
  await db.insert(oauthState).values({ state, purpose, email, expiresAt: new Date(Date.now() + 10 * 60_000) });
  return state;
}

/** Checks a returned OAuth state once; it cannot be replayed. */
export async function takeState(db: Db, state: string | undefined, purpose: "login" | "mailbox") {
  if (!state) return null;
  const [row] = await db
    .update(oauthState)
    .set({ expiresAt: new Date(0) })
    .where(and(eq(oauthState.state, state), eq(oauthState.purpose, purpose), gt(oauthState.expiresAt, new Date())))
    .returning();
  return row ?? null;
}

