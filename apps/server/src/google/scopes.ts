/**
 * OAuth scopes (PLAN.md section 5). Changing these lists is a deliberate decision:
 * the scope test fails if anything is added.
 */

/** App sign-in: who can use the app. Identity only. */
export const SIGN_IN_SCOPES = ["openid", "email", "profile"] as const;

/** One-time grant for the AEnewjob@gmail.com mailbox and Drive. */
export const MAILBOX_SCOPES = [
  "openid",
  "email", // to confirm the grant came from the mailbox account and not someone else's
  "https://www.googleapis.com/auth/gmail.modify", // read emails and apply the processed labels
  "https://www.googleapis.com/auth/gmail.send", // send, only when Dean presses Send
  "https://www.googleapis.com/auth/drive.file", // files and folders the app creates, or that are picked in Google Picker
] as const;

export const REQUIRED_MAILBOX_SCOPES = MAILBOX_SCOPES.filter((s) => s.startsWith("https://"));

/** Returns the required scopes that Google did not grant (the user can untick boxes on the consent screen). */
export function missingScopes(granted: string[]): string[] {
  const have = new Set(granted);
  return REQUIRED_MAILBOX_SCOPES.filter((s) => !have.has(s));
}
