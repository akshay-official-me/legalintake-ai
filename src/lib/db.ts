// Workspace state (v2). Everything the app shows lives here and persists in localStorage.
// Sample data only: Harlow & Pryce LLP and every person, company and matter in it are fictional.
import type { Run } from "./agent";
import { DEFAULT_RULES, MATTER_TYPES, type ClientEntry, type Intake, type Rules } from "./data";
import { parseDate } from "./triage";
import type { Level } from "./conflicts";

export type Role = "admin" | "attorney" | "paralegal" | "viewer";
export const ROLE_LABEL: Record<Role, string> = { admin: "Partner (admin)", attorney: "Attorney", paralegal: "Intake paralegal", viewer: "Viewer" };
export type Member = { id: string; name: string; email: string; role: Role; status: "active" | "invited" };
export type Outcome = "approved" | "declined" | "info";
export const OUTCOME_LABEL: Record<Outcome, string> = { approved: "Memo approved", declined: "Declined", info: "More information asked" };
export type Decision = { outcome: Outcome; by: string; at: string; note: string; memo?: string };
export type MatterRec = Intake & {
  assignee: string; starred: boolean; archived: boolean; custom?: boolean;
  run: Run;
  /** The editable memo. When it differs from `run.memo`, a person wrote it and nothing replaces it without asking. */
  memo: string;
  /** Set when the checks changed underneath a hand-written memo. Approval waits until a person looks. */
  stale?: boolean;
  note: string; decision?: Decision;
};
export type AuditEntry = { id: number; at: string; ref: string; event: string; detail: string; actor: string };
export type Notice = { id: number; at: string; title: string; body: string; href?: string; read: boolean };
export type ApiKey = { id: string; name: string; prefix: string; createdAt: string };
export type Settings = { desk: string; partner: string };
export type Onboarding = { dismissed: boolean; steps: Record<string, boolean> };
export type State = {
  v: 2; seeded: boolean; clockOrigin: number; me: string | null;
  matters: Record<string, MatterRec>; order: string[]; audit: AuditEntry[]; notices: Notice[];
  members: Member[]; apiKeys: ApiKey[]; integrations: Record<string, boolean>; rules: Rules;
  settings: Settings; onboarding: Onboarding; nextId: number;
};

export const KEY = "legalintake:v3";
export const MAX_AUDIT = 600;
export const MAX_CUSTOM = 50;
export const MAX_LIST = 60;
export const MAX_MEMO = 6000;
/** The sample workspace clock starts here and then runs in real time, so follow-up targets make sense. */
export const SAMPLE_START = Date.parse("2026-12-01T13:30:00Z");

export const emptyState = (): State => ({
  v: 2, seeded: false, clockOrigin: 0, me: null, matters: {}, order: [], audit: [], notices: [], members: [], apiKeys: [], integrations: {},
  rules: DEFAULT_RULES, settings: { desk: "Harlow & Pryce intake desk", partner: "the conflicts partner" }, onboarding: { dismissed: false, steps: {} }, nextId: 1,
});

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strs = (v: Obj, keys: string[]) => keys.every((k) => typeof v[k] === "string");
const all = (v: unknown, ok: (x: unknown) => boolean) => Array.isArray(v) && v.every(ok);
const isStr = (x: unknown) => typeof x === "string";
function validRun(r: unknown): boolean {
  if (!obj(r) || !strs(r, ["mode", "memo", "summary", "summarySource"]) || !all(r.missing, isStr)) return false;
  if (!all(r.steps, (s) => obj(s) && strs(s, ["tool", "input", "output", "source"]))) return false;
  const t = r.triage, c = r.conflicts;
  if (!obj(t) || !strs(t, ["tier", "basis"]) || !all(t.reasons, isStr) || !(t.limitation === null || typeof t.limitation === "string") || !(t.daysLeft === null || typeof t.daysLeft === "number")) return false;
  return obj(c) && typeof c.level === "string" && all(c.checked, isStr) && (c.unchecked === undefined || all(c.unchecked, isStr)) && all(c.hits, (h) => obj(h) && strs(h, ["party", "how", "level", "reason"]) && obj(h.entry) && typeof h.entry.name === "string");
}
function validMatter(m: unknown): m is MatterRec {
  if (!obj(m) || !strs(m, ["id", "received", "name", "email", "matterType", "keyDate", "adverse", "description", "hearingDate", "assignee", "memo", "note"])) return false;
  if (!MATTER_TYPES.some((t) => t.id === m.matterType) || !validRun(m.run)) return false;
  const d = m.decision;
  return d === undefined || (obj(d) && strs(d, ["outcome", "by", "at", "note"]) && (d.memo === undefined || typeof d.memo === "string"));
}
const validEntry = (e: unknown): e is ClientEntry => obj(e) && strs(e, ["name", "role", "matter"]) && ["current", "former", "adverse"].includes(e.role as string) && (e.against === undefined || typeof e.against === "string");
function validRules(r: unknown): r is Rules {
  return obj(r) && obj(r.periods) && MATTER_TYPES.every((m) => Number.isFinite((r.periods as Obj)[m.id])) &&
    ["criticalDays", "urgentDays", "hearingCriticalDays", "hearingUrgentDays", "maxEdits"].every((k) => Number.isFinite(r[k])) && all(r.list, validEntry);
}
const list = <T,>(v: unknown, ok: (x: Obj) => boolean): T[] => (Array.isArray(v) ? (v.filter((x) => obj(x) && ok(x)) as T[]) : []);

/** Reads saved state defensively: damaged storage falls back to an empty workspace and bad rows are dropped. */
export function parseState(raw: string | null): State {
  const base = emptyState();
  if (!raw) return base;
  try {
    const j = JSON.parse(raw);
    if (!obj(j) || j.v !== 2 || !obj(j.matters) || !Array.isArray(j.order)) return base;
    const matters = Object.fromEntries(Object.entries(j.matters).filter(([k, v]) => validMatter(v) && v.id === k)) as Record<string, MatterRec>;
    const members = list<Member>(j.members, (m) => strs(m, ["id", "name", "email", "role", "status"]) && Object.hasOwn(ROLE_LABEL, m.role as string));
    if (!members.length || !Object.keys(matters).length) return base;
    const st = obj(j.settings) && strs(j.settings, ["desk", "partner"]) ? (j.settings as Settings) : base.settings;
    const ob = obj(j.onboarding) && obj(j.onboarding.steps) ? (j.onboarding as Onboarding) : base.onboarding;
    return {
      v: 2, seeded: true, clockOrigin: Number.isFinite(j.clockOrigin) ? (j.clockOrigin as number) : 0,
      me: typeof j.me === "string" && members.some((m) => m.id === j.me) ? j.me : null,
      matters, order: [...new Set(j.order.filter((i): i is string => typeof i === "string" && Object.hasOwn(matters, i)))], members,
      audit: list<AuditEntry>(j.audit, (a) => typeof a.id === "number" && strs(a, ["at", "ref", "event", "detail", "actor"])).slice(-MAX_AUDIT),
      notices: list<Notice>(j.notices, (n) => typeof n.id === "number" && strs(n, ["at", "title", "body"])),
      apiKeys: list<ApiKey>(j.apiKeys, (k) => strs(k, ["id", "name", "prefix", "createdAt"])),
      integrations: obj(j.integrations) ? (j.integrations as Record<string, boolean>) : {},
      rules: validRules(j.rules) ? j.rules : base.rules, settings: st, onboarding: ob,
      nextId: Number.isFinite(j.nextId) ? (j.nextId as number) : 1,
    };
  } catch { return base; }
}

export const nowMs = (s: Pick<State, "clockOrigin">) => SAMPLE_START + (Date.now() - (s.clockOrigin || Date.now()));
export const nowIso = (s: Pick<State, "clockOrigin">) => new Date(nowMs(s)).toISOString();
export const me = (s: State) => s.members.find((m) => m.id === s.me) ?? null;

export type Action = "decide" | "edit" | "rules" | "team" | "keys" | "reset";
/** Mock role permissions, enforced in the browser only. A real product would also enforce them on a server. */
export function can(role: Role | undefined, a: Action): boolean {
  if (role === "admin") return true;
  if (role === "attorney") return a === "decide" || a === "edit";
  return role === "paralegal" && a === "edit";
}
export const allowed = (s: State, a: Action) => can(me(s)?.role, a);

export function addAudit(s: State, ref: string, event: string, detail: string, actor?: string, at = nowIso(s)): State {
  const id = (s.audit[s.audit.length - 1]?.id ?? 0) + 1;
  return { ...s, audit: [...s.audit, { id, at, ref, event, detail: detail.slice(0, 300), actor: actor ?? me(s)?.name ?? "System" }].slice(-MAX_AUDIT) };
}
export function addNotice(s: State, title: string, body: string, href?: string): State {
  const id = (s.notices[0]?.id ?? 0) + 1;
  return { ...s, notices: [{ id, at: nowIso(s), title, body, href, read: false }, ...s.notices].slice(0, 40) };
}
export const markStep = (s: State, step: string): State => (s.onboarding.steps[step] ? s : { ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, [step]: true } } });

export type IntakeForm = { name: string; email: string; matterType: string; keyDate: string; adverse: string; description: string; hearingDate: string };
export function validateIntake(f: IntakeForm, today: string): string | null {
  const t = parseDate(today) as number;
  if (f.name.trim().length < 2) return "Enter the prospect's name (at least 2 characters).";
  if (f.name.length > 80) return "Name is too long (max 80 characters).";
  if (!/^[^\s@<>]{1,64}@[^\s@<>]{1,200}\.[A-Za-z]{2,}$/.test(f.email.trim())) return "Enter a valid email address.";
  if (!MATTER_TYPES.some((m) => m.id === f.matterType)) return "Choose a matter type.";
  if (f.keyDate) { const d = parseDate(f.keyDate); if (d === null) return "The key date must be a real date (YYYY-MM-DD)."; if (d > t) return "The key date cannot be after the sample date."; if (f.keyDate < "1950-01-01") return "The key date is too far in the past."; }
  if (f.hearingDate) { if (parseDate(f.hearingDate) === null) return "The hearing date must be a real date (YYYY-MM-DD)."; if (f.hearingDate < "1950-01-01" || f.hearingDate > "2100-01-01") return "Check the year of the hearing date."; }
  if (f.adverse.length > 200) return "Opposing party is too long (max 200 characters).";
  if (f.description.trim().length < 20) return "Describe what happened in at least 20 characters.";
  if (f.description.length > 2000) return "The description is too long (max 2000 characters).";
  return null;
}
export type Gate = { memo: string; attorney: string; note: string; conflict: Level; hasDeadline: boolean; ackConflict: boolean; verifiedDates: boolean; stale?: boolean; incomplete?: boolean };
/** The attorney gate. Declining and asking for more information are always open to an attorney; saving the memo needs all of this. */
export function validateApproval(g: Gate): string | null {
  if (g.attorney.trim().length < 2 || g.attorney.length > 60) return "Enter the approving attorney's name (2 to 60 characters).";
  if (!g.memo.trim()) return "The memo is empty.";
  if (g.memo.length > MAX_MEMO) return `The memo is too long (max ${MAX_MEMO} characters).`;
  if (g.conflict === "Hard") return "Hard conflict: this matter cannot be saved. Decline it or ask for more information, and escalate to the conflicts partner.";
  if (g.stale) return "The checks changed after the memo was edited. Replace the memo or confirm your text first.";
  if (g.conflict === "Review") {
    if (!g.ackConflict) return "Tick the box to confirm you reviewed the conflict matches.";
    if (g.note.trim().length < 10) return "Record how the conflict was cleared in the note (at least 10 characters).";
  }
  if (g.incomplete && g.note.trim().length < 10) return "This matter is incomplete. Write in the note why it can be approved (at least 10 characters).";
  if (g.hasDeadline && !g.verifiedDates) return "Tick the box to confirm you verified the dates yourself.";
  return null;
}
export function validateRules(r: Rules): string | null {
  const days = [...Object.values(r.periods), r.criticalDays, r.urgentDays, r.hearingCriticalDays, r.hearingUrgentDays];
  if (!days.every((v) => Number.isInteger(v) && v >= 1 && v <= 10_000)) return "Use whole numbers of days from 1 to 10,000.";
  if (r.criticalDays >= r.urgentDays) return "The Critical limit must be below the Urgent limit.";
  if (r.hearingCriticalDays >= r.hearingUrgentDays) return "The hearing Critical limit must be below the hearing Urgent limit.";
  if (![0, 1, 2, 3].includes(r.maxEdits)) return "Spelling tolerance is 0 to 3 letters.";
  if (r.list.length > MAX_LIST) return `The conflicts list holds at most ${MAX_LIST} names.`;
  return null;
}
