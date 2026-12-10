import { randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { decrypt } from "./crypto.js";
import { connectMemory, type Db } from "./db/client.js";
import { googleCredential } from "./db/schema.js";
import { seedDemo } from "./demo/sample.js";
import type { OAuthProvider, OAuthResult } from "./google/oauth.js";
import { MAILBOX_SCOPES, REQUIRED_MAILBOX_SCOPES, SIGN_IN_SCOPES } from "./google/scopes.js";

const KEY = randomBytes(32).toString("base64");
const config = loadConfig({
  NODE_ENV: "test",
  APP_URL: "https://ae.example",
  ALLOWED_EMAILS: "dean@abramengineering.com.au, Wayne@example.com",
  TOKEN_ENC_KEY: KEY,
  MAILBOX_ADDRESS: "AEnewjob@gmail.com",
});

/** Fake Google: the "code" is the account that signs in, so tests can choose who it is. */
let nextResult: Partial<OAuthResult> = {};
const authUrls: { scopes: readonly string[]; offline: boolean; loginHint?: string; state: string }[] = [];
const fakeOAuth: OAuthProvider = {
  authUrl(o) {
    authUrls.push(o);
    return `https://accounts.example/auth?state=${o.state}`;
  },
  async exchange(code) {
    return { email: code, emailVerified: true, grantedScopes: [], ...nextResult };
  },
};

let app: FastifyInstance;
let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await connectMemory());
  await seedDemo(db);
  app = await buildApp({ db, config, oauth: fakeOAuth, webDist: "/nonexistent" });
});
afterAll(async () => {
  await app.close();
  await close();
});

async function signIn(email: string): Promise<string | null> {
  const start = await app.inject({ method: "GET", url: "/auth/login" });
  const state = new URL(start.headers.location as string).searchParams.get("state")!;
  nextResult = {};
  const cb = await app.inject({ method: "GET", url: `/auth/callback?code=${encodeURIComponent(email)}&state=${state}` });
  const set = cb.headers["set-cookie"];
  const c = (Array.isArray(set) ? set : [set]).find((x) => x?.startsWith("ae_session="));
  return c ? c.split(";")[0]! : null;
}

describe("sign-in", () => {
  it("asks Google for identity scopes only", async () => {
    await app.inject({ method: "GET", url: "/auth/login" });
    expect(authUrls.at(-1)!.scopes).toEqual(["openid", "email", "profile"]);
    expect(authUrls.at(-1)!.offline).toBe(false);
  });
  it("lets an allowed user in, case-insensitively", async () => {
    const cookie = await signIn("Dean@AbramEngineering.com.au");
    expect(cookie).toBeTruthy();
    const me = await app.inject({ method: "GET", url: "/auth/me", headers: { cookie: cookie! } });
    expect(me.json()).toMatchObject({ signedIn: true, email: "dean@abramengineering.com.au" });
  });
  it("refuses an address that is not on the allowlist", async () => {
    expect(await signIn("someone@else.example")).toBeNull();
  });
  it("refuses a replayed or unknown state", async () => {
    const res = await app.inject({ method: "GET", url: "/auth/callback?code=dean@abramengineering.com.au&state=forged" });
    expect(res.statusCode).toBe(400);
  });
  it("protects the API", async () => {
    expect((await app.inject({ method: "GET", url: "/api/jobs" })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/google/connect" })).statusCode).toBe(401);
  });
  it("signs out", async () => {
    const cookie = await signIn("dean@abramengineering.com.au");
    await app.inject({ method: "POST", url: "/auth/logout", headers: { cookie: cookie! } });
    expect((await app.inject({ method: "GET", url: "/api/jobs", headers: { cookie: cookie! } })).statusCode).toBe(401);
  });
  it("has no dev login unless configured", async () => {
    expect((await app.inject({ method: "POST", url: "/auth/dev-login" })).statusCode).toBe(404);
  });
});

describe("Google grant for the mailbox", () => {
  it("requests exactly read-and-label Gmail, send Gmail and Drive file access", () => {
    expect([...REQUIRED_MAILBOX_SCOPES].sort()).toEqual([
      "https://www.googleapis.com/auth/drive.file",
      "https://www.googleapis.com/auth/gmail.modify",
      "https://www.googleapis.com/auth/gmail.send",
    ]);
    expect(MAILBOX_SCOPES.filter((s) => !s.startsWith("https://"))).toEqual(["openid", "email"]);
    expect(SIGN_IN_SCOPES).not.toContain("https://www.googleapis.com/auth/gmail.modify");
  });

  async function connect(cookie: string, result: Partial<OAuthResult>) {
    const start = await app.inject({ method: "GET", url: "/google/connect", headers: { cookie } });
    const last = authUrls.at(-1)!;
    expect(last.scopes).toEqual(MAILBOX_SCOPES);
    expect(last.offline).toBe(true);
    expect(last.loginHint).toBe("AEnewjob@gmail.com");
    const state = new URL(start.headers.location as string).searchParams.get("state")!;
    nextResult = result;
    return app.inject({ method: "GET", url: `/google/callback?code=x&state=${state}`, headers: { cookie } });
  }

  it("refuses a grant from the wrong Google account", async () => {
    const cookie = (await signIn("dean@abramengineering.com.au"))!;
    const res = await connect(cookie, { email: "dean@gmail.com", refreshToken: "r", grantedScopes: [...MAILBOX_SCOPES] });
    expect(res.headers.location).toBe("/?google=wrong-account");
  });
  it("refuses a grant with a permission unticked", async () => {
    const cookie = (await signIn("dean@abramengineering.com.au"))!;
    const res = await connect(cookie, {
      email: "aenewjob@gmail.com",
      refreshToken: "r",
      grantedScopes: MAILBOX_SCOPES.filter((s) => !s.endsWith("gmail.send")),
    });
    expect(res.headers.location).toBe("/?google=missing-permissions");
  });
  it("stores the refresh token encrypted and reports connected", async () => {
    const cookie = (await signIn("dean@abramengineering.com.au"))!;
    const res = await connect(cookie, { email: "aenewjob@gmail.com", refreshToken: "refresh-123", grantedScopes: [...MAILBOX_SCOPES] });
    expect(res.headers.location).toBe("/?google=connected");
    const [cred] = await db.select().from(googleCredential);
    expect(cred!.refreshTokenEnc).not.toContain("refresh-123");
    expect(decrypt(cred!.refreshTokenEnc, KEY)).toBe("refresh-123");
    const status = await app.inject({ method: "GET", url: "/api/google/status", headers: { cookie } });
    expect(status.json()).toMatchObject({ connected: true, missingScopes: [] });
  });
});

describe("jobs API", () => {
  it("lists, filters and searches", async () => {
    const cookie = (await signIn("wayne@example.com"))!;
    const get = (qs: string) => app.inject({ method: "GET", url: `/api/jobs${qs}`, headers: { cookie } }).then((r) => r.json());
    expect((await get("")).map((j: { id: string }) => j.id)).not.toContain("AE-00004");
    expect((await get("?showClosed=true")).map((j: { id: string }) => j.id)).toContain("AE-00004");
    expect((await get("?status=scheduled")).map((j: { id: string }) => j.id)).toEqual(["AE-00001"]);
    expect((await get("?q=438512")).map((j: { id: string }) => j.id)).toEqual(["AE-00002"]);
  });
  it("rejects an unknown status", async () => {
    const cookie = (await signIn("wayne@example.com"))!;
    const res = await app.inject({ method: "GET", url: "/api/jobs?status=sent_to_dean", headers: { cookie } });
    expect(res.statusCode).toBe(400);
  });
});

describe("configuration", () => {
  it("refuses the development login in production", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "production",
        DEV_LOGIN_EMAIL: "dean@abramengineering.com.au",
        DATABASE_URL: "postgres://x",
        GOOGLE_CLIENT_ID: "a",
        GOOGLE_CLIENT_SECRET: "b",
        TOKEN_ENC_KEY: KEY,
        SESSION_SECRET: "s",
        ALLOWED_EMAILS: "dean@abramengineering.com.au",
      }),
    ).toThrow(/DEV_LOGIN_EMAIL/);
  });
  it("requires secrets and an allowlist in production", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow();
  });
});
