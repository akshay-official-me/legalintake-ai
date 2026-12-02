import { splitParties } from "./conflicts";

const MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
const DATE = new RegExp(`\\b(?:\\d{1,2} ${MONTH}(?: \\d{4})?|${MONTH}(?: \\d{4})?|\\d{4}-\\d{2}-\\d{2})\\b`, "g");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type Segment = { text: string; hit: "date" | "party" | null };
/** Marks dates and opposing-party names inside the prospect's own words, so a reader can check them at the source. */
export function evidenceSegments(text: string, adverse: string): Segment[] {
  const names = splitParties(adverse).flatMap((p) => {
    const short = p.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+(Ltd|Limited|LLP|LLC|Inc|GmbH|PLC)\.?$/i, "").trim();
    return [p, short, ...(short.split(" ").length > 2 ? [short.split(" ").slice(0, 3).join(" ")] : [])];
  }).filter((n) => n.length >= 4).sort((a, b) => b.length - a.length);
  const marks: { at: number; end: number; hit: "date" | "party" }[] = [];
  const add = (re: RegExp, hit: "date" | "party") => {
    for (const m of text.matchAll(re)) {
      const at = m.index, end = at + m[0].length;
      if (!marks.some((x) => at < x.end && end > x.at)) marks.push({ at, end, hit });
    }
  };
  // "May" alone is more often a verb than a month.
  add(DATE, "date");
  for (const n of names) add(new RegExp(escape(n), "gi"), "party");
  const out: Segment[] = [];
  let at = 0;
  for (const m of marks.filter((x) => text.slice(x.at, x.end) !== "May").sort((a, b) => a.at - b.at)) {
    if (m.at > at) out.push({ text: text.slice(at, m.at), hit: null });
    out.push({ text: text.slice(m.at, m.end), hit: m.hit });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: null });
  return out;
}
