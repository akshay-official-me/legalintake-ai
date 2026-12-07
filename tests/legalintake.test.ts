import { describe, it, expect } from "vitest";
import { INTAKES, CLIENTS, SAMPLE_TODAY } from "@/lib/data";
import { demoRun } from "@/lib/agent";
import { addDays, daysBetween, parseDate, triage } from "@/lib/triage";
import { checkConflicts, levenshtein, matchName, normalise, splitParties } from "@/lib/conflicts";
import { buildMemo, excerptSummary, heuristicDeps, missingFields, runIntake } from "@/lib/agent";
import { MAX_AUDIT, addAudit, emptyState, parseState, validateApproval, validateIntake, validateRules, SAMPLE_START, type State } from "@/lib/db";
import { safeCell } from "@/lib/export";
import { addEntry, addIntake, applyRules, applyRun, assign, decide, editFacts, keepMemo, previewRules, regenerate, removeMember, reopen, saveMemo, saveNote, saveSettings, setArchived, toggleStar, undoChange } from "@/lib/actions";
import { seedState } from "@/lib/seed";
import { analytics } from "@/lib/analytics";
import { defaultFilters, docket, filterMatters, slaOf, statusOf } from "@/lib/queue";
import { decodeShare, encodeShare, summaryOf } from "@/lib/share";
import { auditCsv, fileCsv, fileJson, memoText, queueCsv } from "@/lib/exporter";
import { evidenceSegments } from "@/lib/evidence";
import { DEFAULT_RULES } from "@/lib/data";
import { parseSummary } from "@/lib/live";

const by = (id: string) => INTAKES.find((i) => i.id === id)!;
const gate = { memo: "memo", attorney: "M. Hale", note: "", conflict: "Clear" as const, hasDeadline: true, ackConflict: false, verifiedDates: true };

describe("dates", () => {
  it("parses only real ISO dates", () => { expect(parseDate("2026-12-01")).not.toBeNull(); expect(parseDate("2026-02-30")).toBeNull(); expect(parseDate("01/12/2026")).toBeNull(); expect(parseDate("")).toBeNull(); });
  it("adds days across month and leap boundaries", () => { expect(addDays("2024-12-09", 730)).toBe("2026-12-09"); expect(addDays("2024-02-28", 2)).toBe("2024-03-01"); });
  it("counts days", () => { expect(daysBetween(parseDate("2026-12-01")!, parseDate("2026-12-09")!)).toBe(8); });
});
describe("triage", () => {
  it("S-01 injury is Critical at 8 days", () => { const t = triage(by("S-01")); expect(t.limitation).toBe("2026-12-09"); expect(t.daysLeft).toBe(8); expect(t.tier).toBe("Critical"); });
  it("S-04 immigration appeal is Urgent at 19 days", () => { const t = triage(by("S-04")); expect(t.daysLeft).toBe(19); expect(t.tier).toBe("Urgent"); });
  it("S-05 a hearing in 9 days makes it Critical although the limitation is 76 days away", () => { const t = triage(by("S-05")); expect(t.daysLeft).toBe(76); expect(t.tier).toBe("Critical"); expect(t.reasons.join(" ")).toMatch(/hearing is listed in 9 days/); });
  it("S-03 employment at 148 days is Standard", () => { expect(triage(by("S-03")).tier).toBe("Standard"); });
  it("a missing key date is Incomplete with a reason", () => { const t = triage(by("S-06")); expect(t.tier).toBe("Incomplete"); expect(t.limitation).toBeNull(); expect(t.reasons[0]).toMatch(/No usable/); });
  it("a passed limitation date is Critical", () => { const t = triage({ matterType: "immigration", keyDate: "2026-09-01", hearingDate: "", safety: false }); expect(t.tier).toBe("Critical"); expect(t.reasons[0]).toMatch(/passed/); });
  it("safety flag alone is Critical", () => { expect(triage({ matterType: "contract", keyDate: "", hearingDate: "", safety: true }).tier).toBe("Critical"); });
  it("boundaries: 14 is Critical, 15 Urgent, 60 Urgent, 61 Standard", () => {
    const at = (n: number) => triage({ matterType: "immigration", keyDate: addDays(SAMPLE_TODAY, n - 30), hearingDate: "", safety: false }).tier;
    expect([at(14), at(15), at(60), at(61)]).toEqual(["Critical", "Urgent", "Urgent", "Standard"]);
  });
});
describe("conflicts", () => {
  it("normalises suffixes and punctuation", () => { expect(normalise("Orchard & Vale Foods, Ltd.")).toBe("orchard and vale foods"); expect(levenshtein("kitten", "sitting")).toBe(3); });
  it("exact, similar and none", () => { expect(matchName("orchard and vale foods", "Orchard & Vale Foods")).toBe("exact"); expect(matchName("Tesselate Retail Limited", "Tessellate Retail Ltd")).toBe("similar"); expect(matchName("Harbor Lane Bakery", "Brightwater Marine Ltd")).toBeNull(); });
  it("S-02 is a hard conflict (adverse party is a current client)", () => { expect(checkConflicts(by("S-02")).level).toBe("Hard"); });
  it("S-03 is Review via a near-match to a former client", () => { const r = checkConflicts(by("S-03")); expect(r.level).toBe("Review"); expect(r.hits[0].how).toBe("similar"); });
  it("S-01 is Clear: acting against the same adverse party for another client is Info only", () => { const r = checkConflicts(by("S-01")); expect(r.level).toBe("Clear"); expect(r.hits[0].level).toBe("Info"); });
  it("a prospect who is adverse to a current client is a hard conflict", () => { expect(checkConflicts({ name: "Rylance Property Group", adverse: "" }).level).toBe("Hard"); });
  it("empty adverse gives no hits and splits parties", () => { expect(checkConflicts(by("S-06")).hits).toEqual([]); expect(splitParties("A; B;; C")).toEqual(["A", "B", "C"]); });
  it("several parties are all checked", () => { expect(checkConflicts({ name: "X Person", adverse: "Unknown Co; Penhallow Logistics" }).level).toBe("Hard"); });
  it("sample list roles are sane", () => { expect(CLIENTS.filter((c) => c.role === "adverse").every((c) => c.against)).toBe(true); });
});
describe("agent", () => {
  it("excerpt summary is quoted and bounded", () => { const s = excerptSummary(by("S-01")); expect(s.startsWith("As stated by the prospect:")).toBe(true); expect(s.length).toBeLessThan(470); });
  it("flags missing fields", () => { expect(missingFields(by("S-06")).length).toBe(2); expect(missingFields(by("S-01"))).toEqual([]); });
  it("runs four steps and the memo carries every result and the disclaimer", async () => {
    const r = await runIntake(by("S-02"), heuristicDeps, "demo");
    expect(r.steps.map((s) => s.tool)).toEqual(["intake_check", "conflict_check", "deadline_triage", "draft_memo"]);
    expect(r.memo).toMatch(/Result: hard conflict/); expect(r.memo).toMatch(/Do not proceed/); expect(r.memo).toMatch(/Not legal advice/); expect(r.summarySource).toBe("heuristic");
    expect(buildMemo(by("S-01"), "x", r.triage, r.conflicts)).toContain("Reference: S-01");
  });
});
describe("approval gate", () => {
  it("passes when everything is verified", () => { expect(validateApproval(gate)).toBeNull(); });
  it("needs an attorney name and a memo", () => { expect(validateApproval({ ...gate, attorney: " " })).toMatch(/attorney/); expect(validateApproval({ ...gate, memo: " " })).toMatch(/empty/); });
  it("blocks a hard conflict", () => { expect(validateApproval({ ...gate, conflict: "Hard" })).toMatch(/Hard conflict/); });
  it("a review conflict needs the tick and a note", () => { expect(validateApproval({ ...gate, conflict: "Review" })).toMatch(/Tick/); expect(validateApproval({ ...gate, conflict: "Review", ackConflict: true, note: "short" })).toMatch(/note/); expect(validateApproval({ ...gate, conflict: "Review", ackConflict: true, note: "Former client matter closed, no overlap." })).toBeNull(); });
  it("dates need verification", () => { expect(validateApproval({ ...gate, verifiedDates: false })).toMatch(/verified/); expect(validateApproval({ ...gate, verifiedDates: false, hasDeadline: false })).toBeNull(); });
  it("a stale memo blocks approval", () => { expect(validateApproval({ ...gate, stale: true })).toMatch(/changed/); });
});
describe("intake validation", () => {
  const ok = { name: "Test Person", email: "t@mailbox.example", matterType: "injury", keyDate: "2026-11-01", adverse: "", description: "Something happened to me last month.", hearingDate: "" };
  it("accepts a good form", () => { expect(validateIntake(ok, SAMPLE_TODAY)).toBeNull(); });
  it("rejects bad fields", () => {
    expect(validateIntake({ ...ok, name: "" }, SAMPLE_TODAY)).toMatch(/name/); expect(validateIntake({ ...ok, email: "nope" }, SAMPLE_TODAY)).toMatch(/email/);
    expect(validateIntake({ ...ok, matterType: "x" }, SAMPLE_TODAY)).toMatch(/matter/); expect(validateIntake({ ...ok, keyDate: "2027-01-01" }, SAMPLE_TODAY)).toMatch(/after/);
    expect(validateIntake({ ...ok, keyDate: "2026-13-01" }, SAMPLE_TODAY)).toMatch(/real date/); expect(validateIntake({ ...ok, description: "short" }, SAMPLE_TODAY)).toMatch(/20/);
    expect(validateIntake({ ...ok, description: "x".repeat(2001) }, SAMPLE_TODAY)).toMatch(/long/);
  });
});
const as = (who = "m-hale"): State => ({ ...seedState(), me: who });
const ok = { ackConflict: true, verifiedDates: true };
const form = { name: "Test Person", email: "t@mailbox.example", matterType: "contract", keyDate: "2026-11-01", adverse: "Unknown Co", description: "Something happened with a supplier last month.", hearingDate: "", safety: false };

describe("saved data", () => {
  it("survives garbage and drops damaged rows without throwing", () => {
    for (const raw of ["{bad", "null", "[]", '{"v":2}', '{"v":2,"matters":{"a":null},"order":["a"],"members":[null]}']) expect(parseState(raw)).toEqual(emptyState());
    const j = JSON.parse(JSON.stringify(as()));
    j.matters["S-01"].run.triage.reasons = null; j.matters["S-02"] = 7; j.order.push("nope", "S-03"); j.audit = [null, 3]; j.rules = { periods: {} }; j.me = "ghost"; j.apiKeys = "x";
    const s = parseState(JSON.stringify(j));
    expect(s.matters["S-01"]).toBeUndefined(); expect(s.order).not.toContain("S-02"); expect(s.order.filter((i) => i === "S-03")).toHaveLength(1);
    expect(s.audit).toEqual([]); expect(s.rules).toEqual(DEFAULT_RULES); expect(s.me).toBeNull(); expect(s.apiKeys).toEqual([]);
    expect(() => analytics(s, Date.now())).not.toThrow();
  });
  it("round-trips the seed and caps the audit log", () => {
    const s = as(); expect(parseState(JSON.stringify(s)).order).toEqual(s.order);
    let x = s; for (let i = 0; i < MAX_AUDIT + 5; i++) x = addAudit(x, "a", "e", "d".repeat(500));
    expect(x.audit).toHaveLength(MAX_AUDIT); expect(x.audit.at(-1)!.detail.length).toBe(300);
  });
});
describe("damaged unchecked names", () => {
  it("drops a matter whose unchecked list is not a list of strings, and keeps valid ones", () => {
    for (const bad of ["???", 5, {}, null, [1]]) {
      const j = JSON.parse(JSON.stringify(as()));
      j.matters["S-01"].run.conflicts.unchecked = bad;
      expect(parseState(JSON.stringify(j)).matters["S-01"]).toBeUndefined();
    }
    const j = JSON.parse(JSON.stringify(as()));
    j.matters["S-01"].run.conflicts.unchecked = ["???"];
    expect(parseState(JSON.stringify(j)).matters["S-01"]).toBeDefined();
  });
});

describe("roles and the gate", () => {
  it("paralegals edit but cannot decide; viewers change nothing", () => {
    expect(decide(as("m-noor"), "S-01", "approved", ok).error).toMatch(/attorney/);
    const v: State = { ...as(), members: [...as().members, { id: "v", name: "View Only", email: "v@x.example", role: "viewer", status: "active" }], me: "v" };
    for (const r of [saveMemo(v, "S-01", "x"), saveNote(v, "S-01", "x"), toggleStar(v, "S-01"), assign(v, ["S-01"], "X"), setArchived(v, ["S-01"], true), regenerate(v, "S-01"), addIntake(v, form)]) { expect(r.error).toBeTruthy(); expect(r.s).toBe(v); }
    expect(applyRules(as("m-sam"), DEFAULT_RULES).error).toMatch(/partner/);
  });
  it("approves S-01 once dates are verified, freezes it, and reopen unfreezes", () => {
    expect(decide(as(), "S-01", "approved", { ackConflict: false, verifiedDates: false }).error).toMatch(/verified/);
    const a = decide(as(), "S-01", "approved", ok).s;
    expect(statusOf(a.matters["S-01"])).toBe("Approved"); expect(a.matters["S-01"].decision!.by).toBe("Marguerite Hale");
    expect(saveMemo(a, "S-01", "x").error).toMatch(/Reopen/); expect(memoText(a.matters["S-01"]).split("\n")[0]).toContain("APPROVED IN DEMO");
    expect(reopen(a, "S-01").s.matters["S-01"].decision).toBeUndefined();
  });
  it("never approves a hard conflict; a review conflict needs a note", () => {
    expect(decide(as(), "S-02", "approved", ok).error).toMatch(/Hard/);
    expect(decide(as(), "S-02", "declined").error).toBeUndefined();
    expect(decide(as(), "S-03", "approved", ok).error).toMatch(/note/);
    expect(decide(saveNote(as(), "S-03", "Former matter closed in 2024, no overlap.").s, "S-03", "approved", ok).error).toBeUndefined();
  });
});
describe("hand-written text is never silently overwritten", () => {
  const mine = "My own memo text.";
  const edited = () => saveMemo(as(), "S-03", mine).s;
  it("keeps it when facts change, flags it and blocks approval until reviewed", () => {
    const f = { matterType: "employment", keyDate: "2026-06-10", adverse: "Nobody Co", description: "I was dismissed after raising a complaint about overtime pay.", hearingDate: "", safety: false };
    const s = editFacts(edited(), "S-03", f).s, m = s.matters["S-03"];
    expect(m.memo).toBe(mine); expect(m.stale).toBe(true); expect(decide(s, "S-03", "approved", ok).error).toMatch(/changed/);
    expect(keepMemo(s, "S-03").s.matters["S-03"]).toMatchObject({ memo: mine, stale: false });
  });
  it("keeps it when rules or the escalation contact change", () => {
    expect(applyRules(edited(), { ...DEFAULT_RULES, list: [] }).s.matters["S-03"]).toMatchObject({ memo: mine, stale: true });
    const h = saveMemo(as(), "S-02", mine).s;
    expect(saveSettings(h, { desk: "Desk", partner: "R. Quill" }).s.matters["S-02"].memo).toBe(mine);
  });
  it("refuses a model run unless this exact text was agreed", () => {
    const s = edited(), run = { ...s.matters["S-03"].run, memo: "model memo" };
    expect(applyRun(s, "S-03", run).error).toMatch(/kept/);
    expect(applyRun(s, "S-03", run, "older text").error).toMatch(/kept/);
    expect(applyRun(s, "S-03", run, mine).s.matters["S-03"].memo).toBe("model memo");
  });
});
describe("undo reverses only its own action", () => {
  it("keeps later work on the same and other matters", () => {
    const before = as(), after = toggleStar(before, "S-01").s;
    const later = saveMemo(assign(after, ["S-04"], "Samuel Adeyemi").s, "S-01", "typed later").s;
    const u = undoChange(later, before, after).s;
    expect(u.matters["S-01"]).toMatchObject({ starred: false, memo: "typed later" }); expect(u.matters["S-04"].assignee).toBe("Samuel Adeyemi");
    expect(u.audit.length).toBeGreaterThan(later.audit.length);
  });
  it("will not undo a regeneration after the new memo was edited", () => {
    const before = saveMemo(as(), "S-01", "first text").s, after = regenerate(before, "S-01").s, later = saveMemo(after, "S-01", "second text").s;
    const u = undoChange(later, before, after);
    expect(u.error).toMatch(/changed/); expect(u.s.matters["S-01"].memo).toBe("second text");
    expect(undoChange(after, before, after).s.matters["S-01"].memo).toBe("first text");
  });
  it("restores a removed teammate without dropping newer ones", () => {
    const before = as(), after = removeMember(before, "m-noor").s;
    const later: State = { ...after, members: [...after.members, { id: "n", name: "New", email: "n@x.example", role: "viewer", status: "invited" }] };
    expect(undoChange(later, before, after).s.members.map((m) => m.id)).toEqual(expect.arrayContaining(["m-noor", "n"]));
  });
});
describe("intake, rules, queue and analytics", () => {
  it("adds an inquiry, checks it and numbers it", () => {
    const r = addIntake(as(), { ...form, adverse: "Penhallow Logistics" });
    expect(r.id).toBe("C-1"); expect(r.s.matters["C-1"].run.conflicts.level).toBe("Hard"); expect(r.s.notices[0].href).toContain("C-1");
  });
  it("validates rules and list entries", () => {
    expect(validateRules(DEFAULT_RULES)).toBeNull();
    expect(validateRules({ ...DEFAULT_RULES, criticalDays: 90 })).toMatch(/below/); expect(validateRules({ ...DEFAULT_RULES, urgentDays: NaN })).toMatch(/whole/);
    expect(addEntry([], { name: "  ", role: "current", matter: "" }).error).toBeTruthy(); expect(addEntry([], { name: "A Co", role: "adverse", matter: "" }).error).toMatch(/client/);
    const l = addEntry([], { name: "Zed Works", role: "current", matter: "" }).list; expect(addEntry(l, { name: "zed works ltd", role: "current", matter: "" }).error).toMatch(/already/);
  });
  it("previews rule changes without applying them", () => {
    const s = as(), c = previewRules(s, { ...DEFAULT_RULES, list: [] });
    expect(c.find((x) => x.id === "S-02")).toMatchObject({ fromConflict: "Hard", toConflict: "Clear" }); expect(s.matters["S-02"].run.conflicts.level).toBe("Hard");
  });
  it("filters and sorts the queue", () => {
    const s = as(), open = filterMatters(s, defaultFilters());
    expect(open).toHaveLength(6); expect(open[0].run.triage.tier).toBe("Critical");
    expect(filterMatters(s, { ...defaultFilters(), conflict: "Hard" }).map((m) => m.id)).toEqual(["S-02"]);
    expect(filterMatters(s, { ...defaultFilters(), q: "hartmann" }).map((m) => m.id)).toEqual(["S-05"]);
    expect(slaOf(s.matters["S-01"], Date.parse("2026-12-03T00:00:00Z")).label).toMatch(/Overdue/);
  });
  it("lists the docket soonest first and computes totals", () => {
    const d = docket(as(), SAMPLE_TODAY); expect(d[0].days).toBeLessThanOrEqual(d.at(-1)!.days);
    const a = analytics(as(), Date.parse("2026-12-01T13:30:00Z")); expect(a.total).toBe(24); expect(a.open).toBe(6); expect(a.approved + a.declined + a.info).toBe(18);
  });
});
describe("exports and share links", () => {
  it("neutralises CSV formulas", () => { expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)"); expect(safeCell("@x")).toBe("'@x"); expect(safeCell('a,"b"')).toBe('"a,""b"""'); expect(safeCell(null)).toBe(""); });
  it("exports the queue, the matter file and the audit log", () => {
    const s = as(), done = s.order.map((i) => s.matters[i]).filter((m) => m.decision);
    expect(queueCsv(filterMatters(s, defaultFilters())).split("\n")).toHaveLength(7);
    expect(fileCsv(done).split("\n")).toHaveLength(done.length + 1); expect(JSON.parse(fileJson(done))).toHaveLength(done.length);
    expect(auditCsv(s.audit)).toContain("\n"); expect(memoText(s.matters["S-01"]).split("\n")[0]).toContain("NOT APPROVED");
  });
  it("share links hold no names, email, inquiry text or safety flag, and reject tampering", () => {
    const m = editFacts(as(), "S-01", { matterType: "injury", keyDate: "2024-12-09", adverse: "Gannet Freight Services", description: "A truck reversed into me at work and broke my wrist.", hearingDate: "", safety: true }).s.matters["S-01"];
    const x = summaryOf(m), t = JSON.stringify(x);
    for (const secret of ["Joanna", "mailbox", "truck", "Gannet", "safety"]) expect(t).not.toContain(secret);
    expect(decodeShare(encodeShare(x))).toEqual(x); expect(decodeShare("!!!")).toBeNull(); expect(decodeShare(encodeShare({ ...x, reasons: ["a".repeat(999)] }))).toBeNull();
  });
  it("marks dates and opposing names as evidence without losing text", () => {
    const i = INTAKES[1], seg = evidenceSegments(i.description, i.adverse);
    expect(seg.map((p) => p.text).join("")).toBe(i.description); expect(seg.some((p) => p.hit === "party")).toBe(true);
  });
  it("parseSummary validates model output", () => { expect(parseSummary('{"summary":" ok "}')).toBe("ok"); expect(() => parseSummary('{"summary":""}')).toThrow(); expect(() => parseSummary("nonsense")).toThrow(); });
});
describe("QA blockers on 47cd6af", () => {
  const client = "Gannet Freight Services";
  const withClient = (s: State) => applyRules(s, { ...s.rules, list: [...s.rules.list, { name: client, role: "current", matter: "HP-TEST" }] }).s;
  const level = (s: State) => s.matters["S-01"].run.conflicts.level;
  const archived = () => setArchived(as(), ["S-01"], true).s;
  const asked = () => decide(as(), "S-01", "info").s;
  it("1: restore, reopen and undo re-check against the current rules and keep hand-written text", () => {
    expect(level(withClient(as()))).toBe("Hard");
    for (const s of [setArchived(withClient(archived()), ["S-01"], false).s, reopen(withClient(asked()), "S-01").s]) { expect(level(s)).toBe("Hard"); expect(decide(s, "S-01", "approved", ok).error).toMatch(/Hard/); }
    const hand = reopen(withClient(decide(saveMemo(as(), "S-01", "Mine").s, "S-01", "info").s), "S-01").s;
    expect(hand.matters["S-01"]).toMatchObject({ memo: "Mine", stale: true });
    const a = archived(), later = withClient(a);
    expect(level(undoChange(later, as(), a).s)).toBe("Hard");
  });
  it("2: every listed opposing party is checked", () => {
    const r = checkConflicts({ name: "Some One", adverse: "Aa; Bb; Cc; Dd; Ee; Ff; Gg; Hh; Orchard & Vale Foods" });
    expect(r.level).toBe("Hard"); expect(r.checked).toHaveLength(10);
  });
  it("3: a model result made before the checks changed is refused", () => {
    const old = as().matters["S-01"].run, s = withClient(saveMemo(as(), "S-01", "Mine").s);
    const r = applyRun(s, "S-01", { ...old, memo: "model memo" }, "Mine");
    expect(r.error).toMatch(/checks changed/); expect(r.s).toBe(s);
  });
});
describe("QA defects 7 to 13 on 47cd6af", () => {
  it("7: names in other scripts are checked", () => {
    expect(checkConflicts({ name: "A B", adverse: "ООО Ромашка" }, [{ name: "ооо ромашка", role: "current", matter: "T" }]).level).toBe("Hard");
    expect(addEntry([], { name: "ООО Ромашка", role: "current", matter: "T" }).error).toBeUndefined();
    expect(matchName("Zoë Café", "Zoe Cafe")).toBe("exact");
  });
  it("10: no doubled word in the missing-date reason", () => {
    expect(triage({ matterType: "contract", keyDate: "", hearingDate: "", safety: false }).reasons[0]).not.toMatch(/date date/);
  });
  it("11: undoing a rules change re-checks a matter edited since", () => {
    const before = as(), after = applyRules(before, { ...before.rules, list: [...before.rules.list, { name: "Gannet Freight Services", role: "current", matter: "T" }] }).s;
    const later = saveMemo(after, "S-01", "Typed after").s;
    expect(undoChange(later, before, after).s.matters["S-01"]).toMatchObject({ memo: "Typed after", run: { conflicts: { level: "Clear" } } });
  });
  it("13: an incomplete matter needs a written reason to approve", () => {
    expect(as().matters["S-06"].run.triage.tier).toBe("Incomplete");
    expect(decide(as(), "S-06", "approved", ok).error).toMatch(/incomplete/);
    expect(decide(saveNote(as(), "S-06", "Dates confirmed by phone, memo is holding advice only.").s, "S-06", "approved", ok).error).toBeUndefined();
  });
});
describe("QA re-test on a686c84", () => {
  const withClient = (s: State) => applyRules(s, { ...s.rules, list: [...s.rules.list, { name: "Gannet Freight Services", role: "current", matter: "HP-TEST" }] }).s;
  it("an archived matter cannot be decided until it is restored and re-checked", () => {
    const a = withClient(setArchived(as(), ["S-01"], true).s);
    for (const o of ["approved", "info", "declined"] as const) { const r = decide(a, "S-01", o, ok); expect(r.error).toMatch(/Restore it first/); expect(r.s).toBe(a); }
    const back = setArchived(a, ["S-01"], false).s;
    expect(decide(back, "S-01", "approved", ok).error).toMatch(/Hard/);
  });
  it("undoing a reopen does not bring an approval back after the checks changed", () => {
    const approved = decide(as(), "S-01", "approved", ok).s;
    const opened = reopen(approved, "S-01").s;
    expect(undoChange(opened, approved, opened).s.matters["S-01"].decision?.outcome).toBe("approved");
    for (const later of [withClient(opened), withClient(setArchived(opened, ["S-01"], true).s)]) expect(undoChange(later, approved, opened).s.matters["S-01"].decision).toBeUndefined();
  });
  it("an opposing party with nothing to compare is Review, never Clear", () => {
    for (const adverse of ["???", "Nobody Known; --"]) { const r = checkConflicts({ name: "Some One", adverse }); expect(r.level).toBe("Review"); expect(r.unchecked).toHaveLength(1); }
    const s = editFacts(as(), "S-01", { matterType: "injury", keyDate: "2024-12-09", adverse: "???", description: "Something happened to me at the depot.", hearingDate: "", safety: false });
    expect(s.s.matters["S-01"].memo).toMatch(/could not be checked/);
  });
});

describe("Design QA 7 Dec", () => {
  it("triage step names the reason that set the urgency, in plain words", () => {
    const step = demoRun(INTAKES.find((i) => i.id === "S-05")!).steps[2];
    expect(step.output).toMatch(/^Critical\. A hearing is listed in 9 days/);
    expect(step.input).toContain("no safety concern flagged");
  });
});

describe("approved memo", () => {
  it("drops the draft title on approval and keeps it on the working draft", async () => {
    const { finalMemo } = await import("../src/lib/agent");
    const { seedState } = await import("../src/lib/seed");
    const approved = Object.values(seedState().matters).filter((m) => m.decision?.outcome === "approved");
    expect(approved.length).toBeGreaterThan(0);
    for (const m of approved) { expect(m.decision!.memo).not.toContain("DRAFT"); expect(m.memo).toContain("DRAFT FOR ATTORNEY REVIEW"); }
    expect(finalMemo("My own title\nbody")).toBe("My own title\nbody");
  });
});

describe("sample history times", () => {
  it("never records anything after the demo's now, or before the inquiry arrived", () => {
    const s = seedState();
    for (const a of s.audit) expect(Date.parse(a.at), `${a.ref} ${a.at}`).toBeLessThanOrEqual(SAMPLE_START);
    for (const m of Object.values(s.matters)) {
      if (!m.decision) continue;
      expect(Date.parse(m.decision.at), m.id).toBeGreaterThan(Date.parse(`${m.received.replace(" ", "T")}:00Z`));
    }
  });
});
