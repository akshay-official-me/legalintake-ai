/** One date format everywhere a person reads: "9 Dec 2026". Stored values and CSV files stay ISO. */
export function niceDate(iso: string): string {
  const t = Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(t) ? iso : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep");
}
/** "1 Dec 2026, 07:40 UTC" from "2026-12-01 07:40" or a full ISO timestamp. */
export const niceStamp = (at: string) => `${niceDate(at)}, ${at.slice(11, 16)} UTC`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export type NextDate = { kind: "limitation" | "hearing"; date: string; days: number };
/** The date that needs a person first: a passed limitation date, otherwise whichever of hearing and limitation comes sooner. */
export function nextDates(t: { limitation: string | null; daysLeft: number | null }, hearingDate: string, today: string): NextDate[] {
  const out: NextDate[] = [];
  if (t.limitation !== null && t.daysLeft !== null) out.push({ kind: "limitation", date: t.limitation, days: t.daysLeft });
  const h = Date.parse(`${hearingDate}T00:00:00Z`);
  if (!Number.isNaN(h)) { const days = Math.round((h - Date.parse(`${today}T00:00:00Z`)) / 86_400_000); if (days >= 0) out.push({ kind: "hearing", date: hearingDate, days }); }
  return out.sort((a, b) => a.days - b.days);
}
