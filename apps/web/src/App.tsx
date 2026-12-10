import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { JobList } from "./components/JobList";

type Me = Awaited<ReturnType<typeof api.me>>;
type Google = Awaited<ReturnType<typeof api.googleStatus>>;

const NOTICES: Record<string, string> = {
  "signin=not-allowed": "That Google account isn’t allowed to use this app.",
  "signin=cancelled": "Sign-in was cancelled.",
  "google=connected": "Gmail and Drive are connected.",
  "google=wrong-account": "That wasn’t the jobs mailbox. Choose the AEnewjob@gmail.com account when Google asks.",
  "google=missing-permissions": "Google didn’t give every permission. Connect again and leave all the boxes ticked.",
  "google=no-refresh-token": "Google didn’t return a lasting grant. Remove the app in the Google account’s security settings, then connect again.",
  "google=cancelled": "Connecting Google was cancelled.",
};

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [google, setGoogle] = useState<Google | null>(null);
  const notice = Object.entries(NOTICES).find(([k]) => location.search.includes(k))?.[1];

  useEffect(() => {
    api.me().then(setMe).catch(() => setMe({ signedIn: false, email: null, devLogin: false }));
  }, []);
  useEffect(() => {
    if (me?.signedIn) api.googleStatus().then(setGoogle).catch(() => setGoogle(null));
  }, [me?.signedIn]);
  const loadJobs = useCallback(api.jobs, []);

  if (!me) return <div className="loading">Loading…</div>;

  return (
    <div className="app">
      <header className="top">
        <h1>
          Abram Engineering <small>Jobs</small>
        </h1>
        {me.signedIn && (
          <div className="who">
            <span>{me.email}</span>
            <button type="button" className="link" onClick={() => api.logout().then(() => location.assign("/"))}>
              Sign out
            </button>
          </div>
        )}
      </header>
      {notice && <p className="notice">{notice}</p>}

      {!me.signedIn ? (
        <div className="signin">
          <p>Sign in with the Google account that’s allowed to use this app.</p>
          <a className="btn" href="/auth/login">
            Sign in with Google
          </a>
          {me.devLogin && (
            <button type="button" className="btn ghost" onClick={() => api.devLogin().then(() => location.assign("/"))}>
              Development sign-in
            </button>
          )}
        </div>
      ) : (
        <>
          {google && !google.connected && (
            <div className="banner">
              <span>
                Gmail and Drive for <strong>{google.mailbox}</strong> aren’t connected yet
                {google.lastError ? ` (${google.lastError})` : ""}. The app can’t read new jobs until they are.
              </span>
              <a className="btn small" href="/google/connect">
                Connect {google.mailbox}
              </a>
            </div>
          )}
          <JobList load={loadJobs} />
        </>
      )}
    </div>
  );
}
