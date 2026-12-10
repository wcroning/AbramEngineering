import type { JobStatus } from "@ae/rules";

export interface JobRow {
  id: string;
  status: JobStatus;
  customer: string | null;
  vehicle: string;
  vins: string[];
  location: string | null;
  inspectionDate: string | null;
  partBConfirmedPct: number;
  measurementsEnteredPct: number;
  openFlags: number;
}

export interface JobQuery {
  status: JobStatus | "";
  q: string;
  showClosed: boolean;
  sort: "date" | "id";
  dir: "asc" | "desc";
}

export const DEFAULT_QUERY: JobQuery = { status: "", q: "", showClosed: false, sort: "date", dir: "asc" };

export function jobsUrl(query: JobQuery): string {
  const p = new URLSearchParams();
  if (query.status) p.set("status", query.status);
  if (query.q.trim()) p.set("q", query.q.trim());
  if (query.showClosed) p.set("showClosed", "true");
  p.set("sort", query.sort);
  p.set("dir", query.dir);
  return `/api/jobs?${p.toString()}`;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin" });
  if (res.status === 401) throw new SignedOutError();
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return (await res.json()) as T;
}

export class SignedOutError extends Error {
  constructor() {
    super("Signed out");
  }
}

export const api = {
  me: () => getJson<{ signedIn: boolean; email: string | null; devLogin: boolean }>("/auth/me"),
  jobs: (q: JobQuery) => getJson<JobRow[]>(jobsUrl(q)),
  googleStatus: () =>
    getJson<{ mailbox: string; connected: boolean; grantedAt: string | null; missingScopes: string[]; lastError: string | null }>(
      "/api/google/status",
    ),
  logout: () => fetch("/auth/logout", { method: "POST" }),
  devLogin: () => fetch("/auth/dev-login", { method: "POST" }),
};
