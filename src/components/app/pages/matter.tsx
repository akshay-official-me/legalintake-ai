"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Badge, Button, Card, Dialog, Empty, ErrorBox, Field, inputCls } from "@/components/kit/ui";
import { CheckIcon, Icon } from "@/components/kit/icons";
import { AIModePanel } from "@/components/kit/ai-mode-panel";
import { useToast } from "@/components/kit/toast";
import { applyRun, assign, decide, editFacts, handWritten, isFrozen, keepMemo, liveRun, regenerate, reopen, saveMemo, saveNote, setArchived, toggleStar, type Facts } from "@/lib/actions";
import { confidenceOf, type Run } from "@/lib/agent";
import { useAISettings } from "@/lib/ai-settings";
import { MATTER_TYPES, SAMPLE_TODAY } from "@/lib/data";
import { niceDate, niceStamp, nextDates, plural } from "@/lib/dates";
import { MAX_MEMO, OUTCOME_LABEL, addAudit, allowed, markStep, me, type MatterRec, type Outcome } from "@/lib/db";
import { evidenceSegments } from "@/lib/evidence";
import { download, memoText } from "@/lib/exporter";
import { liveDeps } from "@/lib/live";
import { slaOf, statusOf, typeLabel } from "@/lib/queue";
import { encodeShare, summaryOf } from "@/lib/share";
import { ConflictBadge, RoleNote, StatusBadge, TierBadge } from "../parts";
import { tierColour } from "../docket-board";
import { useAct, useWorkspace } from "../workspace";
import { assignees } from "./queue";

const btnLink = "inline-flex min-h-11 items-center justify-center rounded-sm border border-border bg-card px-3 text-sm hover:bg-muted";
export function MatterPage() {
  const { s } = useWorkspace();
  const id = useSearchParams().get("id") ?? "";
  const m = Object.hasOwn(s.matters, id) ? s.matters[id] : null;
  if (!m) return <Empty title="Matter not found" body="It may belong to another browser, or the demo data was reset." action={<Link href="/app/queue/" className={btnLink}>Back to the queue</Link>} />;
  return <Detail key={m.id} m={m} />;
}

function Detail({ m }: { m: MatterRec }) {
  const { s, update, now } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const edit = allowed(s, "edit");
  const run = m.run, t = run.triage, c = run.conflicts;
  const conf = confidenceOf(run);
  const [next, later] = nextDates(t, m.hearingDate, SAMPLE_TODAY);
  const [menu, setMenu] = useState(false);
  const index = s.order.indexOf(m.id);
  useEffect(() => {
    if (!s.onboarding.steps.open) update((x) => markStep(x, "open"));
    else if (c.level === "Hard" && !s.onboarding.steps.conflict) update((x) => markStep(x, "conflict"));
  }, [s.onboarding.steps.open, s.onboarding.steps.conflict, c.level, update]);

  const share = async () => {
    const url = `${window.location.origin}/share/?d=${encodeShare(summaryOf(m))}`;
    try { await navigator.clipboard.writeText(url); toast("Share link copied. It holds the check summary, with no names, email or inquiry text."); }
    catch { window.prompt("Copy this share link", url); }
  };

  return (
    <div className="space-y-4 pb-36 lg:pb-20">
      <p className="print-only num text-xs">LegalIntake AI portfolio demo · SAMPLE data · not legal advice · status: {m.decision ? OUTCOME_LABEL[m.decision.outcome] : "NOT APPROVED"}</p>
      <div className="no-print flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
        <p><Link href="/app/" className="inline-flex min-h-11 items-center underline underline-offset-4">← Docket</Link><span className="num ml-3 text-muted-foreground">{m.id}</span></p>
        <button type="button" className={`${btnLink} gap-2 sm:hidden`} aria-expanded={menu} aria-controls="matter-actions" onClick={() => setMenu(!menu)}><Icon name="menu" size={16} />Actions</button>
        <div id="matter-actions" className={`${menu ? "grid w-full grid-cols-2" : "hidden"} max-w-full gap-1.5 p-1 sm:flex sm:w-auto sm:flex-wrap`}>
          {index > 0 && <Link className={btnLink} href={`/app/matter/?id=${s.order[index - 1]}`}>Previous</Link>}
          {index < s.order.length - 1 && <Link className={btnLink} href={`/app/matter/?id=${s.order[index + 1]}`}>Next</Link>}
          <Button variant="outline" disabled={!edit} aria-pressed={m.starred} onClick={() => act((x) => toggleStar(x, m.id))}><Icon name="star" size={16} fill={m.starred ? "currentColor" : "none"} />{m.starred ? "Starred" : "Star"}</Button>
          <Button variant="outline" onClick={() => void share()}><Icon name="link" size={16} />Share</Button>
          <Button variant="outline" onClick={() => window.print()}>Print / PDF</Button>
          <Button variant="outline" disabled={!edit} onClick={() => act((x) => setArchived(x, [m.id], !m.archived), m.archived ? "Restored" : "Archived", true)}>{m.archived ? "Restore" : "Archive"}</Button>
        </div>
      </div>
      <div className="masthead flex flex-wrap items-end justify-between gap-3 pb-3">
        <div className="min-w-0">
          <h1 className="break-words text-[1.6rem] leading-tight sm:text-4xl">{m.name} <span className="text-muted-foreground">v. {m.adverse || "party not given"}</span></h1>
          <p className="mt-1 text-[15px]">{typeLabel(m.matterType)} · received {niceStamp(m.received)}{m.custom ? " · added by you" : ""}</p>
          <p className="num mt-0.5 break-words text-xs text-muted-foreground">{m.email.split("@")[0]}<wbr />@{m.email.split("@")[1]}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TierBadge tier={t.tier} /><ConflictBadge level={c.level} />
          <span className="text-[13px] text-muted-foreground">{statusOf(m)} · {slaOf(m, now).label}</span>
        </div>
      </div>
      <RoleNote need="decide" />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_auto_1fr] xl:grid-cols-[19rem_minmax(0,1fr)_20rem] xl:grid-rows-[auto_1fr]">
        <div className="min-w-0 space-y-5 lg:col-start-1 xl:row-start-1">
          <FactsCard m={m} edit={edit} />
        </div>
        <div className="min-w-0 space-y-5 lg:col-start-1 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <MemoCard m={m} edit={edit} />
          <details className="no-print border border-border bg-card px-4">
            <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Summarize the facts with your own model (optional)</summary>
            <div className="space-y-3 pb-5"><AIModePanel /><LiveRun m={m} edit={edit} /></div>
          </details>
        </div>
        <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-3 lg:row-start-1 xl:col-start-3 xl:row-span-2">
          <section className="rise border-t-2 border-foreground pt-3">
            <h2>{next?.kind === "hearing" ? "Next: hearing" : "Limitation"}</h2>
            {next ? <p className="mt-1"><span className="font-display text-4xl" style={{ color: tierColour(t.tier) }}>{next.days < 0 ? `${plural(-next.days, "day")} past` : plural(next.days, "day")}</span><span className="block text-[13px] text-muted-foreground">{next.kind === "hearing" ? "to the hearing on" : next.days < 0 ? "since the sample limitation date," : "to the sample limitation date,"} <span className="whitespace-nowrap">{niceDate(next.date)}</span>, counted from the sample date, <span className="whitespace-nowrap">{niceDate(SAMPLE_TODAY)}</span></span></p> : <p className="mt-1 text-sm">No date can be computed yet.</p>}
            {later && <p className="mt-2 border-l-2 border-border pl-3 text-sm">Then the {later.kind === "hearing" ? "hearing" : "sample limitation date"}: <span className="whitespace-nowrap">{niceDate(later.date)}</span>, in {plural(later.days, "day")}.</p>}
            <ul aria-label="Urgency reasons" className="mt-2 list-disc space-y-1 pl-5 text-sm">{t.reasons.map((r) => <li key={r} className="break-words">{r}</li>)}</ul>
            <p className="mt-2 text-[13px] text-muted-foreground">{t.basis}</p>
            <p className="mt-2 text-sm">Confidence: <strong>{conf.level}</strong>. <span className="text-muted-foreground">{conf.why}</span></p>
            {run.missing.length > 0 && <p className="mt-2 bg-muted p-3 text-sm">Ask the prospect for: {run.missing.join("; ")}.</p>}
          </section>
          <section className="border-t-2 border-foreground pt-3">
            <h2>Conflict check</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">Names checked: {c.checked.join("; ") || "none"}. Compared with the sample list on the <Link href="/app/rules/" className="underline underline-offset-4">Rules page</Link>.</p>
            {c.unchecked && <p className="mt-2 break-words text-sm">Review: could not be checked: {c.unchecked.join("; ")}. Correct the opposing party in the facts.</p>}
            {c.hits.length === 0 ? !c.unchecked && <p className="mt-2 text-sm">No match on the sample list. A clear result is not a conflict clearance.</p> : (
              <ul aria-label="Conflict matches" className="mt-2 space-y-2">{c.hits.map((h, i) => (
                <li key={i} className="border border-border bg-card p-3 text-sm">
                  <p className="flex flex-wrap items-center gap-2"><Badge tone={h.level === "Hard" ? "bad" : h.level === "Review" ? "warn" : "info"}>{h.level}</Badge><span className="break-words font-semibold">{h.party}</span><span className="text-[13px] text-muted-foreground">{h.how === "exact" ? "exact name" : "similar spelling"}</span></p>
                  <p className="mt-1 break-words">{h.reason}</p>
                  <p className="mt-1 break-words text-[13px] text-muted-foreground">Source: list entry &ldquo;{h.entry.name}&rdquo; · {h.entry.role} · {h.entry.matter}</p>
                </li>
              ))}</ul>
            )}
          </section>
          <Gate m={m} />
        </div>
        <section className="min-w-0 border-t-2 border-foreground pt-3 lg:col-start-1 xl:row-start-2">
          <h2>How it was checked</h2>
          <ol aria-label="Agent steps" className="mt-2 divide-y divide-border">
            {run.steps.map((x) => (
              <li key={x.n} className="py-2.5 text-sm">
                <p><span className="font-semibold">{x.n}. {STEP_LABEL[x.tool] ?? x.tool}</span> <span className="text-[13px] text-muted-foreground">· {x.source === "sample-data" ? "sample list, no lookup" : x.source === "llm" ? "your LLM" : x.source === "heuristic" ? "excerpt, not an LLM" : "rules"}</span></p>
                <p className="mt-0.5 break-words">{x.output}</p>
                <p className="mt-0.5 break-words text-[13px] text-muted-foreground">Read: {x.input}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

const STEP_LABEL: Record<string, string> = { intake_check: "Read the inquiry", conflict_check: "Checked for conflicts", deadline_triage: "Dated the urgency", draft_memo: "Drafted the memo" };

/** The memo text laid out as a memorandum: title, reference block, numbered headings and lists. Display only. */
function Typeset({ text }: { text: string }) {
  const lines = text.split("\n");
  const titled = lines[0]?.startsWith("MEMORANDUM");
  const blank = lines.indexOf("");
  const headEnd = titled ? (blank < 0 ? lines.length : blank) : 0;
  return (
    <div className="memo break-words">
      {lines.map((l, i) => {
        if (i === 0 && titled) return <p key={i} className="mb-3 border-b border-foreground pb-2 text-base font-bold tracking-wide">{l}</p>;
        if (!l.trim()) return <div key={i} className="h-2" />;
        const field = i < headEnd ? /^([^:]{2,30}): (.*)$/.exec(l) : null;
        if (field) return <p key={i} className="whitespace-pre-wrap leading-6"><span className="text-muted-foreground">{field[1]}:</span> {field[2]}</p>;
        if (/^\d+\. /.test(l)) return <h3 key={i} className="mt-1 !font-bold">{l}</h3>;
        if (l.startsWith("- ")) return <p key={i} className="pl-4 -indent-3">• {l.slice(2)}</p>;
        return <p key={i}>{l}</p>;
      })}
    </div>
  );
}

function Marked({ text, adverse }: { text: string; adverse: string }) {
  return <>{evidenceSegments(text, adverse).map((x, i) => (x.hit ? <mark key={i} className={`evidence ${x.hit === "party" ? "party" : ""}`}>{x.text}</mark> : <span key={i}>{x.text}</span>))}</>;
}

function FactsCard({ m, edit }: { m: MatterRec; edit: boolean }) {
  const act = useAct();
  const [editing, setEditing] = useState(false);
  const initial = (): Facts => ({ matterType: m.matterType, keyDate: m.keyDate, adverse: m.adverse, description: m.description, hearingDate: m.hearingDate, safety: m.safety });
  const [f, setF] = useState<Facts>(initial);
  const mt = MATTER_TYPES.find((t) => t.id === f.matterType)!;
  const set = (k: Exclude<keyof Facts, "safety">) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <section className="border-t-2 border-foreground pt-3">
      <h2>The inquiry</h2>
      {editing && edit && !isFrozen(m) ? (
        <form noValidate className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (act((x) => editFacts(x, m.id, f), "Checks re-run on the new facts", true)) setEditing(false); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Matter type"><select className={inputCls} value={f.matterType} onChange={set("matterType")}>{MATTER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
            <Field label={mt.keyLabel}><input type="date" max={SAMPLE_TODAY} className={inputCls} value={f.keyDate} onChange={set("keyDate")} /></Field>
            <Field label="Opposing party"><input className={inputCls} maxLength={200} value={f.adverse} onChange={set("adverse")} /></Field>
            <Field label="Hearing date (if any)"><input type="date" className={inputCls} value={f.hearingDate} onChange={set("hearingDate")} /></Field>
          </div>
          <Field label="What happened"><textarea className={`${inputCls} min-h-32`} maxLength={2000} value={f.description} onChange={set("description")} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={f.safety} onChange={(e) => setF({ ...f, safety: e.target.checked })} />Personal-safety concern raised</label>
          <div className="flex flex-wrap gap-2"><Button type="submit">Save and re-run checks</Button><Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button></div>
        </form>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            {[["Opposing party", m.adverse || "not given"], [MATTER_TYPES.find((t) => t.id === m.matterType)!.keyLabel, m.keyDate ? niceDate(m.keyDate) : "not given"], ["Hearing date", m.hearingDate ? niceDate(m.hearingDate) : "none given"], ["Safety concern", m.safety ? "raised" : "not raised"]].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>)}
          </dl>
          <p className="mt-3 whitespace-pre-wrap break-words border-l-2 border-primary pl-3 text-sm"><Marked text={m.description} adverse={m.adverse} /></p>
          <p className="mt-2 text-xs text-muted-foreground">In the prospect&apos;s words. Dates and opposing-party names are highlighted so you can check them at the source.</p>
          <Button size="sm" variant="outline" className="no-print mt-2" disabled={!edit || isFrozen(m)} onClick={() => { setF(initial()); setEditing(true); }}><Icon name="edit" size={14} />Edit facts and re-run</Button>
          {isFrozen(m) && <p className="mt-1 text-xs text-muted-foreground">Reopen the decision to edit or re-run.</p>}
        </>
      )}
    </section>
  );
}

function ReplaceDialog({ open, onKeep, onReplace }: { open: boolean; onKeep: () => void; onReplace: () => void }) {
  return (
    <Dialog open={open} onClose={onKeep} title="Replace your edited memo?">
      <p className="text-sm">A new draft will take the place of the text you wrote. You can undo it right afterwards.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="ghost" onClick={onKeep}>Keep my memo</Button><Button onClick={onReplace}>Replace</Button></div>
    </Dialog>
  );
}

function MemoCard({ m, edit }: { m: MatterRec; edit: boolean }) {
  const { s } = useWorkspace();
  const act = useAct();
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (timer.current) clearInterval(timer.current); timer.current = null; setTyped(null); };
  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  /** Paced reveal of text that already exists. Labelled as such: nothing is being written by a model. */
  const reveal = (n: number) => {
    stop();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let at = 0; setTyped(0);
    timer.current = setInterval(() => { at += 40; if (at >= n) stop(); else setTyped(at); }, 24);
  };
  const replace = () => { setAsking(false); const next = regenerate(s, m.id); if (act((x) => regenerate(x, m.id), "Memo regenerated", true)) reveal(next.s.matters[m.id]?.memo.length ?? 0); };
  const frozen = isFrozen(m);
  const approved = m.decision?.outcome === "approved";
  const shown = approved ? m.decision!.memo ?? "" : m.memo;
  return (
    <section className="paper space-y-4 px-5 py-5 sm:px-9 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2>{approved ? "Memo" : "Draft memo"}</h2><span className={`stamp ${approved ? "text-ok" : "text-bad"}`}>{approved ? "Approved (demo)" : "Not approved"}</span></div>
      <p className="text-[13px] text-muted-foreground">{m.run.summarySource === "llm" ? "Fact summary written by your model; the rest is rules." : "Template and an excerpt of the inquiry, not an LLM."}{handWritten(m) ? " Edited by hand." : ""}</p>
      {m.stale && !frozen && (
        <div role="alert" className="space-y-2 rounded-sm border border-warn bg-warn-bg p-3 text-sm">
          <p>The checks changed after this memo was edited. Your text was kept and may be out of date. Approval is blocked until you choose.</p>
          <div className="flex flex-wrap gap-2"><Button size="sm" disabled={!edit} onClick={() => setAsking(true)}>Replace with new draft</Button><Button size="sm" variant="outline" disabled={!edit} onClick={() => act((x) => keepMemo(x, m.id), "Your text was kept")}>Keep my text, I have reviewed it</Button></div>
        </div>
      )}
      {typed !== null ? (
        <><p className="caret num min-h-72 whitespace-pre-wrap break-words text-xs">{m.memo.slice(0, typed)}</p><p className="text-xs text-muted-foreground">Revealing the finished template.</p><Button size="sm" variant="ghost" onClick={stop}>Show all</Button></>
      ) : editing && !frozen ? (
        <label className="no-print block text-sm">Memo text (editable)<textarea className={`${inputCls} num mt-1 min-h-[34rem] !text-xs leading-relaxed`} maxLength={MAX_MEMO} readOnly={!edit} value={m.memo} onChange={(e) => { act((x) => saveMemo(x, m.id, e.target.value)); }} /></label>
      ) : (
        <div className={editing ? "" : "no-print"}><Typeset text={shown} /></div>
      )}
      {frozen ? <div className="print-only"><Typeset text={shown} /></div> : <p className="print-only num whitespace-pre-wrap text-xs">DRAFT, NOT APPROVED:{"\n"}{m.memo}</p>}
      <div className="no-print flex flex-wrap gap-2 border-t border-border pt-4">
        {!frozen && <Button disabled={!edit} variant="outline" onClick={() => setEditing(!editing)}><Icon name="edit" size={16} />{editing ? "Done editing" : "Edit memo"}</Button>}
        <Button variant="outline" onClick={() => download(`legalintake-${m.id}-memo.txt`, "text/plain", memoText(m))}><Icon name="download" size={16} />Memo .txt</Button>
        <Button variant="ghost" disabled={!edit || frozen} onClick={() => (handWritten(m) ? setAsking(true) : replace())}><Icon name="refresh" size={16} />Regenerate</Button>
      </div>
      <ReplaceDialog open={asking} onKeep={() => setAsking(false)} onReplace={replace} />
    </section>
  );
}

function Gate({ m }: { m: MatterRec }) {
  const { s } = useWorkspace();
  const act = useAct();
  const edit = allowed(s, "edit"), can = allowed(s, "decide");
  const [ack, setAck] = useState(false);
  const [verified, setVerified] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const level = m.run.conflicts.level;
  const card = useRef<HTMLDivElement>(null);
  const toCard = () => card.current?.scrollIntoView({ block: "center" });
  const hasDate = m.run.triage.limitation !== null || m.hearingDate !== "";
  // Ticks belong to the facts and results they were made against: any change asks for them again.
  const basis = JSON.stringify([m.run.conflicts, m.run.triage, m.hearingDate, !!m.decision, m.archived]);
  const [seen, setSeen] = useState(basis);
  if (seen !== basis) { setSeen(basis); setAck(false); setVerified(false); setErr(null); }
  const blocked = m.archived ? "Archived: restore to decide" : !can ? "An attorney decides" : level === "Hard" ? "Hard conflict: cannot approve" : "";
  const go = (o: Outcome) => {
    const r = decide(s, m.id, o, { ackConflict: ack, verifiedDates: verified });
    setErr(r.error ?? null);
    if (r.error) toCard(); else act((x) => decide(x, m.id, o, { ackConflict: ack, verifiedDates: verified }), o === "approved" ? "Memo approved. Demo: saved in this browser only." : OUTCOME_LABEL[o], true);
  };
  return (
    <div ref={card}><Card className="space-y-3 border-2 border-primary">
      <h2>Attorney approval</h2>
      {m.decision ? (
        <>
          <div><StatusBadge m={m} /></div>
          <p className="text-sm">{OUTCOME_LABEL[m.decision.outcome]} by {m.decision.by}, <span className="whitespace-nowrap">{niceStamp(m.decision.at)}</span>. {m.decision.outcome === "approved" ? "Demo: nothing is filed or sent." : "Nothing was sent."}</p>
          {m.decision.note && <p className="break-words rounded-sm bg-muted p-3 text-sm">Note: {m.decision.note}</p>}
          <Button variant="outline" className="no-print" disabled={!can} onClick={() => act((x) => reopen(x, m.id), "Decision reopened", true)}>Reopen decision</Button>
        </>
      ) : (
        <>
          <Field label="Assignee"><select className={inputCls} disabled={!edit} value={m.assignee} onChange={(e) => act((x) => assign(x, [m.id], e.target.value), `Assigned to ${e.target.value}`, true)}>{Array.from(new Set([...assignees(s.members), m.assignee])).map((o) => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Note" hint={level === "Review" ? "Required: how was the conflict cleared?" : m.run.triage.tier === "Incomplete" ? "Required to approve: why approve with facts missing?" : "Optional. Saved with the decision."}><textarea className={`${inputCls} min-h-20`} maxLength={300} readOnly={!edit} value={m.note} onChange={(e) => { setErr(null); act((x) => saveNote(x, m.id, e.target.value)); }} /></Field>
          {level === "Hard" && <p className="rounded-sm border border-bad bg-bad-bg p-3 text-sm text-bad">Hard conflict: this matter cannot be approved. Decline it or ask for more information, and escalate to {s.settings.partner}.</p>}
          {level === "Review" && <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={ack} disabled={!can} onChange={(e) => setAck(e.target.checked)} />I reviewed the conflict matches above</label>}
          {hasDate && level !== "Hard" && <label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-4 w-4" checked={verified} disabled={!can} onChange={(e) => setVerified(e.target.checked)} />I verified the dates myself. The sample periods are not law.</label>}
          <p className="text-xs text-muted-foreground">{can ? `Decisions are recorded as ${me(s)!.name}.` : "Only an attorney or partner can decide."}</p>
          {m.archived && <p className="rounded-sm bg-muted p-3 text-sm">Archived: no decision can be made. Restore it first, which re-runs the checks.</p>}
          {err && <p role="alert" className="text-sm text-bad">{err}</p>}
          <div className="no-print flex flex-wrap gap-2 lg:hidden">
            <Button disabled={!can || m.archived || level === "Hard" || !!m.stale} onClick={() => go("approved")}><CheckIcon />Approve memo</Button>
            <Button variant="outline" disabled={!can || m.archived} onClick={() => go("info")}>Ask for more information</Button>
            <Button variant="danger" disabled={!can || m.archived} onClick={() => go("declined")}>Decline</Button>
          </div>
        </>
      )}
    </Card>
      <div role="region" aria-label="Decision bar" className="no-print fixed inset-x-0 bottom-0 z-30 border-t-2 border-foreground bg-card px-3 pb-3 pt-1.5 shadow-[0_-12px_30px_-20px_rgb(14_20_48/.55)] lg:py-2.5">
        <div className="mx-auto max-w-[90rem] lg:flex lg:flex-wrap lg:items-center lg:justify-end lg:gap-x-5 lg:gap-y-2 lg:px-3">
          {m.decision ? (
            <div className="flex items-center justify-between gap-3 pt-1.5 lg:w-full lg:pt-0">
              <p className="text-sm font-semibold">{OUTCOME_LABEL[m.decision.outcome]}<span className="hidden font-normal text-muted-foreground lg:inline"> · {m.id} {m.name}</span></p>
              <Button variant="outline" onClick={toCard}>View decision</Button>
            </div>
          ) : (
            <>
              <p className="hidden min-w-0 text-sm lg:mr-auto lg:block"><span className="font-semibold">{m.id} {m.name}</span>{blocked && <span className="text-muted-foreground"> · {blocked}</span>}</p>
              {blocked ? (
                <div className="flex items-center justify-between gap-3 pt-1.5 lg:hidden"><p className="text-sm font-semibold">{blocked}</p><Button variant="outline" onClick={toCard}>Open approval</Button></div>
              ) : (
                <div className="flex flex-wrap gap-x-4 text-sm">
                  {level === "Review" && <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={ack} onChange={(e) => { setErr(null); setAck(e.target.checked); }} />Conflict reviewed</label>}
                  {hasDate && <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={verified} onChange={(e) => { setErr(null); setVerified(e.target.checked); }} />Dates checked</label>}
                </div>
              )}
              <div className={`${blocked ? "hidden lg:flex" : "flex"} gap-2`}>
                <Button className="flex-1 lg:flex-none" disabled={!can || m.archived || level === "Hard" || !!m.stale} onClick={() => go("approved")}><CheckIcon /><span>Approve<span className="hidden lg:inline">{" "}memo</span></span></Button>
                <Button variant="outline" className="lg:hidden" onClick={toCard}>Note, more options</Button>
                <span className="hidden lg:contents">
                  <Button variant="outline" disabled={!can || m.archived} onClick={() => go("info")}>Ask for more information</Button>
                  <Button variant="danger" disabled={!can || m.archived} onClick={() => go("declined")}>Decline</Button>
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LiveRun({ m, edit }: { m: MatterRec; edit: boolean }) {
  const { s, update } = useWorkspace();
  const act = useAct();
  const ai = useAISettings();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  // The answer arrives later, so it is checked against the matter as it is then, not as it was when the run started.
  const latest = useRef({ act, s, m });
  useEffect(() => { latest.current = { act, s, m }; }, [act, s, m]);
  const [ask, setAsk] = useState<{ run: Run | null; memo: string; sent: string } | null>(null);
  // Leaving own-key mode (or the page) stops the run, and a waiting result is dropped.
  useEffect(() => () => ctl.current?.abort(), [ai.mode]);
  if (ai.mode !== "byok" && ask) setAsk(null);
  if (ai.mode !== "byok") return null;
  const facts = (x: MatterRec) => JSON.stringify([x.matterType, x.keyDate, x.adverse, x.description, x.hearingDate, x.safety, x.run.conflicts, x.run.triage]);
  const CHANGED = "The matter changed while the model was working. Nothing changed. Run it again.";
  const apply = (run: Run, agreed?: string) => latest.current.act((x) => applyRun(x, m.id, run, agreed), "Memo with your model's summary is ready for review", true);
  /** `agreed` is the hand-written memo the user already said may be replaced. */
  const go = async (agreed?: string) => {
    if (!ai.config) { setErr("Enter your API key first."); return; }
    setErr(null); setBusy(true);
    const c = new AbortController(); ctl.current = c;
    const sent = facts(m);
    update((x) => addAudit(x, m.id, "inquiry sent to provider", ai.config!.provider));
    try {
      const run = await liveRun(s, m.id, liveDeps(ai.config, c.signal));
      if (c.signal.aborted) return;
      const now = latest.current;
      if (facts(now.m) !== sent) setErr(CHANGED);
      else if (!isFrozen(now.m) && handWritten(now.m) && now.m.memo !== agreed) setAsk({ run, memo: now.m.memo, sent });
      else apply(run, agreed);
    } catch (e) { if (!c.signal.aborted) setErr(e instanceof Error ? e.message : "The live run failed."); }
    finally { setBusy(false); }
  };
  /** Asks before sending when there is already hand-written text to lose. */
  const start = () => (ai.config && handWritten(m) ? setAsk({ run: null, memo: m.memo, sent: facts(m) }) : void go());
  const replace = () => { const p = ask!; setAsk(null); if (!p.run) void go(p.memo); else if (facts(latest.current.m) !== p.sent) setErr(CHANGED); else apply(p.run, p.memo); };
  return (
    <div className="space-y-2">
      <p className="text-sm">This sends the matter type and the inquiry text to the provider you picked. Do not send real client information. Conflicts, dates and urgency stay rules. The summary arrives in one piece; it is not streamed.</p>
      {err && <ErrorBox onRetry={start}>{err}</ErrorBox>}
      {busy ? <div className="flex items-center gap-2"><p role="status" className="text-sm">Waiting for your model</p><Button variant="outline" onClick={() => { ctl.current?.abort(); setBusy(false); }}>Cancel</Button></div>
        : <Button disabled={!edit || isFrozen(m)} onClick={start}>Run with my model</Button>}
      {/* Outside the collapsible panel: a modal inside a closed panel is invisible and still blocks the page. */}
      {createPortal(<ReplaceDialog open={!!ask} onKeep={() => setAsk(null)} onReplace={replace} />, document.body)}
    </div>
  );
}
