"use client";
import { niceDate } from "@/lib/dates";
import { revokeKey } from "@/lib/actions";
import { useState } from "react";
import { Badge, Button, Card, Dialog, Field, PageHeader, inputCls } from "@/components/kit/ui";
import { Icon } from "@/components/kit/icons";
import { useToast } from "@/components/kit/toast";
import { addAudit, me } from "@/lib/db";
import { RoleNote } from "../parts";
import { useAct, useWorkspace } from "../workspace";

const LIST = [
  { id: "form", name: "Website inquiry form", blurb: "Would send new inquiries into the intake queue." },
  { id: "inbox", name: "Intake mailbox", blurb: "Would turn inquiry emails into draft intakes." },
  { id: "pms", name: "Practice management system", blurb: "Would search the real client list and open approved matters. Today you download CSV or JSON." },
  { id: "calendar", name: "Calendar", blurb: "Would put attorney-verified dates in a docket calendar." },
];
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
export function IntegrationsPage() {
  const { s, update } = useWorkspace();
  const toast = useToast();
  const act = useAct();
  const admin = me(s)?.role === "admin";
  const [open, setOpen] = useState(false); const [name, setName] = useState(""); const [secret, setSecret] = useState<string | null>(null); const [err, setErr] = useState("");
  const close = () => { setOpen(false); setSecret(null); setName(""); setErr(""); };
  const toggle = (id: string, label: string) => { const on = !!s.integrations[id]; update((x) => addAudit({ ...x, integrations: { ...x.integrations, [id]: !on } }, "integrations", on ? "disconnected (simulated)" : "connected (simulated)", label)); toast(`${label} ${on ? "disconnected" : "marked connected (simulated)"}`); };
  const create = () => {
    if (!name.trim()) return setErr("Give the key a name.");
    if (s.apiKeys.length >= 10) return setErr("This demo keeps at most 10 keys.");
    const key = `li_demo_${rand()}`;
    // Only the prefix is saved.
    update((x) => addAudit({ ...x, apiKeys: [...x.apiKeys, { id: `k-${Date.now()}`, name: name.trim().slice(0, 60), prefix: key.slice(0, 12), createdAt: new Date().toISOString() }] }, "integrations", "demo API key created", name.trim()));
    setSecret(key); setErr("");
  };
  const revoke = (id: string) => act((x) => revokeKey(x, id), "Key revoked", true);
  const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); toast("Copied"); } catch { toast("Copy is blocked here. Select the text instead.", { tone: "bad" }); } };
  return (
    <>
      <PageHeader title="Integrations and API" sub="Simulated: nothing here connects to another service, there is no API server, and demo keys unlock nothing." />
      <RoleNote need="team" />
      <ul className="grid gap-3 sm:grid-cols-2">{LIST.map((i) => { const on = !!s.integrations[i.id]; return (
        <li key={i.id}><Card className="flex h-full flex-col justify-between gap-3"><div><div className="flex flex-wrap items-center justify-between gap-2"><h2>{i.name}</h2><Badge tone={on ? "ok" : "neutral"}>{on ? "Connected (simulated)" : "Not connected"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{i.blurb}</p></div>
          <div><Button variant="outline" disabled={!admin} onClick={() => toggle(i.id, i.name)}>{on ? "Disconnect" : "Simulate connect"}<span className="sr-only"> {i.name}</span></Button></div></Card></li>
      ); })}</ul>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2"><h2>Demo API keys</h2><Button disabled={!admin} onClick={() => setOpen(true)}><Icon name="key" size={16} />Create demo key</Button></div>
      <ul className="mt-3 divide-y divide-border rounded-sm border border-border bg-card">
        {s.apiKeys.length === 0 && <li className="p-4 text-sm text-muted-foreground">No keys yet.</li>}
        {s.apiKeys.map((k) => <li key={k.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2"><div className="min-w-0"><p className="break-words text-sm font-medium">{k.name}</p><p className="num text-xs text-muted-foreground">{k.prefix}… · created {niceDate(k.createdAt.slice(0, 10))}</p></div><Button size="sm" variant="ghost" disabled={!admin} onClick={() => revoke(k.id)}>Revoke<span className="sr-only"> {k.name}</span></Button></li>)}
      </ul>
      <Dialog open={open} onClose={close} title={secret ? "Your demo key" : "Create a demo key"}>
        {secret ? <div className="space-y-3"><p className="text-sm text-muted-foreground">Shown once. It is a random string that unlocks nothing.</p><code className="num block break-all rounded-sm bg-muted p-3 text-xs">{secret}</code><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => void copy(secret)}>Copy</Button><Button onClick={close}>Done</Button></div></div> : (
          <form noValidate onSubmit={(e) => { e.preventDefault(); create(); }} className="space-y-3"><Field label="Key name"><input className={inputCls} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>{err && <p role="alert" className="text-sm text-bad">{err}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="submit">Create</Button></div></form>
        )}
      </Dialog>
    </>
  );
}
