"use client";
import { niceStamp } from "@/lib/dates";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, Empty, PageHeader, inputCls } from "@/components/kit/ui";
import { DownloadIcon } from "@/components/kit/icons";
import { auditCsv, download } from "@/lib/exporter";
import { useWorkspace } from "../workspace";

export function ActivityPage() {
  const { s } = useWorkspace();
  const [q, setQ] = useState("");
  const [actor, setActor] = useState("All");
  const [limit, setLimit] = useState(40);
  const t = q.trim().toLowerCase();
  const rows = [...s.audit].reverse().filter((a) => (actor === "All" || a.actor === actor) && (!t || `${a.ref} ${a.event} ${a.detail}`.toLowerCase().includes(t)));
  const actors = ["All", ...new Set(s.audit.map((a) => a.actor))];
  return (
    <>
      <PageHeader title="Activity log" sub="Who did what. Simulated: it is kept in this browser only, can be cleared by resetting, and is not a tamper-proof audit trail." actions={<Button variant="outline" disabled={!rows.length} onClick={() => download("legalintake-activity.csv", "text/csv", auditCsv(rows))}><DownloadIcon />Export CSV</Button>} />
      <Card className="mb-3 grid gap-2 p-3 sm:grid-cols-2">
        <label className="block text-xs text-muted-foreground">Search activity<input type="search" className={`${inputCls} mt-1`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="block text-xs text-muted-foreground">Person<select className={`${inputCls} mt-1 text-foreground`} value={actor} onChange={(e) => setActor(e.target.value)}>{actors.map((a) => <option key={a}>{a}</option>)}</select></label>
      </Card>
      {rows.length === 0 ? <Empty title="No events" body="Actions you take appear here." /> : (
        <>
          <div className="relative overflow-x-auto rounded-sm border border-border bg-card" tabIndex={0} role="region" aria-label="Activity table">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="px-4 py-2.5">Time (UTC)</th><th scope="col">Person</th><th scope="col">Ref</th><th scope="col">Event</th><th scope="col" className="pr-4">Detail</th></tr></thead>
              <tbody>{rows.slice(0, limit).map((a) => <tr key={a.id} className="border-b border-border align-top last:border-0"><td className="num whitespace-nowrap px-4 py-2.5 text-xs">{niceStamp(a.at)}</td><td className="pr-3">{a.actor}</td><td className="num pr-3 text-xs">{s.matters[a.ref] ? <Link className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4" href={`/app/matter/?id=${a.ref}`}>{a.ref}</Link> : a.ref}</td><td className="pr-3">{a.event}</td><td className="min-w-40 break-words pr-4 text-muted-foreground">{a.detail}</td></tr>)}</tbody>
            </table>
          </div>
          {rows.length > limit && <Button variant="outline" className="mt-3" onClick={() => setLimit(limit + 40)}>Show more ({rows.length - limit} older)</Button>}
        </>
      )}
    </>
  );
}
