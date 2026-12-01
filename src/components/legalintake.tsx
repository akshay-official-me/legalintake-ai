"use client";
import { useEffect, useRef, useState } from "react";
import { CLIENTS, FIRM, INTAKES, MATTER_TYPES, SAMPLE_TODAY, type Intake, type MatterTypeId } from "@/lib/data";
import { heuristicDeps, runIntake, type Run } from "@/lib/agent";
import { liveDeps } from "@/lib/live";
import { triage, type Tier } from "@/lib/triage";
import { toCsv, toJson } from "@/lib/export";
import { addAudit, validateApproval, validateAttorney, validateIntake, type Decision, type IntakeForm, type Outcome, type Row } from "@/lib/store";
import { useStore } from "@/lib/use-store";
import { useAISettings } from "@/lib/ai-settings";
import { cn } from "@/lib/cn";
import { AIModePanel } from "./kit/ai-mode-panel";
import { Badge, Button, Card } from "./kit/ui";
import { CheckIcon, ClockIcon, DownloadIcon, FolderIcon, ScaleIcon } from "./kit/icons";

const TABS = [["queue", "Intake queue"], ["file", "Matter file"], ["audit", "Audit log"], ["about", "About and limits"]] as const;
type Tab = (typeof TABS)[number][0];
const field = "min-h-11 w-full rounded-sm border border-border bg-background px-3 text-sm";
const RANK: Record<Tier, number> = { Critical: 3, Urgent: 2, Standard: 1, Incomplete: 0 };
const tierColor = (t: string) => (t === "Critical" ? "text-bad" : t === "Urgent" ? "text-warm" : t === "Standard" ? "text-primary" : "text-muted-foreground");
const tierVar = (t: string) => (t === "Critical" ? "var(--bad)" : t === "Urgent" ? "var(--warm)" : t === "Standard" ? "var(--primary)" : "var(--muted-foreground)");
const levelColor = (l: string) => (l === "Hard" ? "text-bad" : l === "Review" ? "text-warm" : "text-ok");
const download = (name: string, type: string, body: string) => {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
};

// Ranked from the same rules the app runs on every intake, so the hero never shows a number that no matter has.
const RANKED = INTAKES.map((i) => ({ i, t: triage(i) })).sort((a, b) => RANK[b.t.tier] - RANK[a.t.tier] || (a.t.daysLeft ?? 9e9) - (b.t.daysLeft ?? 9e9));
const TOP_ID = RANKED[0].i.id;
const BLANK: IntakeForm = { name: "", email: "", matterType: "injury", keyDate: "", adverse: "", description: "", hearingDate: "" };
type GateIn = { attorney: string; note: string; ack: boolean; verified: boolean };
const BLANK_GATE: GateIn = { attorney: "", note: "", ack: false, verified: false };

export function LegalIntake() {
  const ai = useAISettings();
  const [state, update] = useStore();
  const [tab, setTab] = useState<Tab>("queue");
  const [custom, setCustom] = useState<Intake[]>([]);
  const [selId, setSelId] = useState<string | null>(TOP_ID);
  const detailRef = useRef<HTMLDivElement | null>(null);
  const booted = useRef(false);
  const [runs, setRuns] = useState<Record<string, Run>>({});
  const [memos, setMemos] = useState<Record<string, string>>({});
  const [gates, setGates] = useState<Record<string, GateIn>>({});
  const [gateErr, setGateErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<IntakeForm>(BLANK);
  const [safety, setSafety] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const intakes = [...INTAKES, ...custom];
  const sel = intakes.find((i) => i.id === selId) ?? null;
  const run = sel ? runs[sel.id] : undefined;
  const dec: Decision | undefined = sel ? state.decisions[sel.id] : undefined;
  const live = ai.mode === "byok";
  const g = sel ? gates[sel.id] ?? BLANK_GATE : BLANK_GATE;

  const execute = async (i: Intake) => {
    setError(null);
    if (live && !ai.config) { setError("Enter your API key in the AI mode panel first, or switch to Demo mode."); return; }
    setBusy(true);
    const ctl = new AbortController(); abort.current = ctl;
    try {
      const r = await runIntake(i, live && ai.config ? liveDeps(ai.config, ctl.signal) : heuristicDeps, live ? "live" : "demo");
      setRuns((p) => ({ ...p, [i.id]: r })); setMemos((p) => ({ ...p, [i.id]: r.memo }));
      update((s) => addAudit(s, i.id, "agent run", `${r.mode} · ${r.triage.tier} · conflict ${r.conflicts.level} · summary ${r.summarySource}`));
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : "The live run failed.");
    } finally { setBusy(false); abort.current = null; }
  };
  const select = (i: Intake) => {
    setSelId(i.id); setError(null); if (!live && !runs[i.id]) void execute(i);
    // Below the two-column breakpoint the detail sits under the list: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }));
    }
  };
  // First paint of the demo: the most urgent matter is already open so the triage is visible without a click.
  useEffect(() => {
    if (booted.current) return; booted.current = true;
    const top = INTAKES.find((i) => i.id === TOP_ID); if (top) queueMicrotask(() => void execute(top));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const patchGate = (id: string, p: Partial<GateIn>) => setGates((x) => ({ ...x, [id]: { ...(x[id] ?? BLANK_GATE), ...p } }));
  const toRow = (i: Intake, r: Run): Row => ({ id: i.id, received: i.received, client: i.name, matterType: MATTER_TYPES.find((m) => m.id === i.matterType)?.label ?? i.matterType, adverse: i.adverse, conflict: r.conflicts.level, tier: r.triage.tier, limitation: r.triage.limitation ?? "", daysLeft: r.triage.daysLeft === null ? "" : String(r.triage.daysLeft) });
  const decide = (i: Intake, r: Run, outcome: Outcome) => {
    const memo = memos[i.id] ?? "";
    const err = outcome === "approved"
      ? validateApproval({ memo, attorney: g.attorney, note: g.note, conflict: r.conflicts.level, hasDeadline: r.triage.limitation !== null || i.hearingDate !== "", ackConflict: g.ack, verifiedDates: g.verified })
      : validateAttorney(g.attorney);
    setGateErr((p) => ({ ...p, [i.id]: err ?? "" })); if (err) return;
    const at = new Date().toISOString();
    const d: Decision = { outcome, attorney: g.attorney.trim(), note: g.note.trim().slice(0, 300), memo: outcome === "approved" ? memo : undefined, row: toRow(i, r), at };
    const label = outcome === "approved" ? "memo approved and saved" : outcome === "declined" ? "matter declined" : "more information requested";
    update((s) => addAudit({ ...s, decisions: { ...s.decisions, [i.id]: d } }, i.id, label, `attorney ${d.attorney}${outcome === "approved" ? " (demo: saved in this browser only, nothing is sent)" : ""}`, at));
  };
  const reopen = (i: Intake) => update((s) => { const n = { ...s.decisions }; delete n[i.id]; return addAudit({ ...s, decisions: n }, i.id, "decision reopened", "attorney review"); });

  const addIntake = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateIntake(form, SAMPLE_TODAY);
    if (err) { setFormErr(err); return; }
    setFormErr(null);
    const i: Intake = { id: `C-${custom.length + 1}`, received: `${SAMPLE_TODAY} (you)`, name: form.name.trim(), email: form.email.trim().toLowerCase(), matterType: form.matterType as MatterTypeId, keyDate: form.keyDate, adverse: form.adverse.trim(), description: form.description.trim(), hearingDate: form.hearingDate, safety, sample: false };
    setCustom([...custom, i]); setForm(BLANK); setSafety(false); select(i);
  };

  const saved = Object.values(state.decisions);
  const keyLabel = MATTER_TYPES.find((m) => m.id === form.matterType)?.keyLabel ?? "Key date";

  return (
    <div className="space-y-6">
      <p role="note" className="flex items-start gap-2 border-l-4 border-primary bg-card px-3 py-2 text-sm">
        <ScaleIcon className="mt-0.5 shrink-0" /><span><b>Not legal advice.</b> {FIRM} and every client, party and matter here are fictional. Dates are checked against a fixed sample date ({SAMPLE_TODAY}) and illustrative periods.</span>
      </p>

      <section className="hero grid items-center gap-8 rounded-sm p-6 sm:p-8 lg:grid-cols-[1.05fr_1fr]" aria-labelledby="hero-h">
        <div>
          <p className="num text-xs uppercase tracking-widest text-primary">Sample intake desk · {FIRM}</p>
          <h1 id="hero-h" className="mt-3 text-4xl leading-[1.05] sm:text-5xl">Every enquiry triaged <span className="text-primary">before the clock is.</span></h1>
          <p className="mt-4 max-w-md text-sm text-muted-foreground">A conflict check against the firm&apos;s list, a deadline estimate with its reasons, and a draft memo. An attorney decides. Nothing is saved or sent until one approves.</p>
        </div>
        <div className="hero-panel p-4">
          <p className="num text-[11px] uppercase tracking-widest text-muted-foreground">Ranked by urgency · days to the sample deadline</p>
          <ol className="mt-3 space-y-2.5" aria-label="Sample matters by urgency">
            {RANKED.map(({ i, t }) => (
              <li key={i.id} className="grid grid-cols-[2.6rem_1fr_3rem] items-center gap-x-3">
                <span className="num text-xs text-muted-foreground">{i.id}</span>
                <div className="min-w-0"><p className="truncate text-sm">{i.name}<span className="text-muted-foreground"> · {MATTER_TYPES.find((m) => m.id === i.matterType)?.label}</span></p>
                  <div className="mt-1 h-1.5 bg-muted" role="img" aria-label={t.daysLeft === null ? "no date to measure" : `${t.daysLeft} days left, ${t.tier}`}><div className="meter h-full" style={{ width: `${t.daysLeft === null ? 0 : Math.max(3, Math.min(100, (t.daysLeft / 180) * 100))}%`, background: tierVar(t.tier) }} /></div></div>
                <span className="num text-right text-sm">{t.daysLeft === null ? "n/a" : t.daysLeft > 999 ? "999+" : t.daysLeft}</span>
              </li>
            ))}
          </ol>
          <p className="num mt-3 text-[11px] text-muted-foreground">Bars cap at 180 days. Same rules as the triage below.</p>
        </div>
      </section>

      {!state.onboarded && (
        <details className="rounded-sm border border-primary/40 bg-card p-4" aria-label="Quick start">
          <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold">Try it in 30 seconds</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>The most urgent enquiry is already open. Read the triage reasons and the conflict result.</li>
            <li>Open another enquiry: S-02 has a hard conflict, S-03 a near-match to a former client.</li>
            <li>Sign as the attorney, tick what you verified, and approve, decline or ask for more information.</li>
          </ol>
          <Button className="mt-3" variant="outline" onClick={() => update((s) => ({ ...s, onboarded: true }))}>Got it</Button>
        </details>
      )}

      <details className="rounded-sm border border-border bg-card px-4">
        <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold">AI mode: {live ? "your own key (live fact summary)" : "demo (rules and template, not an LLM)"}</summary>
        <div className="pb-4"><AIModePanel /></div>
      </details>

      <div role="tablist" aria-label="Sections" className="grid grid-cols-4 border-b border-border">
        {TABS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={cn("-mb-px min-h-11 border-b-2 px-1 py-2 text-center text-xs leading-tight sm:text-sm", tab === id ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:bg-muted")}>{label}</button>
        ))}
      </div>

      {tab === "queue" && (
        <div className="grid gap-6 lg:grid-cols-[330px_1fr]">
          <div className="space-y-4">
            <Card className="p-3">
              <h2 className="px-2 pb-2">Enquiries · {intakes.length}</h2>
              <ul className="space-y-1">
                {intakes.map((i) => {
                  const t = triage(i), d = state.decisions[i.id];
                  return (
                    <li key={i.id}>
                      <button onClick={() => select(i)} aria-current={selId === i.id} className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-muted", selId === i.id && "bg-muted shadow-[inset_3px_0_0_var(--primary)]")}>
                        <span className="min-w-0"><span className="num block text-xs text-muted-foreground">{i.id} · {MATTER_TYPES.find((m) => m.id === i.matterType)?.label}</span><span className="block truncate">{i.name}</span><span className="block truncate text-xs text-muted-foreground">{i.adverse || "opposing party not given"}</span></span>
                        <span className="flex shrink-0 flex-col items-end gap-1"><Badge className={tierColor(t.tier)}>{t.tier}</Badge>{d && <Badge className={d.outcome === "approved" ? "text-ok" : "text-muted-foreground"}>{d.outcome === "approved" ? "saved" : d.outcome === "declined" ? "declined" : "info asked"}</Badge>}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
            <Card className="p-0">
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer items-center justify-between px-5 py-2 font-display text-xl">New intake<span aria-hidden className="num text-sm text-muted-foreground group-open:rotate-45">+</span></summary>
                <form onSubmit={addIntake} className="space-y-3 px-5 pb-5" noValidate>
                  <label className="block text-sm">Prospect name<input className={cn(field, "mt-1")} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                  <label className="block text-sm">Email<input className={cn(field, "mt-1")} type="email" maxLength={200} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@mailbox.example" /></label>
                  <label className="block text-sm">Matter type<select className={cn(field, "mt-1")} value={form.matterType} onChange={(e) => setForm({ ...form, matterType: e.target.value })}>{MATTER_TYPES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
                  <label className="block text-sm">{keyLabel}<input className={cn(field, "mt-1")} type="date" max={SAMPLE_TODAY} value={form.keyDate} onChange={(e) => setForm({ ...form, keyDate: e.target.value })} /></label>
                  <label className="block text-sm">Opposing party (separate several with semicolons)<input className={cn(field, "mt-1")} maxLength={200} value={form.adverse} onChange={(e) => setForm({ ...form, adverse: e.target.value })} placeholder="try: Penhallow Logistics" /></label>
                  <label className="block text-sm">Hearing date, if one is listed<input className={cn(field, "mt-1")} type="date" value={form.hearingDate} onChange={(e) => setForm({ ...form, hearingDate: e.target.value })} /></label>
                  <label className="block text-sm">What happened<textarea className={cn(field, "mt-1 min-h-28 py-2")} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                  <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5" checked={safety} onChange={(e) => setSafety(e.target.checked)} />The prospect has raised a personal-safety concern</label>
                  {formErr && <p role="alert" className="text-sm text-bad">{formErr}</p>}
                  <Button type="submit" className="w-full">Run intake check</Button>
                  <p className="text-xs text-muted-foreground">Use fictional details. Text stays in this tab unless you use live mode, where the description is sent to your chosen provider.</p>
                </form>
              </details>
            </Card>
          </div>

          <div ref={detailRef} className="scroll-mt-4 space-y-4" aria-live="polite">
            {!sel && <Card><p className="text-sm text-muted-foreground">Pick an enquiry to see the triage, the conflict check and the memo waiting for an attorney.</p></Card>}
            {sel && busy && <Card><p role="status" className="text-sm">Writing the fact summary with your model…</p><Button className="mt-2" variant="outline" onClick={() => abort.current?.abort()}>Cancel</Button></Card>}
            {sel && error && <Card className="border-bad/50"><p role="alert" className="text-sm text-bad">{error}</p><Button className="mt-2" variant="outline" onClick={() => void execute(sel)}>Retry</Button></Card>}
            {sel && live && (!run || run.mode !== "live") && !busy && !error && <Card><p className="text-sm">Live mode: this sends the enquiry text to your chosen provider to write the fact summary. Conflicts, dates and urgency stay rule-based.</p><Button className="mt-2" onClick={() => void execute(sel)}>Run with my model</Button></Card>}
            {sel && run && (
              <>
                <Card className="rise">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2>{sel.name}</h2><span className="num text-xs text-muted-foreground">{sel.id} · {sel.received}</span></div>
                  <p className="num mt-1 text-xs text-muted-foreground">{sel.email} · {MATTER_TYPES.find((m) => m.id === sel.matterType)?.label}{sel.adverse ? ` · v ${sel.adverse}` : ""}</p>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{sel.description}</p>
                  {run.missing.length > 0 && <p className="mt-3 rounded-sm bg-muted p-3 text-sm"><b>Still needed from the prospect:</b> {run.missing.join("; ")}.</p>}
                </Card>

                <Card className="rise">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2"><ClockIcon />Urgency <Badge className={tierColor(run.triage.tier)}>{run.triage.tier}</Badge></h2>
                    <p className="num text-sm">{run.triage.limitation ? <>sample limitation date <b>{run.triage.limitation}</b> · <b>{run.triage.daysLeft}</b> days</> : "no limitation date"}</p>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-sm">{run.triage.reasons.map((r) => <li key={r} className="border-l-2 pl-3" style={{ borderColor: tierVar(run.triage.tier) }}>{r}</li>)}</ul>
                  <p className="mt-3 text-xs text-muted-foreground">{run.triage.basis} An attorney must verify every date independently.</p>
                </Card>

                <Card className="rise">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2"><ScaleIcon />Conflict check <Badge className={levelColor(run.conflicts.level)}>{run.conflicts.level}</Badge></h2><span className="num text-xs text-muted-foreground">{CLIENTS.length} names on the sample list</span></div>
                  {run.conflicts.hits.length === 0 ? <p className="mt-3 text-sm">No match for {run.conflicts.checked.join("; ") || "any name"} on the sample list. A real check searches the firm&apos;s full records.</p> : (
                    <ul className="mt-3 space-y-2 text-sm">{run.conflicts.hits.map((h, k) => (
                      <li key={k} className="rounded-sm bg-muted p-3"><div className="flex flex-wrap items-center gap-2"><Badge className={h.level === "Hard" ? "text-bad" : h.level === "Review" ? "text-warm" : "text-muted-foreground"}>{h.level}</Badge><span className="font-medium">{h.party}</span><span className="text-muted-foreground">matches {h.entry.name} ({h.how === "exact" ? "exact" : "similar spelling: confirm identity"})</span></div><p className="mt-1 text-muted-foreground">{h.reason}</p></li>
                    ))}</ul>
                  )}
                </Card>

                <Card>
                  <h2>Agent steps</h2>
                  <ol aria-label="Agent steps" className="mt-3 space-y-2">
                    {run.steps.map((s) => (
                      <li key={s.n} className="rounded-sm bg-muted p-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2"><span className="num text-xs text-muted-foreground">{s.n}</span><span className="num font-medium">{s.tool}</span><Badge className="text-muted-foreground">{s.source === "sample-data" ? "sample list, no lookup" : s.source === "llm" ? "your LLM" : s.source === "heuristic" ? "excerpt, not an LLM" : "rules"}</Badge></div>
                        <p className="mt-1 text-xs text-muted-foreground">in: {s.input}</p><p className="mt-0.5">{s.output}</p>
                      </li>
                    ))}
                  </ol>
                </Card>

                <section className="sheet space-y-3 rounded-sm p-5 pl-8" aria-labelledby="memo-h">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="memo-h">Memo: needs attorney approval</h2><span className="stamp text-primary">Draft</span></div>
                  {dec ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-3"><Badge className={dec.outcome === "approved" ? "text-ok" : "text-muted-foreground"}>{dec.outcome}</Badge><p className="text-sm text-muted-foreground">{dec.outcome === "approved" ? `Saved to the matter file by ${dec.attorney}. This demo has no server: nothing was emailed or stored outside this browser.` : dec.outcome === "declined" ? `Declined by ${dec.attorney}. Nothing saved.` : `More information requested by ${dec.attorney}. Nothing saved.`}</p><Button variant="outline" onClick={() => reopen(sel)}>Reopen</Button></div>
                    </div>
                  ) : (
                    <>
                      <label className="block text-sm">Memo (editable)<textarea className={cn(field, "num mt-1 min-h-96 py-2 text-xs leading-relaxed")} maxLength={6000} value={memos[sel.id] ?? ""} onChange={(e) => setMemos((p) => ({ ...p, [sel.id]: e.target.value }))} /></label>
                      <label className="block text-sm">Approving attorney<input className={cn(field, "mt-1")} maxLength={60} value={g.attorney} onChange={(e) => patchGate(sel.id, { attorney: e.target.value })} placeholder="e.g. Marguerite Hale" autoComplete="off" /></label>
                      {run.conflicts.level === "Review" && <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={g.ack} onChange={(e) => patchGate(sel.id, { ack: e.target.checked })} />I reviewed the conflict matches above</label>}
                      {(run.triage.limitation !== null || sel.hearingDate !== "") && <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" checked={g.verified} onChange={(e) => patchGate(sel.id, { verified: e.target.checked })} />I verified the dates myself. The sample periods are not law.</label>}
                      <label className="block text-sm">Note{run.conflicts.level === "Review" ? " (required: how was the conflict cleared?)" : " (optional)"}<textarea className={cn(field, "mt-1 min-h-20 py-2")} maxLength={300} value={g.note} onChange={(e) => patchGate(sel.id, { note: e.target.value })} /></label>
                      {gateErr[sel.id] && <p role="alert" className="text-sm text-bad">{gateErr[sel.id]}</p>}
                      <div className="flex flex-wrap gap-2">
                        <Button onClick={() => decide(sel, run, "approved")}><CheckIcon />Approve and save memo</Button>
                        <Button variant="outline" onClick={() => decide(sel, run, "info")}>Request more information</Button>
                        <Button variant="outline" onClick={() => decide(sel, run, "declined")}>Decline matter</Button>
                      </div>
                    </>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "file" && (
        <Card>
          <h2 className="flex items-center gap-2"><FolderIcon />Matter file</h2>
          <p className="mt-1 text-sm text-muted-foreground">Decisions an attorney recorded in this browser. This is an export file, not a connection to any practice-management system.</p>
          {saved.length === 0 ? <p className="mt-4 rounded-sm bg-muted p-4 text-sm">Nothing decided yet. Approve, decline or request information on the Intake queue and it appears here.</p> : (
            <>
              <div tabIndex={0} role="region" aria-label="Matter file table" className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Ref</th><th className="pr-3">Prospect</th><th className="pr-3">Conflict</th><th className="pr-3">Urgency</th><th className="pr-3">Outcome</th><th>Attorney</th></tr></thead>
                  <tbody>{saved.map((d) => <tr key={d.row.id} className="border-t border-border align-top"><td className="num py-2 pr-3 text-xs">{d.row.id}</td><td className="pr-3">{d.row.client}</td><td className="pr-3">{d.row.conflict}</td><td className="pr-3">{d.row.tier}</td><td className="pr-3">{d.outcome}</td><td>{d.attorney}</td></tr>)}</tbody></table>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={() => { download("legalintake-matters.csv", "text/csv", toCsv(saved)); update((s) => addAudit(s, "export", "exported CSV", `${saved.length} matter(s)`)); }}><DownloadIcon />Download CSV ({saved.length})</Button>
                <Button variant="outline" onClick={() => { download("legalintake-matters.json", "application/json", toJson(saved)); update((s) => addAudit(s, "export", "exported JSON", `${saved.length} matter(s)`)); }}><DownloadIcon />Download JSON</Button>
                {saved.filter((d) => d.memo).map((d) => <Button key={d.row.id} variant="outline" onClick={() => { download(`memo-${d.row.id}.txt`, "text/plain", d.memo ?? ""); update((s) => addAudit(s, d.row.id, "exported memo", "text file")); }}><DownloadIcon />Memo {d.row.id}</Button>)}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">CSV cells that start with = + - or @ are prefixed so a spreadsheet cannot run them as formulas.</p>
            </>
          )}
        </Card>
      )}

      {tab === "audit" && (
        <Card>
          <h2>Audit log</h2>
          <p className="mt-1 text-sm text-muted-foreground">Stored in this browser only (localStorage). Last 500 events.</p>
          {state.audit.length === 0 ? <p className="mt-4 rounded-sm bg-muted p-4 text-sm">No events yet. Open an enquiry to start.</p> : (
            <div tabIndex={0} role="region" aria-label="Audit log table" className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-3">Time (UTC)</th><th className="pr-3">Ref</th><th className="pr-3">Event</th><th>Detail</th></tr></thead>
                <tbody>{[...state.audit].reverse().map((a) => <tr key={a.id} className="border-t border-border align-top"><td className="num whitespace-nowrap py-2 pr-3 text-xs">{a.at.slice(0, 19).replace("T", " ")}</td><td className="num pr-3 text-xs">{a.ref}</td><td className="pr-3">{a.event}</td><td className="min-w-48 text-muted-foreground">{a.detail}</td></tr>)}</tbody></table>
            </div>
          )}
          <Button className="mt-3" variant="outline" onClick={() => update(() => ({ v: 1, decisions: {}, audit: [], onboarded: true }))}>Reset demo data</Button>
        </Card>
      )}

      {tab === "about" && (
        <Card className="space-y-4 text-sm">
          <h2>About and limits</h2>
          <div><h3 className="text-lg">What this is</h3><p className="mt-1 text-muted-foreground">A portfolio demo of an intake desk for a fictional firm. It shows how conflict checking, deadline triage and memo drafting can sit in front of an attorney&apos;s decision. It is not legal advice, not a legal product and not connected to any real records.</p></div>
          <div><h3 className="text-lg">How each check works</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
              <li><b className="text-foreground">Conflicts:</b> names are normalised (case, punctuation, suffixes like Ltd) and compared to the sample list by exact match, near spelling (up to 2 edits) or shared words. Hard means the opposing party is a current client; Review means a former client.</li>
              <li><b className="text-foreground">Urgency:</b> an illustrative period per matter type is added to the key date. 14 days or fewer is Critical, 60 or fewer Urgent. A listed hearing within 14 days is Critical, within 45 Urgent. A safety flag is Critical.</li>
              <li><b className="text-foreground">Memo:</b> a fixed template. In demo mode the fact summary is an excerpt of what the prospect wrote. With your own key, only that summary is written by the model.</li>
              <li><b className="text-foreground">Approval gate:</b> a hard conflict cannot be saved. A review conflict needs a confirmation and a note. Any date needs a tick that the attorney verified it.</li>
            </ul></div>
          <div><h3 className="text-lg">Before anyone uses this for real</h3><p className="mt-1 text-muted-foreground">Real enquiries are confidential. Live mode sends the description to the provider you choose, so a real deployment needs a provider agreement, a server-side key, retention rules and the firm&apos;s own conflicts database. Limitation rules vary by place and case type and must come from a qualified attorney.</p></div>
        </Card>
      )}
    </div>
  );
}
