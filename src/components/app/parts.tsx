"use client";
import { useRouter } from "next/navigation";
import { Badge, Button, Dialog } from "@/components/kit/ui";
import { allowed, type Action, type MatterRec } from "@/lib/db";
import { slaOf, statusOf } from "@/lib/queue";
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

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  return (
    <Dialog open={open} onClose={onClose} title="Reset the demo workspace?">
      <p className="text-sm">Your inquiries, memos, decisions and rules in this browser are removed and the sample workspace comes back. This cannot be undone.</p>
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
