/** Job IDs: AE-00001, AE-00002 ... At least five digits; never reused. */
export const JOB_ID_PREFIX = "AE-";
const JOB_ID_RE = /^AE-(\d{5,})$/;

export function formatJobId(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error(`Job sequence must be a positive integer, got ${seq}`);
  return `${JOB_ID_PREFIX}${String(seq).padStart(5, "0")}`;
}

export function parseJobId(id: string): number | null {
  const m = JOB_ID_RE.exec(id.trim().toUpperCase());
  return m ? Number(m[1]) : null;
}

/** Finds job IDs in free text such as an email subject ("Re: AE-00012 inspection"). */
export function findJobIds(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\bAE[-\s]?(\d{5,})\b/gi)) out.add(formatJobId(Number(m[1])));
  return [...out];
}

/** Sort helper: numeric order, so AE-100000 sorts after AE-99999. */
export function compareJobIds(a: string, b: string): number {
  return (parseJobId(a) ?? 0) - (parseJobId(b) ?? 0);
}
