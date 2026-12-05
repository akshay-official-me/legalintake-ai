"use client";
import Link from "next/link";
import { useState } from "react";
import { Empty } from "@/components/kit/ui";
import { Icon } from "@/components/kit/icons";
import { analytics } from "@/lib/analytics";
import { SAMPLE_TODAY } from "@/lib/data";
import { allowed } from "@/lib/db";
import { TARGET_H, docketRows } from "@/lib/queue";
import { ConflictBadge, SlaBadge, StatusBadge, TierBadge } from "../parts";
import { DocketHead, DocketList } from "../docket-board";
import { useWorkspace } from "../workspace";

const STEPS = [
  { id: "open", label: "Open a matter and read why it is urgent", href: "/app/matter/?id=S-01" },
  { id: "conflict", label: "See a hard conflict block approval", href: "/app/matter/?id=S-02" },
  { id: "decide", label: "Decide a matter at the attorney gate", href: "/app/matter/?id=S-01" },
  { id: "rules", label: "Preview a change to the rules", href: "/app/rules/" },
];

/** A small pill that opens the four things to try. Dismissed for good with one click. */
function Tour() {
  const { s, update } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (s.onboarding.dismissed) return null;
  const done = STEPS.filter((x) => s.onboarding.steps[x.id]).length;
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm hover:bg-muted">Tour <span className="font-semibold">{done}/{STEPS.length}</span></button>
      {open && (
        <div className="absolute left-0 top-12 z-20 w-80 max-w-[calc(100vw-24px)] rounded-sm border border-border bg-card p-2 shadow-xl sm:left-auto sm:right-0">
          <ol>
            {STEPS.map((x, i) => { const ok = s.onboarding.steps[x.id]; return (
              <li key={x.id}><Link href={x.href} className="flex min-h-11 items-center gap-3 rounded-sm px-2 py-1.5 text-sm hover:bg-muted"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border text-xs">{ok ? <Icon name="check" size={12} /> : i + 1}</span><span className={ok ? "text-muted-foreground line-through" : ""}>{x.label}</span>{ok && <span className="sr-only">(done)</span>}</Link></li>
            ); })}
          </ol>
          <button className="min-h-9 w-full text-left text-sm underline underline-offset-4 px-2" onClick={() => update((x) => ({ ...x, onboarding: { ...x.onboarding, dismissed: true } }))}>Hide the tour</button>
        </div>
      )}
    </div>
  );
}

export function Overview() {
  const { s, now } = useWorkspace();
  const a = analytics(s, now);
  const rows = docketRows(s, SAMPLE_TODAY);
  const waiting = rows.filter((r) => !r.m.decision), running = rows.filter((r) => r.m.decision);
  const fact = "underline decoration-border underline-offset-4 hover:decoration-foreground";
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl sm:text-5xl">The docket</h1>
          <p className="mt-2 text-[15px]">
            <Link href="/app/queue/" className={fact}>{a.open} awaiting decision</Link> · <span className={a.criticalOpen ? "font-semibold text-bad" : ""}>{a.criticalOpen} critical</span> · {a.hardOpen} hard conflict{a.hardOpen === 1 ? "" : "s"} · {a.overdue} past decision target
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tour />
          {allowed(s, "edit") && <Link href="/app/queue/?new=1" className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-foreground"><Icon name="plus" size={16} />Add an enquiry</Link>}
        </div>
      </div>

      <section aria-labelledby="wait-h" className="rise mt-6 border border-border bg-card px-3 pb-1 pt-4 sm:px-5">
        <h2 id="wait-h" className="mb-3">Awaiting an attorney</h2>
        {waiting.length === 0 ? <div className="pb-4"><Empty title="Nothing waiting" body="Every matter has a decision or is archived. Add an enquiry to see it checked." /></div> : (
          <>
            <DocketHead today={SAMPLE_TODAY} side="Urgency, conflict, decision due" />
            <DocketList rows={waiting} today={SAMPLE_TODAY} label="Nearest dates" side={(r) => <><span className="flex flex-wrap gap-1.5"><TierBadge tier={r.m.run.triage.tier} />{r.m.run.conflicts.level !== "Clear" && <ConflictBadge level={r.m.run.conflicts.level} />}</span><SlaBadge m={r.m} /></>} />
          </>
        )}
      </section>

      {running.length > 0 && (
        <section aria-labelledby="run-h" className="mt-6 px-3 sm:px-5">
          <h2 id="run-h" className="mb-3">Decided, dates still running</h2>
          <DocketHead today={SAMPLE_TODAY} side="Outcome" />
          <DocketList rows={running} today={SAMPLE_TODAY} label="Running dates" side={(r) => <StatusBadge m={r.m} />} />
        </section>
      )}

      <p className="mt-6 border-t border-border pt-3 text-[13px] text-muted-foreground">
        ● sample limitation date · ■ hearing date given by the prospect · colour follows urgency. Sample decision targets: {Object.entries(TARGET_H).map(([t, h]) => `${t} ${h} h`).join(", ")}. The sample clock starts on 1 Dec 2026 (UTC). No memo reaches the matter file without an attorney; nothing is sent.
      </p>
    </>
  );
}
