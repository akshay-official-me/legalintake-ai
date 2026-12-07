"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Dialog, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { addEntry, applyRules, previewRules } from "@/lib/actions";
import { DEFAULT_RULES, MATTER_TYPES, type ClientEntry, type Role, type Rules } from "@/lib/data";
import { allowed, markStep, validateRules } from "@/lib/db";
import { ConflictBadge, RoleNote, TierBadge } from "../parts";
import { useAct, useWorkspace } from "../workspace";

type Num = "criticalDays" | "urgentDays" | "hearingCriticalDays" | "hearingUrgentDays";
const NUMS: [Num, string][] = [["criticalDays", "Critical: days to limitation, up to"], ["urgentDays", "Urgent: days to limitation, up to"], ["hearingCriticalDays", "Critical: days to hearing, up to"], ["hearingUrgentDays", "Urgent: days to hearing, up to"]];
const ROLE_TEXT: Record<Role, string> = { current: "current client", former: "former client", adverse: "adverse party" };
const num = (v: string) => (v === "" ? NaN : Number(v));
const shown_ = (v: number) => (Number.isFinite(v) ? v : "");

export function RulesPage() {
  const { s, update } = useWorkspace();
  const act = useAct();
  const admin = allowed(s, "rules");
  const [d, setD] = useState<Rules>(s.rules);
  const [shown, setShown] = useState(false);
  const [asking, setAsking] = useState(false);
  const [entry, setEntry] = useState<ClientEntry>({ name: "", role: "current", matter: "", against: "" });
  const [entryErr, setEntryErr] = useState<string | null>(null);
  // If the saved rules change underneath this form (apply, undo, another tab), show the saved ones.
  const saved = JSON.stringify(s.rules);
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) { setSeen(saved); setD(s.rules); setShown(false); }
  const err = validateRules(d);
  const changes = shown && !err ? previewRules(s, d) : [];
  const change = (p: Partial<Rules>) => { setD({ ...d, ...p }); setShown(false); };
  const dirty = JSON.stringify(d) !== saved;
  const add = () => {
    const r = addEntry(d.list, entry);
    setEntryErr(r.error ?? null);
    if (!r.error) { change({ list: r.list }); setEntry({ name: "", role: entry.role, matter: "", against: "" }); }
  };
  return (
    <>
      <PageHeader title="Rules and conflicts list" sub="Plain rules, no model. Preview which open matters would change before you apply. Decided and archived matters are never re-checked." />
      <RoleNote need="rules" />
      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 space-y-4">
          <Card>
            <h2>Urgency thresholds</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">{NUMS.map(([k, label]) => <Field key={k} label={label}><input type="number" inputMode="numeric" className={`${inputCls} num`} disabled={!admin} value={shown_(d[k])} onChange={(e) => change({ [k]: num(e.target.value) })} /></Field>)}</div>
            <h3 className="mt-5 !font-sans text-sm font-semibold">Sample limitation periods (days)</h3>
            <p className="text-xs text-muted-foreground">Illustrative numbers for the demo. They are not law in any jurisdiction.</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">{MATTER_TYPES.map((t) => <Field key={t.id} label={`${t.label}, from ${t.anchor}`}><input type="number" inputMode="numeric" className={`${inputCls} num`} disabled={!admin} value={shown_(d.periods[t.id])} onChange={(e) => change({ periods: { ...d.periods, [t.id]: num(e.target.value) } })} /></Field>)}</div>
          </Card>
          <Card>
            <h2>Conflicts list <span className="num text-sm text-muted-foreground">{d.list.length}</span></h2>
            <div className="mt-3"><Field label="Near-spelling tolerance" hint="Letters that may differ in names of six characters or more."><select className={inputCls} disabled={!admin} value={d.maxEdits} onChange={(e) => change({ maxEdits: Number(e.target.value) })}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field></div>
            <ul aria-label="Conflicts list" className="mt-3 divide-y divide-border">{d.list.map((e, i) => (
              <li key={`${e.name}${e.role}`} className="flex items-center justify-between gap-2 py-1.5">
                <div className="min-w-0"><p className="break-words text-sm">{e.name} <Badge tone={e.role === "current" ? "bad" : e.role === "former" ? "warn" : "info"}>{ROLE_TEXT[e.role]}</Badge></p><p className="num break-words text-xs text-muted-foreground">{e.matter}{e.against ? ` · for ${e.against}` : ""}</p></div>
                <Button size="sm" variant="ghost" disabled={!admin} aria-label={`Remove ${e.name}`} onClick={() => change({ list: d.list.filter((_, n) => n !== i) })}>Remove</Button>
              </li>
            ))}</ul>
            <form className="mt-3 grid gap-3 border-t border-border pt-3 sm:grid-cols-2" noValidate onSubmit={(e) => { e.preventDefault(); add(); }}>
              <Field label="Name to add"><input className={inputCls} maxLength={80} disabled={!admin} value={entry.name} onChange={(e) => setEntry({ ...entry, name: e.target.value })} /></Field>
              <Field label="Relationship"><select className={inputCls} disabled={!admin} value={entry.role} onChange={(e) => setEntry({ ...entry, role: e.target.value as Role })}>{(Object.keys(ROLE_TEXT) as Role[]).map((r) => <option key={r} value={r}>{ROLE_TEXT[r]}</option>)}</select></Field>
              <Field label="Matter reference (optional)"><input className={inputCls} maxLength={80} disabled={!admin} value={entry.matter} onChange={(e) => setEntry({ ...entry, matter: e.target.value })} /></Field>
              {entry.role === "adverse" && <Field label="Client the firm acts for"><input className={inputCls} maxLength={80} disabled={!admin} value={entry.against} onChange={(e) => setEntry({ ...entry, against: e.target.value })} /></Field>}
              {entryErr && <p role="alert" className="text-sm text-bad sm:col-span-2">{entryErr}</p>}
              <div className="sm:col-span-2"><Button type="submit" variant="outline" disabled={!admin}>Add to the draft list</Button></div>
            </form>
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          <Card aria-live="polite" className="lg:sticky lg:top-4">
            <h2>Preview and apply</h2>
            {dirty && <p className="mt-2 text-sm"><Badge tone="warn">Not applied yet</Badge></p>}
            {err && <p role="alert" className="mt-3 text-sm text-bad">{err}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="outline" disabled={!!err} onClick={() => { setShown(true); update((x) => markStep(x, "rules")); }}>Preview changes</Button>
              <Button disabled={!admin || !shown || !!err || !dirty} onClick={() => { if (act((x) => applyRules(x, d), "Rules applied", true)) setShown(false); }}>Apply rules</Button>
              <Button variant="ghost" disabled={!admin} onClick={() => setAsking(true)}>Load defaults</Button>
            </div>
            {!shown ? <p className="mt-3 text-sm text-muted-foreground">Change a rule, then preview. Nothing is saved until you apply.</p> : changes.length === 0 ? <p className="mt-3 text-sm">No open matter would change urgency, date or conflict result.</p> : (
              <>
                <p className="mt-3 text-sm">{changes.length} open matter(s) would change. Memos you edited by hand are kept and flagged for review.</p>
                <ul aria-label="Matters that would change" className="mt-2 divide-y divide-border">{changes.map((c) => (
                  <li key={c.id} className="py-2"><Link href={`/app/matter/?id=${c.id}`} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{c.name}</Link>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs"><TierBadge tier={c.from} /> to <TierBadge tier={c.to} />{c.fromConflict !== c.toConflict && <><ConflictBadge level={c.fromConflict} /> to <ConflictBadge level={c.toConflict} /></>}</p></li>
                ))}</ul>
              </>
            )}
          </Card>
          <Card>
            <h2>How each check works</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>Conflicts: names are compared after removing punctuation and company endings: exact, near spelling, or all words of the shorter name appearing in the longer.</li>
              <li>An opposing party who is a current client is a Hard conflict. A former client needs Review. A prospect the firm is adverse to is Hard.</li>
              <li>Urgency: the key date plus the sample period gives a date; it and any hearing date are measured against the thresholds. A safety concern raises urgency.</li>
              <li>Memo: a fixed template around an excerpt of the inquiry. Your own model can write the fact summary only.</li>
              <li>Approval: only an attorney or partner. Hard conflicts cannot be approved; Review needs a tick and a note; dates need a tick.</li>
            </ul>
            <h3 className="mt-4 !font-sans text-sm font-semibold">Before anyone uses this for real</h3>
            <p className="mt-1 text-sm text-muted-foreground">It would need the firm&apos;s full client records, jurisdiction-specific limitation rules checked by a lawyer, server-side accounts and permissions, encrypted storage and a tamper-evident audit trail. None of that is in this demo.</p>
          </Card>
        </div>
      </div>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Replace the draft with the defaults?">
        <p className="text-sm">Thresholds, periods and the conflicts list in this form go back to the sample defaults. Names you added are dropped from the form. Nothing is saved until you apply.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button><Button onClick={() => { setAsking(false); change(DEFAULT_RULES); }}>Load defaults</Button></div>
      </Dialog>
    </>
  );
}
