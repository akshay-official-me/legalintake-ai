"use client";
import Link from "next/link";
import { shortDate, typeLabel, type DocketRow } from "@/lib/queue";

export const tierColour = (t: string) => (t === "Critical" ? "var(--bad)" : t === "Urgent" ? "var(--warm)" : "var(--primary)");
const SPAN = 90;
export const cols = "grid gap-x-5 gap-y-2 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,12rem)]";

/** Month ticks for the ruled header: today, then every 30 days. */
export function DocketHead({ today, side }: { today: string; side: string }) {
  const at = (d: number) => shortDate(new Date(Date.parse(`${today}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10), today);
  return (
    <div aria-hidden className={`${cols} hidden border-b border-foreground pb-1.5 text-[13px] text-muted-foreground lg:grid`}>
      <span>Matter</span>
      <span className="flex justify-between"><span>Today, {at(0)}</span><span>{at(30)}</span><span>{at(60)}</span><span>{at(SPAN)}</span></span>
      <span>{side}</span>
    </div>
  );
}

/** One matter on a ruled 90-day line. Circle: sample limitation date. Square: hearing date given by the prospect. */
export function Line({ r, today }: { r: Pick<DocketRow, "marks"> & { m: Pick<DocketRow["m"], "run"> }; today: string }) {
  const colour = tierColour(r.m.run.triage.tier);
  const inside = r.marks.filter((x) => x.days >= 0 && x.days <= SPAN).sort((a, b) => a.days - b.days);
  const first = inside[0];
  const far = r.marks.filter((x) => x.days > SPAN).sort((a, b) => a.days - b.days)[0];
  const past = r.marks.find((x) => x.days < 0);
  const pct = (d: number) => (d / SPAN) * 100;
  const words = (x: { kind: string; date: string; days: number }) => `${x.kind === "hearing" ? "Hearing" : "Limitation"} ${shortDate(x.date, today)} · ${x.days} d`;
  const note = first ? words(first) : far ? `${words(far)} →` : past ? `Sample limitation date passed, ${shortDate(past.date, today)}` : "No date yet: ask the prospect";
  return (
    <span className="axis relative block h-12 min-w-0 px-0">
      <span aria-hidden className="absolute inset-x-0 top-[34px] h-px bg-border" />
      {first && <span aria-hidden className="meter absolute left-0 top-[32px] h-[5px]" style={{ width: `${pct(first.days)}%`, background: colour }} />}
      {inside.map((x) => <span key={x.kind} aria-hidden className={`absolute top-[28px] h-[13px] w-[13px] -translate-x-1/2 border-2 border-card ${x.kind === "limitation" ? "rounded-full" : ""}`} style={{ left: `${pct(x.days)}%`, background: colour }} />)}
      <span className={`absolute top-1 whitespace-nowrap text-[13px] font-semibold ${!first && (far || !past) ? "right-2 text-muted-foreground" : ""}`}
        style={first ? (pct(first.days) > 55 ? { right: `${100 - pct(first.days)}%`, color: colour } : { left: `${pct(first.days)}%`, color: colour }) : past && !far ? { left: 8, color: "var(--bad)" } : undefined}>{note}</span>
    </span>
  );
}

export function DocketList({ rows, today, label, side }: { rows: DocketRow[]; today: string; label: string; side: (r: DocketRow) => React.ReactNode }) {
  return (
    <ol aria-label={label} className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.m.id}>
          <Link href={`/app/matter/?id=${encodeURIComponent(r.m.id)}`} className={`${cols} items-center py-2.5 hover:bg-muted/60`}>
            <span className="min-w-0">
              <span className="font-display block break-words text-[1.05rem] leading-snug">{r.m.name}</span>
              <span className="block break-words text-[13px] leading-snug text-muted-foreground">{typeLabel(r.m.matterType)} · v. {r.m.adverse || "party not given"}</span>
            </span>
            <Line r={r} today={today} />
            <span className="flex min-w-0 flex-wrap items-center gap-1.5 lg:flex-col lg:items-start lg:gap-1">{side(r)}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
