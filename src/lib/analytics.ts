import { nextDates } from "./dates";
import { MATTER_TYPES, SAMPLE_TODAY } from "./data";
import type { State } from "./db";
import { receivedMs, slaOf, statusOf } from "./queue";

export const TIERS = ["Critical", "Urgent", "Standard", "Incomplete"] as const;
export function analytics(s: State, now: number, days = 15) {
  const all = s.order.map((i) => s.matters[i]);
  const end = Date.parse(`${SAMPLE_TODAY}T00:00:00Z`);
  const lastDay = Math.max(end, ...all.map((m) => Math.floor(receivedMs(m) / 86_400_000) * 86_400_000));
  const series = Array.from({ length: days }, (_, i) => {
    const x = new Date(lastDay - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const on = all.filter((m) => m.received.startsWith(x));
    return { x, a: on.length, b: on.filter((m) => m.run.triage.tier === "Critical" || m.run.triage.tier === "Urgent").length };
  });
  const count = (f: (m: (typeof all)[number]) => boolean) => all.filter(f).length;
  const decided = all.filter((m) => m.decision);
  const hours = decided.map((m) => (Date.parse(m.decision!.at) - receivedMs(m)) / 3_600_000).sort((a, b) => a - b);
  const mid = Math.floor(hours.length / 2);
  const isOpen = (m: (typeof all)[number]) => statusOf(m) === "New";
  return {
    total: all.length,
    open: count(isOpen),
    criticalOpen: count((m) => isOpen(m) && m.run.triage.tier === "Critical"),
    hardOpen: count((m) => isOpen(m) && m.run.conflicts.level === "Hard"),
    overdue: count((m) => slaOf(m, now).label.startsWith("Overdue")),
    approved: count((m) => m.decision?.outcome === "approved"),
    declined: count((m) => m.decision?.outcome === "declined"),
    info: count((m) => m.decision?.outcome === "info"),
    medianH: hours.length ? (hours.length % 2 ? hours[mid] : (hours[mid - 1] + hours[mid]) / 2) : null,
    inTarget: decided.length ? Math.round((decided.filter((m) => slaOf(m, now).label === "Decided in target").length / decided.length) * 100) : null,
    series,
    tiers: TIERS.map((t) => ({ label: t, n: count((m) => m.run.triage.tier === t) })),
    types: MATTER_TYPES.map((t) => ({ label: t.label, n: count((m) => m.matterType === t.id) })).sort((a, b) => b.n - a.n),
    conflicts: ["Clear", "Review", "Hard"].map((l) => ({ label: l, n: count((m) => m.run.conflicts.level === l) })),
    nearest: ([["Already passed", -Infinity, -1], ["Within 14 days", 0, 14], ["15 to 60 days", 15, 60], ["Over 60 days", 61, Infinity], ["No date yet", NaN, NaN]] as const).map(([label, lo, hi]) => ({
      label, n: count((m) => { const d = nextDates(m.run.triage, m.hearingDate, SAMPLE_TODAY)[0]?.days; return isOpen(m) && (d === undefined ? Number.isNaN(lo) : d >= lo && d <= hi); }),
    })),
  };
}
