import { FIRM, SAMPLE_TODAY, type Intake } from "./data";
import { checkConflicts, type ConflictResult } from "./conflicts";
import { matterType, triage, type Triage } from "./triage";

export type Source = "rules" | "heuristic" | "llm" | "sample-data";
export type Step = { n: number; tool: string; source: Source; input: string; output: string };
export type Run = { mode: "demo" | "live"; triage: Triage; conflicts: ConflictResult; memo: string; summary: string; summarySource: "heuristic" | "llm"; missing: string[]; steps: Step[] };
export type Deps = { summarize: (i: Intake) => Promise<{ text: string; source: "heuristic" | "llm" }> };

/** Demo summary: the first sentences of what the prospect wrote, quoted. Not an LLM. */
export function excerptSummary(i: Pick<Intake, "description">): string {
  const sentences = i.description.replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*/g) ?? [];
  let out = "";
  for (const s of sentences) { if ((out + s).length > 420) break; out += s; }
  return `As stated by the prospect: ${(out || i.description.slice(0, 420)).trim()}`;
}
export const heuristicDeps: Deps = { summarize: async (i) => ({ text: excerptSummary(i), source: "heuristic" }) };

export function missingFields(i: Intake): string[] {
  const m: string[] = [];
  const mt = matterType(i.matterType);
  if (!i.keyDate) m.push(`${mt?.keyLabel ?? "Key date"}`);
  if (!i.adverse.trim()) m.push("Opposing party");
  if (i.description.trim().length < 80) m.push("A fuller description of what happened");
  return m;
}

const NEXT: Record<string, string> = {
  Critical: "Attorney to call the prospect within one business day and diarise the date. Do not wait for a full intake.",
  Urgent: "Book an attorney consultation this week and diarise the date.",
  Standard: "Schedule a standard consultation. Send the document checklist.",
  Incomplete: "Ask the prospect for the missing details before an attorney spends time on it.",
};
export function buildMemo(i: Intake, summary: string, t: Triage, c: ConflictResult): string {
  const mt = matterType(i.matterType);
  const conflict = c.hits.length === 0
    ? `Clear against the sample conflicts list (checked: ${c.checked.join("; ")}). A real check must search the firm's full records.`
    : `${c.level.toUpperCase()}\n${c.hits.map((h) => `- ${h.party} ~ ${h.entry.name} (${h.how}): ${h.reason}`).join("\n")}`;
  const next = c.level === "Hard"
    ? "Do not proceed. Escalate to the conflicts partner. Any non-engagement letter is sent only after attorney approval."
    : `${NEXT[t.tier]}${c.level === "Review" ? " Resolve the conflict question first." : ""}`;
  return [
    "MEMORANDUM (DRAFT FOR ATTORNEY REVIEW)",
    `Firm: ${FIRM} (fictional)`,
    `Reference: ${i.id}    Received: ${i.received}    Date: ${SAMPLE_TODAY}`,
    `Prospective client: ${i.name} <${i.email}>`,
    `Matter type: ${mt?.label ?? i.matterType}`,
    `Opposing party: ${i.adverse.trim() || "not given"}`,
    "",
    "1. Facts as stated",
    summary,
    "",
    "2. Conflict check",
    conflict,
    "",
    `3. Urgency: ${t.tier}`,
    ...t.reasons.map((r) => `- ${r}`),
    `- ${t.basis}`,
    "",
    "4. Suggested next step (for attorney decision)",
    next,
    "",
    "Not legal advice. Fictional firm and matter data. Dates are checked against a sample date and illustrative periods; an attorney must verify every date.",
  ].join("\n");
}

export async function runIntake(i: Intake, deps: Deps, mode: "demo" | "live"): Promise<Run> {
  const missing = missingFields(i);
  const conflicts = checkConflicts(i);
  const t = triage(i);
  const s = await deps.summarize(i);
  const memo = buildMemo(i, s.text, t, conflicts);
  const steps: Step[] = [
    { n: 1, tool: "intake_check", source: "rules", input: `${i.id} · ${matterType(i.matterType)?.label}`, output: missing.length ? `Missing: ${missing.join("; ")}.` : "All key fields present." },
    { n: 2, tool: "conflict_check", source: "sample-data", input: conflicts.checked.join("; ") || "(no names)", output: conflicts.hits.length ? `${conflicts.level}: ${conflicts.hits.length} match(es) on the sample client list.` : "Clear on the sample client list." },
    { n: 3, tool: "deadline_triage", source: "rules", input: `key date ${i.keyDate || "none"}, hearing ${i.hearingDate || "none"}, safety ${i.safety ? "yes" : "no"}`, output: `${t.tier}${t.daysLeft !== null ? `, ${t.daysLeft} days to the sample limitation date` : ""}.` },
    { n: 4, tool: "draft_memo", source: s.source, input: "intake + conflict + triage results", output: s.source === "llm" ? "Fact summary written by your model; every other section is rules." : "Fact summary is an excerpt of the intake text, not an LLM." },
  ];
  return { mode, triage: t, conflicts, memo, summary: s.text, summarySource: s.source, missing, steps };
}
