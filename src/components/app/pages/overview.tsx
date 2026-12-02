"use client";
import Link from "next/link";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/kit/ui";
import { Stat } from "@/components/kit/charts";
import { Icon } from "@/components/kit/icons";
import { analytics } from "@/lib/analytics";
import { allowed, me } from "@/lib/db";
import { TARGET_H, defaultFilters, filterMatters, typeLabel } from "@/lib/queue";
import { ConflictBadge, Docket, SlaBadge, TierBadge } from "../parts";
import { useWorkspace } from "../workspace";

const STEPS = [
  { id: "open", label: "Open a matter and read why it is urgent", href: "/app/matter/?id=S-01" },
  { id: "conflict", label: "See a hard conflict block approval", href: "/app/matter/?id=S-02" },
  { id: "decide", label: "Decide a matter at the attorney gate", href: "/app/matter/?id=S-01" },
  { id: "rules", label: "Preview a change to the rules", href: "/app/rules/" },
];

export function Overview() {
  const { s, update, now } = useWorkspace();
  const a = analytics(s, now);
  const top = filterMatters(s, defaultFilters()).slice(0, 5);
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <>
      <PageHeader title={`Good to see you, ${me(s)!.name.split(" ")[0]}`} sub="Sample desk for a fictional firm. Counts come from the matters saved in this browser." actions={allowed(s, "edit") ? <Link href="/app/queue/?new=1" className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-medium text-primary-foreground"><Icon name="plus" size={16} />Add an enquiry</Link> : undefined} />
      {!s.onboarding.dismissed && (
        <Card className="rise mb-5 border-primary/40">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2>First run: {done} of {STEPS.length} done</h2><Button size="sm" variant="ghost" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: true } }))}>Hide guide</Button></div>
          <ol className="mt-2 grid gap-2 sm:grid-cols-2">
            {STEPS.map((x, i) => { const ok = s.onboarding.steps[x.id]; return (
              <li key={x.id}><Link href={x.href} className="flex min-h-11 items-center gap-3 rounded-sm border border-border px-3 py-2 text-sm hover:bg-muted">
                <span className={`num flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-xs ${ok ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{ok ? <Icon name="check" size={14} /> : i + 1}</span>
                <span className={ok ? "text-muted-foreground line-through" : ""}>{x.label}</span>{ok && <span className="sr-only">(done)</span>}</Link></li>
            ); })}
          </ol>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Awaiting decision" value={String(a.open)} sub={`${a.total} matters in the workspace`} />
        <Stat label="Critical, undecided" value={String(a.criticalOpen)} sub="Read these first" tone={a.criticalOpen ? "bad" : undefined} />
        <Stat label="Hard conflicts open" value={String(a.hardOpen)} sub="Cannot be approved" />
        <Stat label="Past decision target" value={String(a.overdue)} sub="Sample targets, sample clock" tone={a.overdue ? "bad" : undefined} />
      </div>
      <Card className="mt-5"><h2>Docket: next 90 days</h2><div className="mt-3"><Docket /></div></Card>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2"><h2>Decide these first</h2><Link href="/app/queue/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Full queue</Link></div>
          {top.length === 0 ? <div className="mt-2"><Empty title="Queue is clear" body="Every matter has a decision or is archived. Add an enquiry to see it checked." /></div> : (
            <ol aria-label="Decide these first" className="mt-2 divide-y divide-border">
              {top.map((m) => (
                <li key={m.id}><Link href={`/app/matter/?id=${m.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-3 hover:bg-muted">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{m.name} <span className="font-normal text-muted-foreground">· {typeLabel(m.matterType)}</span></span><span className="block truncate text-xs text-muted-foreground">against {m.adverse || "not given"}</span></span>
                  <span className="flex flex-col items-end gap-1"><TierBadge tier={m.run.triage.tier} /><SlaBadge m={m} /></span>
                  <span className="col-span-2"><ConflictBadge level={m.run.conflicts.level} /></span>
                </Link></li>
              ))}
            </ol>
          )}
        </Card>
        <Card>
          <h2>Decision targets</h2>
          <p className="mt-1 text-sm text-muted-foreground">Sample targets from the moment an enquiry arrives. The workspace clock starts on 1 Dec 2026 (UTC) and runs from there.</p>
          <dl className="mt-3 space-y-2">{Object.entries(TARGET_H).map(([t, h]) => <div key={t} className="flex items-center justify-between rounded-sm bg-muted px-3 py-2 text-sm"><dt><TierBadge tier={t} /></dt><dd className="num">{h} h</dd></div>)}</dl>
          <p className="mt-3 text-sm">No memo reaches the matter file without an attorney. Your edits are saved in this browser. <Badge>Demo: nothing is sent</Badge></p>
        </Card>
      </div>
    </>
  );
}
