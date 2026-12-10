import { OAuth2Client } from "google-auth-library";

export interface OAuthResult {
  email: string;
  emailVerified: boolean;
  name?: string;
  refreshToken?: string;
  grantedScopes: string[];
}

/** The small part of Google OAuth the app uses. Faked in tests. */
export interface OAuthProvider {
  authUrl(opts: { scopes: readonly string[]; state: string; redirectUri: string; offline: boolean; loginHint?: string }): string;
  exchange(code: string, redirectUri: string): Promise<OAuthResult>;
}

export function googleOAuth(clientId: string, clientSecret: string): OAuthProvider {
  return {
    authUrl({ scopes, state, redirectUri, offline, loginHint }) {
      const client = new OAuth2Client({ clientId, clientSecret, redirectUri });
      return client.generateAuthUrl({
        scope: [...scopes],
        state,
        access_type: offline ? "offline" : "online",
        prompt: offline ? "consent" : "select_account",
        include_granted_scopes: false,
        login_hint: loginHint,
      });
    },
    async exchange(code, redirectUri) {
      const client = new OAuth2Client({ clientId, clientSecret, redirectUri });
      const { tokens } = await client.getToken(code);
      if (!tokens.id_token) throw new Error("Google did not return an ID token");
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const p = ticket.getPayload();
      if (!p?.email) throw new Error("Google did not return an email address");
      return {
        email: p.email.toLowerCase(),
        emailVerified: p.email_verified === true,
        name: p.name,
        refreshToken: tokens.refresh_token ?? undefined,
        grantedScopes: (tokens.scope ?? "").split(" ").filter(Boolean),
      };
    },
  };
}
