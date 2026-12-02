import { DEFAULT_RULES, MATTER_TYPES, SAMPLE_TODAY, type Intake, type MatterType, type Rules } from "./data";
export type Tier = "Critical" | "Urgent" | "Standard" | "Incomplete";
export type Triage = { tier: Tier; limitation: string | null; daysLeft: number | null; reasons: string[]; basis: string };
const DAY = 86_400_000;
const RANK: Record<Tier, number> = { Incomplete: 0, Standard: 1, Urgent: 2, Critical: 3 };

/** Strict ISO date (YYYY-MM-DD, real calendar day) to a UTC timestamp, else null. */
export function parseDate(s: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s ? null : t;
}
export const daysBetween = (from: number, to: number) => Math.round((to - from) / DAY);
export const addDays = (s: string, n: number) => new Date((parseDate(s) as number) + n * DAY).toISOString().slice(0, 10);
export const matterType = (id: string): MatterType | undefined => MATTER_TYPES.find((m) => m.id === id);

/** Rules only. Dates are checked against SAMPLE_TODAY. Every outcome carries its reason. */
export function triage(i: Pick<Intake, "matterType" | "keyDate" | "hearingDate" | "safety">, today = SAMPLE_TODAY, rules: Rules = DEFAULT_RULES): Triage {
  const now = parseDate(today) as number;
  const mt = matterType(i.matterType);
  const days = mt ? rules.periods[mt.id] : 0;
  const { criticalDays: crit, urgentDays: urg, hearingCriticalDays: hCrit, hearingUrgentDays: hUrg } = rules;
  const reasons: string[] = [];
  let tier: Tier = "Incomplete";
  const raise = (t: Tier) => { if (RANK[t] > RANK[tier]) tier = t; };
  let limitation: string | null = null, daysLeft: number | null = null;
  const basis = mt ? `Sample period for ${mt.label.toLowerCase()}: ${days} days from the ${mt.anchor}. Illustrative, not law.` : "Unknown matter type.";

  const key = i.keyDate ? parseDate(i.keyDate) : null;
  if (mt && key !== null) {
    limitation = addDays(i.keyDate, days);
    daysLeft = daysBetween(now, parseDate(limitation) as number);
    if (daysLeft < 0) { raise("Critical"); reasons.push(`Sample limitation date ${limitation} passed ${-daysLeft} days ago: an attorney must check this today.`); }
    else if (daysLeft <= crit) { raise("Critical"); reasons.push(`Sample limitation date ${limitation} is ${daysLeft} days away (${crit} or fewer).`); }
    else if (daysLeft <= urg) { raise("Urgent"); reasons.push(`Sample limitation date ${limitation} is ${daysLeft} days away (${urg} or fewer).`); }
    else { raise("Standard"); reasons.push(`Sample limitation date ${limitation} is ${daysLeft} days away (more than ${urg}).`); }
  } else {
    reasons.push(`No usable ${(mt?.anchor ?? "key").replace(/ date$/, "")} date, so no limitation date can be estimated. Ask the prospect.`);
  }
  const hear = i.hearingDate ? parseDate(i.hearingDate) : null;
  if (hear !== null) {
    const d = daysBetween(now, hear);
    if (d < 0) reasons.push(`Hearing date ${i.hearingDate} is in the past: confirm what happened.`);
    else if (d <= hCrit) { raise("Critical"); reasons.push(`A hearing is listed in ${d} days (${i.hearingDate}).`); }
    else if (d <= hUrg) { raise("Urgent"); reasons.push(`A hearing is listed in ${d} days (${i.hearingDate}).`); }
    else reasons.push(`A hearing is listed in ${d} days (${i.hearingDate}).`);
  }
  if (i.safety) { raise("Critical"); reasons.push("The prospect flagged a personal-safety concern: an attorney should call today."); }
  return { tier, limitation, daysLeft, reasons, basis };
}
