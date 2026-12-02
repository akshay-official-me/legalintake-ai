"use client";
import { removeMember } from "@/lib/actions";
import { useState } from "react";
import { Badge, Button, Card, Dialog, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { Icon } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { ROLE_LABEL, addAudit, me, type Role } from "@/lib/db";
import { RoleNote } from "../parts";
import { useAct, useWorkspace } from "../workspace";

const HELP: Record<Role, string> = { admin: "Everything, including rules, the conflicts list, team, keys and reset.", attorney: "Everything on matters, including the approval gate.", paralegal: "Take enquiries in, edit facts and drafts, assign and archive. Cannot decide.", viewer: "Read only." };
const ROLES = Object.keys(ROLE_LABEL) as Role[];
export function TeamPage() {
  const { s, update } = useWorkspace();
  const toast = useToast();
  const act = useAct();
  const admin = me(s)?.role === "admin";
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(""); const [role, setRole] = useState<Role>("paralegal"); const [err, setErr] = useState("");
  const invite = () => {
    const v = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(v) || v.length > 120) return setErr("Enter a valid email address.");
    if (s.members.some((m) => m.email === v)) return setErr("That person is already on the team.");
    if (s.members.length >= 20) return setErr("This demo keeps at most 20 people.");
    update((x) => addAudit({ ...x, members: [...x.members, { id: `m-${Date.now()}`, name: v.split("@")[0], email: v, role, status: "invited" }] }, "team", "teammate invited (simulated)", `${v} as ${ROLE_LABEL[role]}`));
    setOpen(false); setEmail(""); setErr(""); toast("Invite saved. No email is sent in this demo.");
  };
  const setRoleOf = (id: string, r: Role) => update((x) => addAudit({ ...x, members: x.members.map((m) => (m.id === id ? { ...m, role: r } : m)) }, "team", "role changed", `${x.members.find((m) => m.id === id)?.name} → ${ROLE_LABEL[r]}`));
  const remove = (id: string) => act((x) => removeMember(x, id), "Teammate removed", true);
  // The three sample sign-ins stay so the demo roles always work.
  const fixed = (id: string) => id === s.me || ["m-hale", "m-sam", "m-noor"].includes(id);
  return (
    <>
      <PageHeader title="Team" sub="Simulated: sample people, no accounts or email invites. Roles are enforced in this browser only; a real product would enforce them on a server." actions={<Button disabled={!admin} onClick={() => setOpen(true)}><Icon name="plus" size={16} />Invite teammate</Button>} />
      <RoleNote need="team" />
      <div className="relative overflow-x-auto rounded-sm border border-border bg-card" tabIndex={0} role="region" aria-label="Team members">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead><tr className="border-b border-border text-xs text-muted-foreground"><th scope="col" className="px-4 py-2.5">Person</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col" className="pr-4"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{s.members.map((m) => (
            <tr key={m.id} className="border-b border-border last:border-0"><td className="px-4 py-2.5"><p className="font-medium">{m.name}{m.id === s.me && <span className="text-xs text-muted-foreground"> (you)</span>}</p><p className="num text-xs text-muted-foreground">{m.email}</p></td>
              <td>{admin && !fixed(m.id) ? <select aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => setRoleOf(m.id, e.target.value as Role)} className="min-h-11 rounded-sm border border-border bg-background px-2 text-sm">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select> : ROLE_LABEL[m.role]}</td>
              <td><Badge tone={m.status === "active" ? "ok" : "warn"}>{m.status === "active" ? "Sample" : "Invited (simulated)"}</Badge></td>
              <td className="pr-4 text-right">{admin && !fixed(m.id) && <Button size="sm" variant="ghost" onClick={() => remove(m.id)}>Remove<span className="sr-only"> {m.name}</span></Button>}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <Card className="mt-4"><h2>What each role can do</h2><dl className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{ROLES.map((r) => <div key={r}><dt className="text-sm font-semibold">{ROLE_LABEL[r]}</dt><dd className="text-sm text-muted-foreground">{HELP[r]}</dd></div>)}</dl></Card>
      <Dialog open={open} onClose={() => setOpen(false)} title="Invite a teammate">
        <form noValidate onSubmit={(e) => { e.preventDefault(); invite(); }} className="space-y-3">
          <Field label="Work email"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alex@harlowpryce.example" autoComplete="off" /></Field>
          <Field label="Role"><select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as Role)}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></Field>
          {err && <p role="alert" className="text-sm text-bad">{err}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Save invite</Button></div>
        </form>
      </Dialog>
    </>
  );
}
