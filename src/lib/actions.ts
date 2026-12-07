// Every state change, as pure functions. Each one checks the signed-in role itself, so a hidden button is not the only guard.
import { demoRun, runIntake, type Deps, type Run, finalMemo } from "./agent";
import { matchName, normalise } from "./conflicts";
import { SAMPLE_TODAY, type ClientEntry, type Intake, type MatterTypeId, type Rules } from "./data";
import { MAX_CUSTOM, MAX_LIST, MAX_MEMO, OUTCOME_LABEL, addAudit, addNotice, allowed, markStep, me, nowIso, validateApproval, validateIntake, validateRules, type IntakeForm, type MatterRec, type Outcome, type State } from "./db";

export type Result = { s: State; error?: string };
const DENIED = "Your role cannot do this. Sign in as a role that can.";
const fail = (s: State, error: string): Result => ({ s, error });
const put = (s: State, m: MatterRec): State => ({ ...s, matters: { ...s.matters, [m.id]: m } });
const ctxOf = (s: State) => ({ rules: s.rules, partner: s.settings.partner });
export const intakeOf = (m: MatterRec): Intake => ({ id: m.id, received: m.received, name: m.name, email: m.email, matterType: m.matterType, keyDate: m.keyDate, adverse: m.adverse, description: m.description, hearingDate: m.hearingDate, safety: m.safety, sample: m.sample });

export function makeRec(i: Intake, s: Pick<State, "rules" | "settings">): MatterRec {
  const run = demoRun(i, { rules: s.rules, partner: s.settings.partner });
  return { ...i, assignee: "Unassigned", starred: false, archived: false, run, memo: run.memo, note: "" };
}
export const handWritten = (m: MatterRec) => m.memo !== m.run.memo;
/** Applies a new run. A hand-written memo is never replaced here: it is kept and flagged if the checks moved. */
function fromRun(m: MatterRec, run: Run): MatterRec {
  if (!handWritten(m)) { const n: MatterRec = { ...m, run, memo: run.memo }; delete n.stale; return n; }
  if (run.memo === m.run.memo) return { ...m, run };
  return run.memo === m.memo ? { ...m, run, stale: false } : { ...m, run, stale: true };
}
const recheck = (s: State, m: MatterRec) => fromRun(m, demoRun(intakeOf(m), ctxOf(s)));
const checksOf = (r: Run) => JSON.stringify([r.conflicts, r.triage]);
/** Brings a matter that is open again up to the current rules. Unchanged results keep the run (and any model summary). */
function refresh(s: State, m: MatterRec): MatterRec {
  const run = demoRun(intakeOf(m), ctxOf(s));
  const current = checksOf(run) === checksOf(m.run) && (m.run.summarySource === "llm" || run.memo === m.run.memo);
  return current ? m : fromRun(m, run);
}
/** A decided matter is frozen: the decision stays attached to what the attorney actually saw. */
export const isFrozen = (m: MatterRec) => !!m.decision;

function open(s: State, id: string, a: "edit" | "decide"): { m: MatterRec } | { error: string } {
  if (!Object.hasOwn(s.matters, id) || !allowed(s, a)) return { error: DENIED };
  const m = s.matters[id];
  return isFrozen(m) ? { error: "Reopen the decision first." } : { m };
}
export function saveMemo(s: State, id: string, memo: string): Result {
  const o = open(s, id, "edit"); if ("error" in o) return fail(s, o.error);
  const next = { ...o.m, memo: memo.slice(0, MAX_MEMO) };
  if (next.memo === next.run.memo) delete next.stale;
  return { s: put(s, next) };
}
export function saveNote(s: State, id: string, note: string): Result {
  const o = open(s, id, "edit"); if ("error" in o) return fail(s, o.error);
  return { s: put(s, { ...o.m, note: note.slice(0, 300) }) };
}
export function keepMemo(s: State, id: string): Result {
  const o = open(s, id, "edit"); if ("error" in o) return fail(s, o.error);
  return { s: addAudit(put(s, { ...o.m, stale: false }), id, "edited memo confirmed", "Kept after the checks changed.") };
}
/** Replaces the memo with the template for the current checks. Only call after the person agreed, if it was hand-written. */
export function regenerate(s: State, id: string): Result {
  const o = open(s, id, "edit"); if ("error" in o) return fail(s, o.error);
  const run = demoRun(intakeOf(o.m), ctxOf(s));
  const next: MatterRec = { ...o.m, run, memo: run.memo }; delete next.stale;
  return { s: addAudit(put(s, next), id, "memo regenerated", "Template, not an LLM.") };
}
export type Facts = Pick<IntakeForm, "matterType" | "keyDate" | "adverse" | "description" | "hearingDate"> & { safety: boolean };
export function editFacts(s: State, id: string, f: Facts): Result {
  const o = open(s, id, "edit"); if ("error" in o) return fail(s, o.error);
  const err = validateIntake({ ...f, name: o.m.name, email: o.m.email }, SAMPLE_TODAY);
  if (err) return fail(s, err);
  const m = recheck(s, { ...o.m, matterType: f.matterType as MatterTypeId, keyDate: f.keyDate, adverse: f.adverse.trim(), description: f.description.trim(), hearingDate: f.hearingDate, safety: f.safety });
  return { s: addAudit(put(s, m), id, "facts edited and checks re-run", `${o.m.run.triage.tier} → ${m.run.triage.tier} · conflict ${m.run.conflicts.level}`) };
}
/** Runs a matter through a live provider. The caller applies the returned run with `applyRun`. */
export const liveRun = (s: State, id: string, deps: Deps) => runIntake(intakeOf(s.matters[id]), deps, "live", ctxOf(s));
/** `agreed` is the hand-written memo the person said may be replaced. Any other hand-written text is never overwritten. */
export function applyRun(s: State, id: string, run: Run, agreed?: string): Result {
  if (!Object.hasOwn(s.matters, id) || !allowed(s, "edit")) return fail(s, DENIED);
  const m = s.matters[id];
  if (isFrozen(m)) return fail(s, "The matter was decided while the model was working. Nothing changed.");
  if (checksOf(run) !== checksOf(m.run)) return fail(s, "The checks changed while the model was working. Nothing changed. Run it again.");
  if (handWritten(m) && m.memo !== agreed) return fail(s, "Your edited memo was kept. Run the model again to replace it.");
  const next: MatterRec = { ...m, run, memo: run.memo }; delete next.stale;
  return { s: addAudit(put(s, next), id, "live summary", `Summary source: ${run.summarySource}`) };
}
export type Checks = { ackConflict: boolean; verifiedDates: boolean };
export function decide(s: State, id: string, outcome: Outcome, checks: Checks = { ackConflict: false, verifiedDates: false }): Result {
  if (!allowed(s, "decide")) return fail(s, "Only an attorney or partner can decide a matter.");
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  const m = o.m, who = me(s)!;
  if (m.archived) return fail(s, "This matter is archived, so its checks may be out of date. Restore it first.");
  if (outcome === "approved") {
    const err = validateApproval({ memo: m.memo, attorney: who.name, note: m.note, conflict: m.run.conflicts.level, hasDeadline: m.run.triage.limitation !== null || m.hearingDate !== "", stale: !!m.stale, incomplete: m.run.triage.tier === "Incomplete", ...checks });
    if (err) return fail(s, err);
  }
  const d = { outcome, by: who.name, at: nowIso(s), note: m.note.trim(), ...(outcome === "approved" ? { memo: finalMemo(m.memo) } : {}) };
  const n = addAudit(put(s, { ...m, decision: d }), id, OUTCOME_LABEL[outcome].toLowerCase(), outcome === "approved" ? "Demo: saved in this browser only, nothing is sent." : "Nothing saved or sent.");
  return { s: markStep(n, "decide") };
}
export function reopen(s: State, id: string): Result {
  if (!Object.hasOwn(s.matters, id) || !allowed(s, "decide")) return fail(s, "Only an attorney or partner can reopen a decision.");
  const m = { ...s.matters[id] };
  if (!m.decision) return fail(s, "This matter has no decision.");
  delete m.decision;
  return { s: addAudit(put(s, refresh(s, m)), id, "decision reopened", "Decision withdrawn.") };
}
export function addIntake(s: State, f: IntakeForm & { safety: boolean }): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const err = validateIntake(f, SAMPLE_TODAY);
  if (err) return fail(s, err);
  if (s.order.filter((i) => s.matters[i].custom).length >= MAX_CUSTOM) return fail(s, `This demo keeps at most ${MAX_CUSTOM} inquiries of your own.`);
  const id = `C-${s.nextId}`, at = nowIso(s);
  const i: Intake = { id, received: at.slice(0, 16).replace("T", " "), name: f.name.trim(), email: f.email.trim().toLowerCase(), matterType: f.matterType as MatterTypeId, keyDate: f.keyDate, adverse: f.adverse.trim(), description: f.description.trim(), hearingDate: f.hearingDate, safety: f.safety, sample: false };
  const rec = { ...makeRec(i, s), custom: true };
  let n: State = { ...s, nextId: s.nextId + 1, matters: { ...s.matters, [id]: rec }, order: [id, ...s.order] };
  n = addAudit(n, id, "inquiry added and checked", `${rec.run.triage.tier} · conflict ${rec.run.conflicts.level}`);
  return { s: addNotice(n, `New ${rec.run.triage.tier} inquiry`, `${i.name} · conflict ${rec.run.conflicts.level}`, `/app/matter/?id=${id}`), id };
}
export function assign(s: State, ids: string[], assignee: string): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  let n = s, count = 0;
  for (const id of ids) { const m = n.matters[id]; if (m && !m.decision && m.assignee !== assignee) { n = put(n, { ...m, assignee }); count++; } }
  if (!count) return fail(s, "Nothing changed: decided matters keep their assignee.");
  return { s: addAudit(n, count === 1 ? ids[0] : "bulk", "assigned", `${count} matter(s) → ${assignee}`) };
}
export function setArchived(s: State, ids: string[], archived: boolean): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  let n = s, count = 0;
  for (const id of ids) { const m = n.matters[id]; if (m && m.archived !== archived) { const next = { ...m, archived }; n = put(n, archived || isFrozen(next) ? next : refresh(n, next)); count++; } }
  if (!count) return { s };
  return { s: addAudit(n, count === 1 ? ids[0] : "bulk", archived ? "archived" : "restored", `${count} matter(s)`) };
}
export function toggleStar(s: State, id: string): Result {
  const m = s.matters[id];
  if (!m || !allowed(s, "edit")) return fail(s, DENIED);
  return { s: put(s, { ...m, starred: !m.starred }) };
}
export type Change = { id: string; name: string; from: string; to: string; fromConflict: string; toConflict: string };
/** What would change if these rules were applied. Decided and archived matters are never re-checked. */
export function previewRules(s: State, rules: Rules): Change[] {
  return s.order.map((i) => s.matters[i]).filter((m) => !isFrozen(m) && !m.archived).flatMap((m) => {
    const to = demoRun(intakeOf(m), { rules });
    const same = to.triage.tier === m.run.triage.tier && to.triage.limitation === m.run.triage.limitation && to.conflicts.level === m.run.conflicts.level;
    return same ? [] : [{ id: m.id, name: m.name, from: m.run.triage.tier, to: to.triage.tier, fromConflict: m.run.conflicts.level, toConflict: to.conflicts.level }];
  });
}
export function applyRules(s: State, rules: Rules): Result {
  if (!allowed(s, "rules")) return fail(s, "Only a partner can change the rules and the conflicts list.");
  const err = validateRules(rules);
  if (err) return fail(s, err);
  const changed = previewRules(s, rules).length;
  let n: State = { ...s, rules };
  // Every open matter is re-run, so no screen shows a result the current rules would not give.
  for (const id of n.order) { const m = n.matters[id]; if (!isFrozen(m) && !m.archived) n = put(n, recheck(n, m)); }
  return { s: addAudit(n, "rules", "rules applied", `${changed} open matter(s) changed urgency, date or conflict result`) };
}
export function addEntry(list: ClientEntry[], e: ClientEntry): { list: ClientEntry[]; error?: string } {
  const name = e.name.trim(), matter = e.matter.trim() || "Added in this demo", against = e.against?.trim();
  if (!normalise(name) || name.length > 80) return { list, error: "Enter a name of up to 80 characters." };
  if (matter.length > 80 || (against?.length ?? 0) > 80) return { list, error: "Keep the matter reference and client name to 80 characters." };
  if (e.role === "adverse" && !against) return { list, error: "Say which client the firm acts for against this party." };
  if (list.some((x) => matchName(x.name, name, 0) === "exact" && x.role === e.role)) return { list, error: "That name is already on the list with that role." };
  if (list.length >= MAX_LIST) return { list, error: `The conflicts list holds at most ${MAX_LIST} names.` };
  return { list: [...list, { name, role: e.role, matter, ...(e.role === "adverse" ? { against } : {}) }] };
}
export function saveSettings(s: State, p: { desk: string; partner: string }): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const desk = p.desk.trim(), partner = p.partner.trim();
  if (!desk || desk.length > 60 || !partner || partner.length > 60) return fail(s, "Both names need 1 to 60 characters.");
  let n: State = { ...s, settings: { desk, partner } };
  if (partner !== s.settings.partner) for (const id of n.order) { const m = n.matters[id]; if (!isFrozen(m) && !m.archived) n = put(n, recheck(n, m)); }
  return { s: addAudit(n, "settings", "settings saved", `Escalation contact: ${partner}`) };
}
export function removeMember(s: State, id: string): Result {
  const m = s.members.find((x) => x.id === id);
  if (!m || id === s.me || !allowed(s, "team")) return fail(s, "Only a partner can remove teammates.");
  return { s: addAudit({ ...s, members: s.members.filter((x) => x.id !== id) }, "team", "teammate removed", m.name) };
}
export function revokeKey(s: State, id: string): Result {
  const k = s.apiKeys.find((x) => x.id === id);
  if (!k || !allowed(s, "keys")) return fail(s, "Only a partner can revoke keys.");
  return { s: addAudit({ ...s, apiKeys: s.apiKeys.filter((x) => x.id !== id) }, "integrations", "demo API key revoked", k.name) };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Bag = Record<string, unknown>;
/** Puts back only the keys the action changed, and only where nobody has changed them since. */
function revert(latest: object, before: object, after: object): { value: Bag; count: number; kept: number } {
  const l = latest as Bag, b = before as Bag, a = after as Bag, value = { ...l };
  let count = 0, kept = 0;
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (same(b[k], a[k])) continue;
    if (!same(l[k], a[k])) { if (!same(l[k], b[k])) kept++; continue; }
    if (b[k] === undefined) delete value[k]; else value[k] = b[k];
    count++;
  }
  return { value, count, kept };
}
const restore = <T extends { id: string }>(latest: T[], before: T[], after: T[]) => {
  const out = [...latest];
  before.forEach((x, i) => { if (!after.some((y) => y.id === x.id) && !out.some((y) => y.id === x.id)) out.splice(i, 0, x); });
  return out;
};
/**
 * Undoes one action (the difference between `before` and `after`) on top of the latest state. Later work is never
 * rolled back, and the audit log only grows. `skipped` counts matters where newer work stopped some or all of the undo.
 */
export function undoChange(latest: State, before: State, after: State): Result & { skipped?: number } {
  const teamChange = !same(before.members, after.members) || !same(before.apiKeys, after.apiKeys);
  const decisionChange = after.order.some((id) => !same(before.matters[id]?.decision, after.matters[id]?.decision));
  if (!allowed(latest, teamChange ? "team" : !same(before.rules, after.rules) ? "rules" : decisionChange ? "decide" : "edit")) return fail(latest, DENIED);
  let n = latest, count = 0, skipped = 0;
  for (const id of after.order) {
    const b = before.matters[id], a = after.matters[id], l = n.matters[id];
    if (!b || !l || same(b, a)) continue;
    // The memo, the checks and the decision belong together: put back all of them or none.
    if (!same(b.run, a.run) && !(same(l.run, a.run) && same(l.memo, a.memo) && same(l.decision, a.decision))) { skipped++; continue; }
    if (!same(l.decision, a.decision) && !same(b.assignee, a.assignee)) { skipped++; continue; }
    // A withdrawn decision comes back only while the matter and its checks are as the reopen left them.
    if (b.decision && !a.decision && !(same(l.run, a.run) && same(l.memo, a.memo) && checksOf(demoRun(intakeOf(l), ctxOf(latest))) === checksOf(a.run))) { skipped++; continue; }
    const r = revert(l, b, a);
    if (r.kept) skipped++;
    if (r.count) { n = put(n, r.value as unknown as MatterRec); count++; }
  }
  if (!same(before.rules, after.rules) && same(n.rules, after.rules)) { n = { ...n, rules: before.rules }; count++; }
  const members = restore(n.members, before.members, after.members), apiKeys = restore(n.apiKeys, before.apiKeys, after.apiKeys);
  count += members.length - n.members.length + (apiKeys.length - n.apiKeys.length);
  if (!count) return fail(latest, "Nothing to undo: it has changed since.");
  // Anything the undo reopened or left behind is checked against the rules now in force.
  const rulesBack = n.rules !== latest.rules;
  for (const id of n.order) { const m = n.matters[id]; if (!isFrozen(m) && !m.archived && (rulesBack || m !== latest.matters[id])) n = put(n, refresh(n, m)); }
  const done = after.audit[after.audit.length - 1];
  return { s: addAudit({ ...n, members, apiKeys }, done?.ref ?? "workspace", "undone", `Undid: ${done?.event ?? "last change"}`), skipped };
}
