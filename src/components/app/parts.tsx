"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge, Button, Dialog } from "@/components/kit/ui";
import { SAMPLE_TODAY } from "@/lib/data";
import { allowed, type Action, type MatterRec } from "@/lib/db";
import { docket, slaOf, statusOf } from "@/lib/queue";
import { resetDb } from "@/lib/use-db";
import { useWorkspace } from "./workspace";

export const tierTone = (t: string) => (t === "Critical" ? "bad" : t === "Urgent" ? "warn" : t === "Standard" ? "info" : "neutral") as "bad" | "warn" | "info" | "neutral";
export const TierBadge = ({ tier }: { tier: string }) => <Badge tone={tierTone(tier)}>{tier}</Badge>;
export const ConflictBadge = ({ level }: { level: string }) => <Badge tone={level === "Hard" ? "bad" : level === "Review" ? "warn" : "ok"}>{level === "Hard" ? "Hard conflict" : level === "Review" ? "Review conflict" : "No conflict hit"}</Badge>;
export function StatusBadge({ m }: { m: MatterRec }) {
  const s = statusOf(m);
  return <Badge tone={s === "Approved" ? "ok" : s === "Declined" ? "bad" : s === "Waiting on prospect" ? "accent" : "neutral"}>{s}</Badge>;
}
export function SlaBadge({ m }: { m: MatterRec }) {
  const { now } = useWorkspace();
  const x = slaOf(m, now);
  return <Badge tone={x.tone}>{x.label}</Badge>;
}

const colour = (tier: string) => (tier === "Critical" ? "var(--bad)" : tier === "Urgent" ? "var(--warm)" : "var(--primary)");
/** The next 90 days of sample dates on one ruled line: circles are limitation dates, squares are hearings. */
export function Docket() {
  const { s } = useWorkspace();
  const dates = docket(s, SAMPLE_TODAY);
  const x = (days: number) => 12 + (days / 90) * 576;
  return (
    <div>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Docket timeline">
        <svg viewBox="0 0 600 74" className="w-full min-w-[480px]" role="img" aria-label={`${dates.length} sample date(s) in the next 90 days from ${SAMPLE_TODAY}`}>
          <line x1="12" x2="588" y1="42" y2="42" stroke="var(--border)" strokeWidth="1.5" />
          {Array.from({ length: 19 }, (_, i) => i * 5).map((d) => <line key={d} x1={x(d)} x2={x(d)} y1="42" y2={d % 30 === 0 ? 54 : 47} stroke="var(--border)" />)}
          {[0, 30, 60, 90].map((d) => <text key={d} x={x(d)} y="68" textAnchor={d === 0 ? "start" : d === 90 ? "end" : "middle"} fontSize="10" fill="var(--muted-foreground)" className="num">{d === 0 ? "today" : `+${d} d`}</text>)}
          {dates.map((d, i) => d.kind === "limitation"
            ? <circle key={`${d.id}${d.kind}`} cx={x(d.days)} cy={30 - (i % 3) * 9} r="4.5" fill={colour(d.tier)}><title>{`${d.name}: limitation ${d.date}`}</title></circle>
            : <rect key={`${d.id}${d.kind}`} x={x(d.days) - 4.5} y={25.5 - (i % 3) * 9} width="9" height="9" fill={colour(d.tier)}><title>{`${d.name}: hearing ${d.date}`}</title></rect>)}
        </svg>
      </div>
      <p className="text-xs text-muted-foreground">● sample limitation date · ■ hearing date given by the prospect. Colour follows urgency.</p>
      {dates.length === 0 ? <p className="mt-2 text-sm">No sample dates in the next 90 days.</p> : (
        <ol aria-label="Nearest dates" className="mt-2 divide-y divide-border">
          {dates.slice(0, 5).map((d) => (
            <li key={`${d.id}${d.kind}`}><Link href={`/app/matter/?id=${d.id}`} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 text-sm underline-offset-4 hover:underline"><span className="min-w-0 break-words">{d.name} <span className="text-muted-foreground">· {d.kind}</span></span><span className="num text-xs">{d.date} · {d.days} d</span></Link></li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Dialog open={open} onClose={onClose} title="Reset the demo workspace?">
      <p className="text-sm">Your enquiries, memos, decisions and rules in this browser are removed and the sample workspace comes back. This cannot be undone.</p>
      <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" onClick={() => { onClose(); resetDb(); router.replace("/signin/"); }}>Reset</Button></div>
    </Dialog>
  );
}
export function RoleNote({ need }: { need: Extract<Action, "edit" | "decide" | "rules" | "team"> }) {
  const { s } = useWorkspace();
  if (allowed(s, need)) return null;
  const text = need === "decide" ? "Only an attorney or partner can decide." : need === "rules" || need === "team" ? "Only a partner can change this." : "You are signed in as a viewer, so this is read-only.";
  return <p role="status" className="no-print mb-3 rounded-sm border border-border bg-muted px-3 py-2 text-sm">{text} Sign out and pick another sample role to try it.</p>;
}
