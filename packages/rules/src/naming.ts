import { ddmmyy } from "./dates.js";

export const JOB_SUBFOLDERS = [
  "01 Request",
  "02 Site",
  "03 Drawings",
  "04 Part B",
  "05 Issued",
  "06 Confirmation",
] as const;
export type JobSubfolder = (typeof JOB_SUBFOLDERS)[number];

export const CUSTOMER_TO_CONFIRM = "Customer to confirm";

/**
 * Makes text safe for a Drive file or folder name that may also be synced to Windows
 * (Drive for desktop): characters Windows forbids become "-", whitespace collapses.
 */
export function safeName(text: string): string {
  return text
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "")
    .trim();
}

/** `<Job ID> <Customer name> <ddmmyy>`; the date is the day the job was created (Sydney). */
export function jobFolderName(jobId: string, customerName: string | null | undefined, createdAt: Date): string {
  const customer = safeName(customerName ?? "") || CUSTOMER_TO_CONFIRM;
  return `${jobId} ${customer} ${ddmmyy(createdAt)}`;
}

function seqLabel(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new Error(`Sequence must be a positive integer, got ${n}`);
  return String(n).padStart(2, "0");
}

/** `<Job ID> <photo item> <nn>.jpg`, e.g. "AE-00001 Compliance plate 01.jpg". */
export function photoFileName(jobId: string, item: string, n: number): string {
  const label = safeName(item);
  if (!label) throw new Error("Photo item label is required");
  return `${jobId} ${label} ${seqLabel(n)}.jpg`;
}

/** Next photo number for an item, given the numbers already used for that item. */
export function nextPhotoNumber(used: number[]): number {
  return used.length ? Math.max(...used) + 1 : 1;
}

/** `<Job ID> Part B v01 <ddmmyy>.docx`; the date is the day the version was generated. */
export function partBFileName(jobId: string, version: number, generatedAt: Date, ext: "docx" | "pdf" = "docx"): string {
  return `${jobId} Part B ${partBVersionLabel(version)} ${ddmmyy(generatedAt)}.${ext}`;
}

export function partBVersionLabel(version: number): string {
  return `v${seqLabel(version)}`;
}

/** Versions only ever go up; earlier files are never overwritten. */
export function nextPartBVersion(existing: number[]): number {
  return existing.length ? Math.max(...existing) + 1 : 1;
}

export function parsePartBFileName(name: string): { jobId: string; version: number; date: string } | null {
  const m = /^(AE-\d{5,}) Part B v(\d{2,}) (\d{6})\.(docx|pdf)$/.exec(name);
  return m ? { jobId: m[1]!, version: Number(m[2]), date: m[3]! } : null;
}
