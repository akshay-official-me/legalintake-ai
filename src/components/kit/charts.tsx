"use client";
import { useEffect, useId, useRef } from "react";

/** Small dependency-free SVG charts. Colours come from CSS tokens so light and dark are both designed. */
export function Fig({ title, note, children, table }: { title: string; note?: string; children: React.ReactNode; table?: { head: string[]; rows: (string | number)[][] } }) {
  return (
    <figure className="rounded-sm border border-border bg-card p-5">
      <figcaption className="mb-3"><span className="block font-display text-lg font-semibold">{title}</span>{note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}</figcaption>
      {children}
      {table && (
        <details className="mt-3 text-sm">
          <summary className="min-h-9 cursor-pointer py-1.5 text-muted-foreground underline-offset-4 hover:underline">Show the numbers</summary>
          <div className="relative mt-2 overflow-x-auto" tabIndex={0} role="region" aria-label={`${title}: data table`}>
            <table className="tnum w-full min-w-[260px] text-left text-xs">
              <thead><tr className="border-b border-border text-muted-foreground">{table.head.map((h) => <th key={h} scope="col" className="py-1.5 pr-3 font-medium">{h}</th>)}</tr></thead>
              <tbody>{table.rows.map((r, i) => <tr key={i} className="border-b border-border/60">{r.map((c, j) => <td key={j} className="py-1.5 pr-3">{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}

export type Pt = { x: string; a: number; b?: number };
/** Two-series line chart (created = ink, resolved = accent), direct labels at the line ends instead of a legend. */
export function LineChart({ data, aLabel, bLabel, label }: { data: Pt[]; aLabel: string; bLabel?: string; label: string }) {
  const W = 640, H = 220, P = { l: 32, r: 104, t: 24, b: 28 };
  const max = Math.max(4, ...data.map((d) => Math.max(d.a, d.b ?? 0)));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i: number) => P.l + (i * (W - P.l - P.r)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - P.b - (v / nice) * (H - P.t - P.b);
  const path = (k: "a" | "b") => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y((d[k] ?? 0)).toFixed(1)}`).join("");
  const last = data[data.length - 1];
  // End labels sit to the right of the last points, pushed apart when the two series finish close together.
  const ya = last ? y(last.a) : 0, yb = last ? y(last.b ?? 0) : 0;
  const gap = bLabel && Math.abs(ya - yb) < 16 ? (16 - Math.abs(ya - yb)) / 2 : 0;
  const aFirst = ya <= yb;
  // On narrow screens the chart scrolls: start at the newest days, where the series labels are.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current; if (el) el.scrollLeft = el.scrollWidth; }, [data.length]);
  return (
    <div ref={box} className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={`${label}: chart, scrolls sideways on narrow screens`}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full min-w-[560px]">
      {[0, 1, 2, 3, 4].map((i) => { const v = (nice / 4) * i; return <g key={i}><line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" /><text x={P.l - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--muted-foreground)">{v}</text></g>; })}
      {data.map((d, i) => (i % 2 === 0 || data.length < 8) && <text key={d.x} x={x(i)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--muted-foreground)">{d.x.slice(5)}</text>)}
      {bLabel && <path d={path("b")} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />}
      <path d={path("a")} fill="none" stroke="var(--primary)" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {last && <><circle cx={x(data.length - 1)} cy={y(last.a)} r="3.5" fill="var(--primary)" /><text x={x(data.length - 1) + 9} y={ya + 4 + (aFirst ? -gap : gap)} fontSize="13" fontWeight="600" fill="var(--primary)">{aLabel} {last.a}</text></>}
      {last && bLabel && <><circle cx={x(data.length - 1)} cy={y(last.b ?? 0)} r="3.5" fill="var(--accent)" /><text x={x(data.length - 1) + 9} y={yb + 4 + (aFirst ? gap : -gap)} fontSize="13" fontWeight="600" fill="var(--accent)">{bLabel} {last.b ?? 0}</text></>}
    </svg>
    </div>
  );
}

/** Horizontal bars, sorted by the caller. One accent for the emphasised row, ink for the rest. */
export function HBars({ rows, label, emphasise = 0, unit = "" }: { rows: { label: string; n: number }[]; label: string; emphasise?: number; unit?: string }) {
  const id = useId();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label + id} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[11rem_1fr_auto]">
          <span className="truncate" title={r.label}>{r.label}</span>
          <span className="h-3 rounded-sm bg-muted" aria-hidden><span className="block h-3 rounded-sm" style={{ width: `${(r.n / max) * 100}%`, background: i === emphasise ? "var(--accent)" : "var(--primary)", opacity: i === emphasise ? 1 : 0.75, transition: "width 220ms ease" }} /></span>
          <span className="tnum w-12 text-right font-medium">{r.n}{unit}</span>
        </li>
      ))}
    </ul>
  );
}

/** Stat tile: number first, plain-language label, optional delta line. */
export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "ok" | "bad" }) {
  return (
    <div className="rounded-sm border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="tnum mt-1 font-display text-3xl font-semibold">{value}</p>
      {sub && <p className={`mt-0.5 text-xs ${tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad" : "text-muted-foreground"}`}>{sub}</p>}
    </div>
  );
}
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const p = Math.min(100, (value / max) * 100);
  return <div role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-2.5 overflow-hidden rounded-sm bg-muted"><div className="h-full rounded-sm" style={{ width: `${p}%`, background: p > 90 ? "var(--bad)" : "var(--primary)" }} /></div>;
}
