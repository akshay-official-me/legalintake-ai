"use client";
import { useEffect, useId, useRef, useState } from "react";
import { niceDate } from "@/lib/dates";

/** Small dependency-free SVG charts. Colours come from CSS tokens so light and dark are both designed. */
export function Fig({ title, note, children, table }: { title: string; note?: string; children: React.ReactNode; table?: { head: string[]; rows: (string | number)[][] } }) {
  return (
    <figure className="min-w-0 border-t-2 border-foreground pt-3">
      <figcaption className="mb-3"><span className="block font-display text-xl">{title}</span>{note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}</figcaption>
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
/** Two-series line chart drawn at the real width of its box, so type stays one size and nothing scrolls. */
export function LineChart({ data, aLabel, bLabel, label }: { data: Pt[]; aLabel: string; bLabel?: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(300);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = 200, P = { l: 22, r: 16, t: 12, b: 26 };
  const max = Math.max(4, ...data.map((d) => Math.max(d.a, d.b ?? 0)));
  const nice = Math.ceil(max / 4) * 4;
  const x = (i: number) => P.l + 8 + (i * (W - P.l - P.r - 8)) / Math.max(1, data.length - 1);
  const y = (v: number) => H - P.b - (v / nice) * (H - P.t - P.b);
  const path = (k: "a" | "b") => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d[k] ?? 0).toFixed(1)}`).join("");
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(W / 72))));
  const day = (iso: string) => niceDate(iso).replace(/ \d{4}$/, "");
  return (
    <div ref={box} className="min-w-0">
      <p aria-hidden className="mb-2 flex gap-5 text-[13px]"><span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-primary" />{aLabel} enquiries</span>{bLabel && <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed" style={{ borderColor: "var(--bad)" }} />{bLabel}</span>}</p>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="block max-w-full">
        {[0, 1, 2, 3, 4].map((i) => { const v = (nice / 4) * i; return <g key={i}><line x1={P.l} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={0} y={y(v) + 4} fontSize="12" fill="var(--muted-foreground)">{v}</text></g>; })}
        {data.map((d, i) => (data.length - 1 - i) % every === 0 && <text key={d.x} x={x(i)} y={H - 6} textAnchor={i === data.length - 1 ? "end" : "middle"} fontSize="12" fill="var(--muted-foreground)">{day(d.x)}</text>)}
        <path d={path("a")} fill="none" stroke="var(--primary)" strokeWidth="2" />
        {bLabel && <path d={path("b")} fill="none" stroke="var(--bad)" strokeWidth="2" strokeDasharray="5 3" />}
        {data.map((d, i) => <rect key={d.x} x={x(i) - 3} y={y(d.a) - 3} width="6" height="6" fill="var(--primary)" />)}
      </svg>
    </div>
  );
}

/** Ruled bars in the docket's manner: a line on a rule, ending in a square mark. */
export function HBars({ rows, label, unit = "" }: { rows: { label: string; n: number; colour?: string }[]; label: string; unit?: string }) {
  const id = useId();
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul aria-label={label} className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.label + id} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 py-2 text-sm sm:grid-cols-[11rem_1fr_auto]">
          <span className="break-words leading-snug">{r.label}</span>
          <span className="relative mr-2 h-3" aria-hidden><span className="absolute inset-x-0 top-1.5 h-px bg-border" />{r.n > 0 && <span className="meter absolute left-0 top-1 h-[5px]" style={{ width: `${(r.n / max) * 100}%`, background: r.colour ?? "var(--primary)" }}><span className="absolute -right-1.5 -top-1 h-[13px] w-[13px] border-2 border-card" style={{ background: r.colour ?? "var(--primary)" }} /></span>}</span>
          <span className="tnum w-10 text-right font-medium">{r.n}{unit}</span>
        </li>
      ))}
    </ul>
  );
}

/** Stat tile: number first, plain-language label, optional delta line. */
export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "ok" | "bad" }) {
  return (
    <div className="border-t-2 border-foreground pt-2">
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
