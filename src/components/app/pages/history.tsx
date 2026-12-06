"use client";
import { niceStamp } from "@/lib/dates";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, Empty, PageHeader, inputCls } from "@/components/kit/ui";
import { DownloadIcon } from "@/components/kit/icons";
import { OUTCOME_LABEL, addAudit } from "@/lib/db";
import { download, fileCsv, fileJson } from "@/lib/exporter";
import { statusOf, typeLabel } from "@/lib/queue";
import { ConflictBadge, StatusBadge, TierBadge } from "../parts";
import { useWorkspace } from "../workspace";

export function HistoryPage() {
  const { s, update } = useWorkspace();
  const [q, setQ] = useState("");
  const [outcome, setOutcome] = useState("All");
  const [sort, setSort] = useState("decided");
  const at = (id: string) => s.matters[id].decision?.at ?? "";
  const t = q.trim().toLowerCase();
  const rows = s.order.map((i) => s.matters[i]).filter((m) => m.decision || m.archived)
    .filter((m) => outcome === "All" || (outcome === "Archived" ? m.archived : m.decision && OUTCOME_LABEL[m.decision.outcome] === outcome))
    .filter((m) => !t || `${m.id} ${m.name} ${m.adverse} ${typeLabel(m.matterType)} ${m.decision?.by ?? ""}`.toLowerCase().includes(t))
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : at(b.id).localeCompare(at(a.id))));
  const decided = rows.filter((m) => m.decision);
  const out = (kind: "csv" | "json") => {
    download(`legalintake-matter-file.${kind}`, kind === "csv" ? "text/csv" : "application/json", kind === "csv" ? fileCsv(decided) : fileJson(decided));
    update((x) => addAudit(x, "export", `exported matter file ${kind.toUpperCase()}`, `${decided.length} decision(s)`));
  };
  return (
    <>
      <PageHeader title="History" sub="Every matter with a decision, plus archived ones. Exports hold the decisions listed below. They are files, not a link to a practice management system."
        actions={<><Button disabled={!decided.length} onClick={() => out("csv")}><DownloadIcon />Matter file CSV ({decided.length})</Button><Button variant="outline" disabled={!decided.length} onClick={() => out("json")}><DownloadIcon />JSON</Button></>} />
      <Card className="mb-3 grid gap-2 p-3 sm:grid-cols-3">
        <label className="block text-xs text-muted-foreground">Search history<input type="search" className={`${inputCls} mt-1`} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="block text-xs text-muted-foreground">Outcome<select className={`${inputCls} mt-1 text-foreground`} value={outcome} onChange={(e) => setOutcome(e.target.value)}>{["All", ...Object.values(OUTCOME_LABEL), "Archived"].map((o) => <option key={o}>{o}</option>)}</select></label>
        <label className="block text-xs text-muted-foreground">Sort by<select className={`${inputCls} mt-1 text-foreground`} value={sort} onChange={(e) => setSort(e.target.value)}><option value="decided">Latest decision</option><option value="name">Name</option></select></label>
      </Card>
      {rows.length === 0 ? <Empty title="Nothing here" body="Decided and archived matters show up here. Change the search or filter, or decide a matter." /> : (
        <div className="relative overflow-x-auto rounded-sm border border-border bg-card" tabIndex={0} role="region" aria-label="Matter history table">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="px-4 py-2.5">Matter</th><th scope="col">Urgency</th><th scope="col">Conflict</th><th scope="col">Status</th><th scope="col">Attorney</th><th scope="col" className="pr-4">Decided (UTC)</th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id} className="border-b border-border last:border-0">
                <td className="px-4 py-1"><Link href={`/app/matter/?id=${m.id}`} className="flex min-h-11 flex-col justify-center underline-offset-4 hover:underline"><span className="font-medium">{m.name}</span><span className="num text-xs text-muted-foreground">{m.id} · {typeLabel(m.matterType)}</span></Link></td>
                <td><TierBadge tier={m.run.triage.tier} /></td>
                <td><ConflictBadge level={m.run.conflicts.level} /></td>
                <td><StatusBadge m={m} /></td>
                <td>{statusOf(m) === "New" ? "none" : m.decision?.by ?? "none"}</td>
                <td className="num pr-4 text-xs">{at(m.id) ? niceStamp(at(m.id)) : "none"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
