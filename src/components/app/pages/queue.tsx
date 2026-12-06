"use client";
import type { MatterRec } from "@/lib/db";
import Link from "next/link";
import { nextDates } from "@/lib/dates";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Dialog, Empty, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { DownloadIcon, Icon } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { addIntake, assign, setArchived, toggleStar } from "@/lib/actions";
import { MATTER_TYPES, SAMPLE_TODAY } from "@/lib/data";
import { addAudit, allowed, type IntakeForm } from "@/lib/db";
import { download, queueCsv } from "@/lib/exporter";
import { defaultFilters, filterMatters, slaOf, statusOf, typeLabel, type Filters } from "@/lib/queue";
import { ConflictBadge, RoleNote, TierBadge } from "../parts";
import { useAct, useWorkspace } from "../workspace";

export const assignees = (members: { name: string; role: string }[]) => ["Unassigned", ...members.filter((m) => m.role !== "viewer").map((m) => m.name)];
const SELECTS: [keyof Filters, string, string[]][] = [
  ["status", "Status", ["New", "Waiting on prospect", "Approved", "Declined", "Archived", "All"]],
  ["tier", "Urgency", ["All", "Critical", "Urgent", "Standard", "Incomplete"]],
  ["conflict", "Conflict", ["All", "Clear", "Review", "Hard"]],
];
const SORTS: [Filters["sort"], string][] = [["urgency", "Most urgent"], ["deadline", "Nearest limitation"], ["due", "Decision due first"], ["newest", "Newest"]];

export function QueuePage() {
  const { s, update, now } = useWorkspace();
  const act = useAct();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const [f, setF] = useState<Filters>(defaultFilters);
  const [picked, setPicked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const edit = allowed(s, "edit");
  const base = defaultFilters();
  const changed = ([...SELECTS.map(([k]) => k), "type", "assignee", "sort"] as (keyof Filters)[]).filter((k) => f[k] !== base[k]).length;
  const selectCls = "block text-[13px] text-muted-foreground";
  const chips = SELECTS.map(([k, label]) => [k, label] as const).concat([["type", "Matter type"], ["assignee", "Assignee"]]).filter(([k]) => f[k] !== base[k]);
  const rows = filterMatters(s, f);
  // Bulk actions only ever touch rows that are both ticked and visible under the current filters.
  const sel = picked.filter((id) => rows.some((r) => r.id === id));
  const open = adding || params.get("new") === "1";
  const close = () => { setAdding(false); if (params.get("new")) router.replace("/app/queue/"); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName ?? "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]")) return;
      if (e.key === "/") { e.preventDefault(); search.current?.focus(); return; }
      if (e.key !== "j" && e.key !== "k") return;
      const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("a[data-matter]") ?? []);
      if (!links.length) return;
      const at = links.indexOf(document.activeElement as HTMLAnchorElement);
      links[Math.max(0, Math.min(links.length - 1, at < 0 ? 0 : at + (e.key === "j" ? 1 : -1)))].focus();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const exportRows = () => {
    const out = sel.length ? rows.filter((r) => sel.includes(r.id)) : rows;
    download("legalintake-queue.csv", "text/csv", queueCsv(out));
    update((x) => addAudit(x, "export", "exported queue CSV", `${out.length} matter(s)`));
    toast(`Exported ${out.length} matter(s)`);
  };
  const allOn = rows.length > 0 && sel.length === rows.length;

  return (
    <>
      <PageHeader title="Intake queue" sub="Ranked by urgency. Filter, assign and archive; open a matter to check it and decide."
        actions={<><Button variant="outline" onClick={exportRows} disabled={!rows.length}><DownloadIcon />Export CSV</Button><Button onClick={() => setAdding(true)} disabled={!edit}><Icon name="plus" size={16} />Add enquiry</Button></>} />
      <RoleNote need="edit" />
      <Card className="p-3">
        <div className="relative flex flex-wrap items-end gap-2" onKeyDown={(e) => { if (e.key === "Escape") setMore(false); }}>
          <label className="block min-w-0 flex-1 basis-56 text-[13px] text-muted-foreground">Search<input ref={search} className={`${inputCls} mt-1`} type="search" placeholder="Name, party, words" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></label>
          <Button variant="outline" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="filter" size={16} />Filters and sort{changed ? ` (${changed} changed)` : ""}</Button>
          {more && (
            <div className="grid w-full grid-cols-1 gap-3 border-t border-border pt-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
              {SELECTS.map(([k, label, opts]) => <label key={k} className={selectCls}>{label}<select className={`${inputCls} mt-1 text-foreground`} value={f[k] as string} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{opts.map((o) => <option key={o}>{o}</option>)}</select></label>)}
              <label className={selectCls}>Matter type<select className={`${inputCls} mt-1 text-foreground`} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="All">All</option>{MATTER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
              <label className={selectCls}>Assignee<select className={`${inputCls} mt-1 text-foreground`} value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })}>{["All", ...assignees(s.members)].map((o) => <option key={o}>{o}</option>)}</select></label>
              <label className={selectCls}>Sort<select className={`${inputCls} mt-1 text-foreground`} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as Filters["sort"] })}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            </div>
          )}
        </div>
        {chips.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">{chips.map(([k, label]) => <button key={k} className="min-h-9 rounded-full border border-border px-3 hover:bg-muted" onClick={() => setF({ ...f, [k]: base[k] })}>{label}: {String(f[k])} <span aria-hidden>×</span><span className="sr-only">, remove filter</span></button>)}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={f.starred} onChange={(e) => setF({ ...f, starred: e.target.checked })} />Starred only</label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={allOn} disabled={!rows.length} onChange={() => setPicked(allOn ? [] : rows.map((r) => r.id))} />Select all shown</label>
          <p role="status" className="num ml-auto text-xs text-muted-foreground">{rows.length} shown{sel.length ? ` · ${sel.length} selected` : ""}</p>
        </div>
        {sel.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2 rounded-sm bg-muted p-2" role="group" aria-label="Bulk actions">
            <label className="flex items-center gap-2 text-sm">Assign to<select className={`${inputCls} w-auto`} value="" disabled={!edit} onChange={(e) => { if (e.target.value && act((x) => assign(x, sel, e.target.value), `Assigned to ${e.target.value}`, true)) setPicked([]); }}><option value="">Choose</option>{assignees(s.members).map((o) => <option key={o}>{o}</option>)}</select></label>
            <Button size="sm" variant="outline" disabled={!edit} onClick={() => { if (act((x) => setArchived(x, sel, f.status !== "Archived"), f.status === "Archived" ? "Restored" : "Archived", true)) setPicked([]); }}>{f.status === "Archived" ? "Restore" : "Archive"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setPicked([])}>Clear selection</Button>
          </div>
        )}
      </Card>
      <div className="mt-3">
        {rows.length === 0 ? <Empty title="No matters match" body="Change the filters, or add an enquiry to see it checked." action={<Button variant="outline" onClick={() => setF(defaultFilters())}>Reset filters</Button>} /> : (
          <ul ref={list} aria-label="Matters" className="divide-y divide-border overflow-hidden rounded-sm border border-border bg-card">
            {rows.map((m) => (
              <li key={m.id} className="flex items-stretch gap-1 px-1 sm:px-2">
                <label className="flex min-w-9 cursor-pointer items-center justify-center"><span className="sr-only">Select {m.name}</span><input type="checkbox" className="h-4 w-4" checked={sel.includes(m.id)} onChange={() => setPicked(sel.includes(m.id) ? sel.filter((i) => i !== m.id) : [...sel, m.id])} /></label>
                <button className={`flex min-w-9 items-center justify-center rounded-sm hover:bg-muted disabled:opacity-40 ${m.starred ? "text-warm" : "text-muted-foreground"}`} aria-pressed={m.starred} aria-label={`Star ${m.name}`} disabled={!edit} onClick={() => act((x) => toggleStar(x, m.id))}><Icon name="star" size={16} fill={m.starred ? "currentColor" : "none"} /></button>
                <Link data-matter href={`/app/matter/?id=${encodeURIComponent(m.id)}`} className="grid min-w-0 flex-1 items-center gap-x-5 gap-y-1.5 rounded-sm px-2 py-3 hover:bg-muted lg:grid-cols-[4rem_minmax(0,1.4fr)_9rem_minmax(0,1fr)_9rem]">
                  <span className="num text-xs text-muted-foreground">{m.id}</span>
                  <span className="min-w-0">
                    <span className="font-display block break-words text-[1.05rem] leading-snug">{m.name}</span>
                    <span className="block break-words text-[13px] text-muted-foreground">{typeLabel(m.matterType)} · v. {m.adverse || "party not given"} · {m.assignee}</span>
                  </span>
                  <span className="text-[13px]"><NextCell m={m} /></span>
                  <span className="flex flex-wrap items-center gap-1.5"><TierBadge tier={m.run.triage.tier} />{m.run.conflicts.level !== "Clear" && <ConflictBadge level={m.run.conflicts.level} />}</span>
                  <span className="text-[13px] text-muted-foreground lg:text-right">{statusOf(m) !== "New" && <>{statusOf(m)} · </>}{slaOf(m, now).label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <AddIntake open={open && edit} onClose={close} />
    </>
  );
}

const BLANK: IntakeForm & { safety: boolean } = { name: "", email: "", matterType: "contract", keyDate: "", adverse: "", description: "", hearingDate: "", safety: false };
function AddIntake({ open, onClose }: { open: boolean; onClose: () => void }) {
  return <Dialog open={open} onClose={onClose} title="Add an enquiry" wide><AddForm onClose={onClose} /></Dialog>;
}
function AddForm({ onClose }: { onClose: () => void }) {
  const { s, update } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(BLANK);
  const [err, setErr] = useState<string | null>(null);
  const set = (k: keyof IntakeForm) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const mt = MATTER_TYPES.find((t) => t.id === form.matterType)!;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = addIntake(s, form);
    if (r.error || !r.id) { setErr(r.error ?? "Could not add the enquiry."); return; }
    update((x) => addIntake(x, form).s);
    toast("Enquiry added and checked");
    onClose();
    router.push(`/app/matter/?id=${r.id}`);
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Prospect name"><input className={inputCls} maxLength={80} value={form.name} onChange={set("name")} /></Field>
        <Field label="Email"><input className={inputCls} type="email" maxLength={200} value={form.email} onChange={set("email")} placeholder="name@mailbox.example" /></Field>
        <Field label="Matter type"><select className={inputCls} value={form.matterType} onChange={set("matterType")}>{MATTER_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
        <Field label={mt.keyLabel}><input className={inputCls} type="date" max={SAMPLE_TODAY} value={form.keyDate} onChange={set("keyDate")} /></Field>
        <Field label="Opposing party" hint="Separate several with semicolons."><input className={inputCls} maxLength={200} value={form.adverse} onChange={set("adverse")} /></Field>
        <Field label="Hearing date (if any)"><input className={inputCls} type="date" value={form.hearingDate} onChange={set("hearingDate")} /></Field>
      </div>
      <Field label="What happened"><textarea className={`${inputCls} min-h-28`} maxLength={2000} value={form.description} onChange={set("description")} /></Field>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={form.safety} onChange={(e) => setForm({ ...form, safety: e.target.checked })} />The prospect has raised a personal-safety concern</label>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <p className="text-xs text-muted-foreground">Do not enter real people or real matters. What you type is saved in this browser.</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit">Run intake checks</Button></div>
    </form>
  );
}

function NextCell({ m }: { m: MatterRec }) {
  const n = nextDates(m.run.triage, m.hearingDate, SAMPLE_TODAY)[0];
  if (!n) return <>No date yet</>;
  return n.days < 0 ? <><strong>Limitation passed</strong></> : <><strong>{n.days} days</strong> to {n.kind}</>;
}
