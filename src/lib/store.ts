import { MATTER_TYPES } from "./data";
import { parseDate } from "./triage";
import type { Level } from "./conflicts";
export type Outcome = "approved" | "declined" | "info";
export type Row = { id: string; received: string; client: string; matterType: string; adverse: string; conflict: string; tier: string; limitation: string; daysLeft: string };
export type Decision = { outcome: Outcome; attorney: string; note: string; memo?: string; row: Row; at: string };
export type AuditEntry = { id: number; at: string; ref: string; event: string; detail: string };
export type State = { v: 1; decisions: Record<string, Decision>; audit: AuditEntry[]; onboarded: boolean };
export const KEY = "legalintake:v1";
export const MAX_AUDIT = 500;
export const emptyState = (): State => ({ v: 1, decisions: {}, audit: [], onboarded: false });

export function parseState(raw: string | null): State {
  if (!raw) return emptyState();
  try {
    const j = JSON.parse(raw);
    if (j?.v !== 1 || typeof j.decisions !== "object" || j.decisions === null || !Array.isArray(j.audit)) return emptyState();
    return { v: 1, decisions: j.decisions, audit: j.audit.slice(-MAX_AUDIT), onboarded: !!j.onboarded };
  } catch { return emptyState(); }
}
export function addAudit(s: State, ref: string, event: string, detail: string, at = new Date().toISOString()): State {
  const id = (s.audit[s.audit.length - 1]?.id ?? 0) + 1;
  return { ...s, audit: [...s.audit, { id, at, ref, event, detail: detail.slice(0, 300) }].slice(-MAX_AUDIT) };
}

export type IntakeForm = { name: string; email: string; matterType: string; keyDate: string; adverse: string; description: string; hearingDate: string };
export function validateIntake(f: IntakeForm, today: string): string | null {
  const t = parseDate(today) as number;
  if (f.name.trim().length < 2) return "Enter the prospect's name (at least 2 characters).";
  if (f.name.length > 80) return "Name is too long (max 80 characters).";
  if (!/^[^\s@<>]{1,64}@[^\s@<>]{1,200}\.[A-Za-z]{2,}$/.test(f.email.trim())) return "Enter a valid email address.";
  if (!MATTER_TYPES.some((m) => m.id === f.matterType)) return "Choose a matter type.";
  if (f.keyDate) { const d = parseDate(f.keyDate); if (d === null) return "The key date must be a real date (YYYY-MM-DD)."; if (d > t) return "The key date cannot be after the sample date."; }
  if (f.hearingDate && parseDate(f.hearingDate) === null) return "The hearing date must be a real date (YYYY-MM-DD).";
  if (f.adverse.length > 200) return "Opposing party is too long (max 200 characters).";
  if (f.description.trim().length < 20) return "Describe what happened in at least 20 characters.";
  if (f.description.length > 2000) return "The description is too long (max 2000 characters).";
  return null;
}
export type Gate = { memo: string; attorney: string; note: string; conflict: Level; hasDeadline: boolean; ackConflict: boolean; verifiedDates: boolean };
/** The attorney gate. Declining and asking for more information are always allowed; saving the memo needs all of this. */
export function validateApproval(g: Gate): string | null {
  if (g.attorney.trim().length < 2 || g.attorney.length > 60) return "Enter the approving attorney's name (2 to 60 characters).";
  if (!g.memo.trim()) return "The memo is empty.";
  if (g.memo.length > 6000) return "The memo is too long (max 6000 characters).";
  if (g.conflict === "Hard") return "Hard conflict: this matter cannot be saved. Decline it or ask for more information, and escalate to the conflicts partner.";
  if (g.conflict === "Review") {
    if (!g.ackConflict) return "Tick the box to confirm you reviewed the conflict matches.";
    if (g.note.trim().length < 10) return "Record how the conflict was cleared in the note (at least 10 characters).";
  }
  if (g.hasDeadline && !g.verifiedDates) return "Tick the box to confirm you verified the dates yourself.";
  return null;
}
export function validateAttorney(name: string): string | null {
  return name.trim().length < 2 || name.length > 60 ? "Enter the attorney's name (2 to 60 characters)." : null;
}
