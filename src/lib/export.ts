import type { Decision, Row } from "./store";
/** Neutralise spreadsheet formulas (a leading = + - @ tab or CR) and quote CSV specials. */
export function safeCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  const t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const COLUMNS = ["id", "received", "client", "matterType", "adverse", "conflict", "tier", "limitation", "daysLeft", "outcome", "attorney", "note", "decidedAt"] as const;
export type Line = Row & { outcome: string; attorney: string; note: string; decidedAt: string };
export const lines = (ds: Decision[]): Line[] => ds.map((d) => ({ ...d.row, outcome: d.outcome, attorney: d.attorney, note: d.note, decidedAt: d.at }));
export const toCsv = (ds: Decision[]) => [COLUMNS.join(","), ...lines(ds).map((l) => COLUMNS.map((c) => safeCell(l[c])).join(","))].join("\n");
export const toJson = (ds: Decision[]) => JSON.stringify(lines(ds), null, 2);
