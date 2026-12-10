/** Business time zone. Every "day" in the app (folder dates, file dates) is a Sydney day. */
export const BUSINESS_TZ = "Australia/Sydney";

/** Calendar parts of an instant in the business time zone. */
export function sydneyParts(at: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone: BUSINESS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/** ddmmyy in Sydney time, e.g. 10 Dec 2026 -> "101226". */
export function ddmmyy(at: Date): string {
  const { year, month, day } = sydneyParts(at);
  return `${String(day).padStart(2, "0")}${String(month).padStart(2, "0")}${String(year % 100).padStart(2, "0")}`;
}
