"use client";
import { Button, PageHeader } from "@/components/kit/ui";
import { Fig, HBars, LineChart } from "@/components/kit/charts";
import { DownloadIcon } from "@/components/kit/icons";
import { tierColour } from "../docket-board";
import { niceDate } from "@/lib/dates";
import { analytics } from "@/lib/analytics";
import { safeCell } from "@/lib/export";
import { download } from "@/lib/exporter";
import { useWorkspace } from "../workspace";

export function AnalyticsPage() {
  const { s, now } = useWorkspace();
  const a = analytics(s, now);
  const assignees = [...a.assignees].sort((x, y) => y.n - x.n);
  const exportCsv = () => download("legalintake-enquiries-per-day.csv", "text/csv", ["date,enquiries,criticalOrUrgent,dataNote", ...a.series.map((d) => [d.x, d.a, d.b, "SAMPLE data"].map(safeCell).join(","))].join("\n"));
  return (
    <>
      <PageHeader title="Analytics" sub="Computed from the matters in this browser: fictional sample enquiries plus any you added. These are not results from a real firm."
        actions={<><Button variant="outline" onClick={exportCsv}><DownloadIcon />Daily CSV</Button><Button variant="outline" onClick={() => window.print()}>Print / PDF</Button></>} />
      <p className="print-only num text-xs">LegalIntake AI portfolio demo · SAMPLE data, not results from a real firm</p>
      <dl className="masthead grid grid-cols-2 gap-x-6 gap-y-3 pb-4 lg:grid-cols-4">
        {([["Enquiries", String(a.total), `${a.open} awaiting decision`], ["Memos approved", String(a.approved), `${a.declined} declined, ${a.info} asked for more`], ["Median hours to decision", a.medianH === null ? "n/a" : a.medianH.toFixed(1), "Sample timestamps"], ["Decided within target", a.inTarget === null ? "n/a" : `${a.inTarget}%`, "Of decided matters"]] as const).map(([k, v, sub]) => (
          <div key={k} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3"><dt className="col-start-2 row-start-1 text-sm leading-snug">{k}<span className="block text-xs text-muted-foreground">{sub}</span></dt><dd className="font-display col-start-1 row-start-1 text-3xl">{v}</dd></div>
        ))}
      </dl>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 lg:col-span-2">
          <Fig title="Enquiries per day" note="Last 15 days of the sample workspace." table={{ head: ["Date", "Enquiries", "Critical or Urgent"], rows: a.series.map((d) => [niceDate(d.x), d.a, d.b]) }}>
            <LineChart data={a.series} aLabel="All" bLabel="Pressing" label="Line chart of enquiries received per day and how many were Critical or Urgent" />
          </Fig>
        </div>
        <Fig title="Urgency" note="Colour follows urgency, as on the docket."><HBars label="Matters by urgency" rows={a.tiers.map((r) => ({ ...r, colour: tierColour(r.label) }))} /></Fig>
        <Fig title="Matter types"><HBars label="Matters by type" rows={a.types} /></Fig>
        <Fig title="Conflict results"><HBars label="Matters by conflict result" rows={a.conflicts} /></Fig>
        <Fig title="Awaiting decision, by assignee"><HBars label="Open matters by assignee" rows={assignees} /></Fig>
      </div>
    </>
  );
}
