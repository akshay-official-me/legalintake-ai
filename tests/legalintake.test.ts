import { describe, it, expect } from "vitest";
import { INTAKES, CLIENTS, SAMPLE_TODAY } from "@/lib/data";
import { addDays, daysBetween, parseDate, triage } from "@/lib/triage";
import { checkConflicts, levenshtein, matchName, normalise, splitParties } from "@/lib/conflicts";
import { buildMemo, excerptSummary, heuristicDeps, missingFields, runIntake } from "@/lib/agent";
import { addAudit, emptyState, parseState, validateApproval, validateAttorney, validateIntake, type Decision } from "@/lib/store";
import { safeCell, toCsv, toJson } from "@/lib/export";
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
    expect(r.memo).toMatch(/HARD/); expect(r.memo).toMatch(/Do not proceed/); expect(r.memo).toMatch(/Not legal advice/); expect(r.summarySource).toBe("heuristic");
    expect(buildMemo(by("S-01"), "x", r.triage, r.conflicts)).toContain("Reference: S-01");
  });
});
describe("approval gate", () => {
  it("passes when everything is verified", () => { expect(validateApproval(gate)).toBeNull(); });
  it("needs an attorney name and a memo", () => { expect(validateApproval({ ...gate, attorney: " " })).toMatch(/attorney/); expect(validateApproval({ ...gate, memo: " " })).toMatch(/empty/); });
  it("blocks a hard conflict", () => { expect(validateApproval({ ...gate, conflict: "Hard" })).toMatch(/Hard conflict/); });
  it("a review conflict needs the tick and a note", () => { expect(validateApproval({ ...gate, conflict: "Review" })).toMatch(/Tick/); expect(validateApproval({ ...gate, conflict: "Review", ackConflict: true, note: "short" })).toMatch(/note/); expect(validateApproval({ ...gate, conflict: "Review", ackConflict: true, note: "Former client matter closed, no overlap." })).toBeNull(); });
  it("dates need verification", () => { expect(validateApproval({ ...gate, verifiedDates: false })).toMatch(/verified/); expect(validateApproval({ ...gate, verifiedDates: false, hasDeadline: false })).toBeNull(); });
  it("declining only needs a name", () => { expect(validateAttorney("")).toMatch(/name/); expect(validateAttorney("Ana Ruiz")).toBeNull(); });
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
describe("state and export", () => {
  it("parseState survives garbage", () => { expect(parseState("{bad")).toEqual(emptyState()); expect(parseState('{"v":2}')).toEqual(emptyState()); expect(parseState(null)).toEqual(emptyState()); });
  it("audit entries are numbered and capped in length", () => { const s = addAudit(addAudit(emptyState(), "a", "e", "d"), "b", "e", "x".repeat(500)); expect(s.audit.map((a) => a.id)).toEqual([1, 2]); expect(s.audit[1].detail.length).toBe(300); });
  it("neutralises CSV formulas and quotes specials", () => { expect(safeCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)"); expect(safeCell("+1")).toBe("'+1"); expect(safeCell("-2")).toBe("'-2"); expect(safeCell("@x")).toBe("'@x"); expect(safeCell('a,"b"')).toBe('"a,""b"""'); expect(safeCell(null)).toBe(""); });
  it("exports one header and one line per decision, injection-safe", () => {
    const d: Decision = { outcome: "approved", attorney: "=cmd|' /C calc'!A0", note: "ok, fine", at: "2026-12-01T10:00:00Z", row: { id: "S-01", received: "x", client: "Joanna Reyes", matterType: "Personal injury", adverse: "Gannet Freight Services", conflict: "Clear", tier: "Critical", limitation: "2026-12-09", daysLeft: "8" } };
    const csv = toCsv([d]); expect(csv.split("\n")).toHaveLength(2); expect(csv).toContain("'=cmd"); expect(JSON.parse(toJson([d]))[0].client).toBe("Joanna Reyes");
  });
  it("parseSummary validates model output", () => { expect(parseSummary('{"summary":" ok "}')).toBe("ok"); expect(() => parseSummary('{"summary":""}')).toThrow(); expect(() => parseSummary("nonsense")).toThrow(); });
});
