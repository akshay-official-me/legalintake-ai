/** Neutralise spreadsheet formulas (a leading = + - @ tab or CR) and quote CSV specials. */
export function safeCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  const t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
