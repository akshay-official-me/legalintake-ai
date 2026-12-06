import { niceStamp } from "./dates";
import { safeCell } from "./export";
import type { AuditEntry, MatterRec } from "./db";
import { statusOf, typeLabel } from "./queue";

const csv = (head: readonly string[], rows: (string | number)[][]) => [head.join(","), ...rows.map((r) => r.map(safeCell).join(","))].join("\n");
const NOTE = "SAMPLE or user-entered demo data";
export const queueCsv = (ms: MatterRec[]) => csv(["ref", "received", "prospect", "matterType", "opposingParty", "conflict", "urgency", "sampleLimitation", "daysLeft", "status", "assignee", "dataNote"],
  ms.map((m) => [m.id, m.received, m.name, typeLabel(m.matterType), m.adverse, m.run.conflicts.level, m.run.triage.tier, m.run.triage.limitation ?? "", m.run.triage.daysLeft ?? "", statusOf(m), m.assignee, NOTE]));
export type FileLine = { ref: string; prospect: string; matterType: string; opposingParty: string; conflict: string; urgency: string; sampleLimitation: string; outcome: string; attorney: string; note: string; decidedAt: string; dataNote: string };
export const fileLines = (ms: MatterRec[]): FileLine[] => ms.filter((m) => m.decision).map((m) => ({ ref: m.id, prospect: m.name, matterType: typeLabel(m.matterType), opposingParty: m.adverse, conflict: m.run.conflicts.level, urgency: m.run.triage.tier, sampleLimitation: m.run.triage.limitation ?? "", outcome: m.decision!.outcome, attorney: m.decision!.by, note: m.decision!.note, decidedAt: m.decision!.at, dataNote: NOTE }));
const COLS = ["ref", "prospect", "matterType", "opposingParty", "conflict", "urgency", "sampleLimitation", "outcome", "attorney", "note", "decidedAt", "dataNote"] as const;
export const fileCsv = (ms: MatterRec[]) => csv(COLS, fileLines(ms).map((l) => COLS.map((c) => l[c])));
export const fileJson = (ms: MatterRec[]) => JSON.stringify(fileLines(ms), null, 2);
export const auditCsv = (a: AuditEntry[]) => csv(["time", "actor", "ref", "event", "detail"], a.map((x) => [x.at, x.actor, x.ref, x.event, x.detail]));
/** The text file says what it is on its first line, so an unapproved draft cannot pass as an approved memo. */
export const memoText = (m: MatterRec) => (m.decision?.outcome === "approved"
  ? `APPROVED IN DEMO by ${m.decision.by}, ${niceStamp(m.decision.at)}. SAMPLE data, not legal advice.\n\n${m.decision.memo ?? ""}`
  : `DRAFT, NOT APPROVED. SAMPLE data, not legal advice.\n\n${m.memo}`);
export function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
