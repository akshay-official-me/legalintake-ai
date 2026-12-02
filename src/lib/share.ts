// Read-only share links. The summary travels inside the link itself: no server, no names, no email, no enquiry text.
import type { MatterRec } from "./db";
import { typeLabel } from "./queue";

export type Shared = { v: 1; ref: string; type: string; tier: string; limitation: string; days: number | null; conflict: string; hits: number; reasons: string[]; basis: string; status: string };
export function summaryOf(m: MatterRec): Shared {
  const t = m.run.triage;
  return {
    v: 1, ref: m.id, type: typeLabel(m.matterType), tier: t.tier, limitation: t.limitation ?? "", days: t.daysLeft, conflict: m.run.conflicts.level, hits: m.run.conflicts.hits.length,
    // A personal-safety flag is too sensitive to put in a link.
    reasons: t.reasons.filter((r) => !/personal-safety/i.test(r)).slice(0, 4).map((r) => r.slice(0, 200)), basis: t.basis.slice(0, 200),
    status: !m.decision ? "NOT APPROVED" : m.decision.outcome === "approved" ? "memo approved (demo)" : m.decision.outcome === "declined" ? "declined" : "waiting on prospect",
  };
}
const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
export const encodeShare = (x: Shared) => toB64(JSON.stringify(x));
const str = (v: unknown, n: number): v is string => typeof v === "string" && v.length <= n;
/** The link is untrusted input: anything unexpected returns null. */
export function decodeShare(raw: string): Shared | null {
  if (!raw || raw.length > 6000) return null;
  try {
    const j = JSON.parse(fromB64(raw)) as Shared;
    const ok = j?.v === 1 && str(j.ref, 12) && str(j.type, 40) && str(j.tier, 12) && str(j.limitation, 10) && (j.days === null || Number.isFinite(j.days)) && str(j.conflict, 8) &&
      Number.isInteger(j.hits) && Array.isArray(j.reasons) && j.reasons.length <= 4 && j.reasons.every((r) => str(r, 200)) && str(j.basis, 200) && str(j.status, 30);
    return ok ? j : null;
  } catch { return null; }
}
