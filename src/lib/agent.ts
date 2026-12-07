import { DEFAULT_RULES, FIRM, SAMPLE_TODAY, type Intake, type Rules } from "./data";
import { niceDate, niceStamp, plural } from "./dates";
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
  Critical: "Attorney to call the prospect within one business day and calendar the date. Do not wait for a full intake.",
  Urgent: "Book an attorney consultation this week and calendar the date.",
  Standard: "Schedule a standard consultation. Send the document checklist.",
  Incomplete: "Ask the prospect for the missing details before an attorney spends time on it.",
};
export function buildMemo(i: Intake, summary: string, t: Triage, c: ConflictResult, partner = "the conflicts partner"): string {
  const mt = matterType(i.matterType);
  const unread = (c.unchecked ?? []).map((p) => `\n- ${p}: could not be checked (no letters or digits to compare).`).join("");
  const conflict = c.hits.length === 0 && !unread
    ? `Result: clear against the sample conflicts list (checked: ${c.checked.join("; ")}). A real check must search the firm's full records.`
    : `Result: ${c.level === "Hard" ? "hard conflict" : c.level === "Review" ? "needs review" : "no bar found, see notes"}.\n${c.hits.map((h) => `- ${h.party} matches the list entry “${h.entry.name}” (${h.how === "exact" ? "exact name" : "similar spelling"}). ${h.reason}`).join("\n")}${unread}`;
  const next = c.level === "Hard"
    ? `Do not proceed. Escalate to ${partner}. Any non-engagement letter is sent only after attorney approval.`
    : `${NEXT[t.tier]}${c.level === "Review" ? " Resolve the conflict question first." : ""}`;
  return [
    "MEMORANDUM (DRAFT FOR ATTORNEY REVIEW)",
    `Firm: ${FIRM} (fictional)`,
    `Reference: ${i.id}`,
    `Received: ${niceStamp(i.received)}`,
    `Date: ${niceDate(SAMPLE_TODAY)}`,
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

/** The approved copy drops the draft marker from its title; the working draft keeps it. */
export const finalMemo = (memo: string) => memo.replace(/^MEMORANDUM \(DRAFT FOR ATTORNEY REVIEW\)/, "MEMORANDUM");
export type Ctx = { rules?: Rules; partner?: string };
/** Every check except the summary is rules. The summary is passed in, so a demo run can be built synchronously. */
export function assemble(i: Intake, s: { text: string; source: "heuristic" | "llm" }, mode: "demo" | "live", ctx: Ctx = {}): Run {
  const rules = ctx.rules ?? DEFAULT_RULES;
  const missing = missingFields(i);
  const conflicts = checkConflicts(i, rules.list, rules.maxEdits);
  const t = triage(i, SAMPLE_TODAY, rules);
  const memo = buildMemo(i, s.text, t, conflicts, ctx.partner || undefined);
  const steps: Step[] = [
    { n: 1, tool: "intake_check", source: "rules", input: `${i.id} · ${matterType(i.matterType)?.label}`, output: missing.length ? `Missing: ${missing.join("; ")}.` : "All key fields present." },
    { n: 2, tool: "conflict_check", source: "sample-data", input: conflicts.checked.join("; ") || "(no names)", output: conflicts.unchecked ? `${conflicts.level}: ${plural(conflicts.unchecked.length, "opposing party name")} could not be checked; ${plural(conflicts.hits.length, "match", "matches")}.` : conflicts.hits.length ? `${conflicts.level}: ${plural(conflicts.hits.length, "match", "matches")} on the sample client list${conflicts.level === "Clear" ? " to note, not a conflict" : ""}.` : "Clear on the sample client list." },
    { n: 3, tool: "deadline_triage", source: "rules", input: `key date ${i.keyDate ? niceDate(i.keyDate) : "none"}, hearing ${i.hearingDate ? niceDate(i.hearingDate) : "none"}, ${i.safety ? "safety concern flagged" : "no safety concern flagged"}`, output: `${t.tier}. ${t.reasons[0]}` },
    { n: 4, tool: "draft_memo", source: s.source, input: "intake + conflict + triage results", output: s.source === "llm" ? "Fact summary written by your model; every other section is rules." : "Fact summary is an excerpt of the intake text, not an LLM." },
  ];
  return { mode, triage: t, conflicts, memo, summary: s.text, summarySource: s.source, missing, steps };
}
export const demoRun = (i: Intake, ctx?: Ctx) => assemble(i, { text: excerptSummary(i), source: "heuristic" }, "demo", ctx);
export const runIntake = async (i: Intake, deps: Deps, mode: "demo" | "live", ctx?: Ctx) => assemble(i, await deps.summarize(i), mode, ctx);

export type Confidence = { level: "High" | "Medium" | "Low"; why: string };
/** How much of the result rests on missing or uncertain input. A rule-based statement, not a probability. */
export function confidenceOf(r: Run): Confidence {
  const similar = r.conflicts.hits.some((h) => h.how === "similar");
  if (r.triage.limitation === null || r.missing.includes("Opposing party")) return { level: "Low", why: "A date or the opposing party is missing, so a check could not run in full." };
  if (similar) return { level: "Medium", why: "A conflict match rests on similar spelling: confirm the identity." };
  if (r.missing.length) return { level: "Medium", why: "The inquiry is thin: ask for more detail." };
  return { level: "High", why: "All key fields are present and every match is exact. This says nothing about legal merit." };
}
