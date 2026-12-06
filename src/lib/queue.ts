import { MATTER_TYPES, SAMPLE_TODAY } from "./data";
import { nextDates } from "./dates";
import type { MatterRec, State } from "./db";

export type Status = "New" | "Waiting on prospect" | "Approved" | "Declined" | "Archived";
export function statusOf(m: MatterRec): Status {
  if (m.archived) return "Archived";
  if (!m.decision) return "New";
  return m.decision.outcome === "approved" ? "Approved" : m.decision.outcome === "declined" ? "Declined" : "Waiting on prospect";
}
export const typeLabel = (id: string) => MATTER_TYPES.find((t) => t.id === id)?.label ?? id;
export const receivedMs = (m: Pick<MatterRec, "received">) => Date.parse(`${m.received.replace(" ", "T")}:00Z`) || 0;
/** Sample first-decision targets in hours, by urgency. */
export const TARGET_H: Record<string, number> = { Critical: 8, Urgent: 24, Incomplete: 48, Standard: 72 };
export const TIER_RANK: Record<string, number> = { Critical: 3, Urgent: 2, Standard: 1, Incomplete: 0 };
export type Sla = { label: string; tone: "ok" | "warn" | "bad" | "neutral" };
export function span(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60_000));
  return m < 60 ? `${m}m` : m < 2880 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d`;
}
export const dueMs = (m: MatterRec) => receivedMs(m) + (TARGET_H[m.run.triage.tier] ?? 72) * 3_600_000;
export function slaOf(m: MatterRec, now: number): Sla {
  if (m.decision) return Date.parse(m.decision.at) <= dueMs(m) ? { label: "Decided in target", tone: "ok" } : { label: "Decided late", tone: "warn" };
  if (m.archived) return { label: "Archived", tone: "neutral" };
  const left = dueMs(m) - now;
  return left < 0 ? { label: `Overdue ${span(-left)}`, tone: "bad" } : { label: `Due in ${span(left)}`, tone: left < 4 * 3_600_000 ? "warn" : "neutral" };
}
export type Filters = { q: string; tier: string; status: string; conflict: string; type: string; assignee: string; sort: "urgency" | "deadline" | "newest" | "due"; starred: boolean };
export const defaultFilters = (): Filters => ({ q: "", tier: "All", status: "New", conflict: "All", type: "All", assignee: "All", sort: "urgency", starred: false });
export function filterMatters(s: State, f: Filters): MatterRec[] {
  const q = f.q.trim().toLowerCase();
  const left = (m: MatterRec) => nextDates(m.run.triage, m.hearingDate, SAMPLE_TODAY)[0]?.days ?? 1e9;
  return s.order.map((i) => s.matters[i]).filter((m) => {
    if (f.status !== "All" && statusOf(m) !== f.status) return false;
    if (f.tier !== "All" && m.run.triage.tier !== f.tier) return false;
    if (f.conflict !== "All" && m.run.conflicts.level !== f.conflict) return false;
    if (f.type !== "All" && m.matterType !== f.type) return false;
    if (f.assignee !== "All" && m.assignee !== f.assignee) return false;
    if (f.starred && !m.starred) return false;
    return !q || `${m.id} ${m.name} ${m.email} ${m.adverse} ${typeLabel(m.matterType)} ${m.description}`.toLowerCase().includes(q);
  }).sort((a, b) => (f.sort === "newest" ? receivedMs(b) - receivedMs(a) : f.sort === "due" ? dueMs(a) - dueMs(b) : f.sort === "deadline" ? left(a) - left(b) : TIER_RANK[b.run.triage.tier] - TIER_RANK[a.run.triage.tier] || left(a) - left(b)) || receivedMs(b) - receivedMs(a));
}
export type Date_ = { id: string; name: string; days: number; date: string; kind: "limitation" | "hearing"; tier: string };
/** Sample dates still ahead on open matters, soonest first: the docket. */
export function docket(s: State, today: string, within = 90): Date_[] {
  const t = Date.parse(`${today}T00:00:00Z`);
  return s.order.map((i) => s.matters[i]).filter((m) => !m.archived && m.decision?.outcome !== "declined").flatMap((m) =>
    ([["limitation", m.run.triage.limitation], ["hearing", m.hearingDate]] as const).flatMap(([kind, date]) => {
      if (!date) return [];
      const days = Math.round((Date.parse(`${date}T00:00:00Z`) - t) / 86_400_000);
      return days >= 0 && days <= within ? [{ id: m.id, name: m.name, days, date, kind, tier: m.run.triage.tier }] : [];
    })).sort((a, b) => a.days - b.days);
}
export type Mark_ = { kind: "limitation" | "hearing"; date: string; days: number };
export type DocketRow = { m: MatterRec; marks: Mark_[]; next: number | null };
/** One row per matter that still needs a person: undecided, or decided with a sample date inside `within` days. Soonest first. */
export function docketRows(s: State, today: string, within = 90): DocketRow[] {
  const t = Date.parse(`${today}T00:00:00Z`);
  return s.order.map((i) => s.matters[i]).filter((m) => !m.archived && m.decision?.outcome !== "declined").map((m) => {
    const marks = ([["limitation", m.run.triage.limitation], ["hearing", m.hearingDate]] as const).flatMap(([kind, date]) =>
      date ? [{ kind, date, days: Math.round((Date.parse(`${date}T00:00:00Z`) - t) / 86_400_000) }] : []);
    const ahead = marks.filter((x) => x.days >= 0).map((x) => x.days);
    return { m, marks, next: ahead.length ? Math.min(...ahead) : null };
  }).filter((r) => !r.m.decision || (r.next !== null && r.next <= within))
    .sort((a, b) => (a.next ?? 9e9) - (b.next ?? 9e9) || TIER_RANK[b.m.run.triage.tier] - TIER_RANK[a.m.run.triage.tier]);
}
export const shortDate = (date: string, today: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }), timeZone: "UTC" }).replace("Sept", "Sep");
