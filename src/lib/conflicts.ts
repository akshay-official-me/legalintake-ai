import { CLIENTS, type ClientEntry } from "./data";
export type Level = "Clear" | "Review" | "Hard";
export type Hit = { party: string; entry: ClientEntry; how: "exact" | "similar"; level: "Info" | "Review" | "Hard"; reason: string };
export type ConflictResult = { level: Level; hits: Hit[]; checked: string[]; unchecked?: string[] };
const SUFFIX = new Set(["ltd", "limited", "llp", "llc", "inc", "incorporated", "gmbh", "plc", "co", "corp", "the"]);

export const normalise = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter((t) => t && !SUFFIX.has(t)).join(" ");

export function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
export function matchName(a: string, b: string, maxEdits = 2): "exact" | "similar" | null {
  const x = normalise(a), y = normalise(b);
  if (!x || !y) return null;
  if (x === y) return "exact";
  if (Math.min(x.length, y.length) >= 6 && levenshtein(x, y) <= maxEdits) return "similar";
  const tx = x.split(" "), ty = y.split(" "), [s, l] = tx.length <= ty.length ? [tx, ty] : [ty, tx];
  return s.length >= 2 && s.every((t) => l.includes(t)) ? "similar" : null;
}
/** The adverse field may list several parties separated by semicolons. */
export const splitParties = (s: string) => s.split(/[;\n]/).map((p) => p.trim()).filter(Boolean);

const LEVEL_RANK = { Info: 0, Review: 1, Hard: 2 } as const;
export function checkConflicts(i: { name: string; adverse: string }, list: ClientEntry[] = CLIENTS, maxEdits = 2): ConflictResult {
  const hits: Hit[] = [];
  const adverse = splitParties(i.adverse);
  // A name with no letters or digits left cannot be compared, so it must never read as Clear.
  const unchecked = adverse.filter((p) => !normalise(p));
  for (const e of list) {
    for (const p of adverse) {
      const how = matchName(p, e.name, maxEdits); if (!how) continue;
      if (e.role === "current") hits.push({ party: p, entry: e, how, level: "Hard", reason: `Adverse party is a current client (${e.matter}).` });
      else if (e.role === "former") hits.push({ party: p, entry: e, how, level: "Review", reason: `Adverse party is a former client (${e.matter}). Duty of confidentiality may apply.` });
      else hits.push({ party: p, entry: e, how, level: "Info", reason: `The firm already acts against this party for ${e.against} (${e.matter}). Not a conflict by itself.` });
    }
    const how = matchName(i.name, e.name, maxEdits);
    if (how) {
      if (e.role === "adverse") hits.push({ party: i.name, entry: e, how, level: "Hard", reason: `The prospect matches a party the firm is adverse to for ${e.against} (${e.matter}).` });
      else hits.push({ party: i.name, entry: e, how, level: "Info", reason: `The prospect matches a ${e.role} client (${e.matter}): check for an existing matter.` });
    }
  }
  const top = hits.reduce<"Info" | "Review" | "Hard" | null>((m, h) => (m === null || LEVEL_RANK[h.level] > LEVEL_RANK[m] ? h.level : m), null);
  const level = top === "Hard" ? "Hard" : top === "Review" || unchecked.length ? "Review" : "Clear";
  return { level, hits, checked: [i.name, ...adverse.filter((p) => normalise(p))], ...(unchecked.length ? { unchecked } : {}) };
}
