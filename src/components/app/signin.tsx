"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Mark } from "@/components/kit/icons";
import { Button } from "@/components/kit/ui";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { ROLE_LABEL, nowIso, addAudit } from "@/lib/db";
import { MEMBERS, seedState } from "@/lib/seed";
import { useDb } from "@/lib/use-db";

const BLURB: Record<string, string> = { "m-hale": "Everything, including rules, the conflicts list, team and reset.", "m-sam": "Work the queue and decide matters at the approval gate.", "m-noor": "Take inquiries in, edit facts and drafts. Cannot decide." };
export function SignIn() {
  const [s, update] = useDb();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const current = s?.members.find((m) => m.id === s.me);
  const enter = (id: string) => {
    setBusy(true);
    update((x) => { const base = x.seeded ? x : seedState(); const m = base.members.find((y) => y.id === id)!; return addAudit({ ...base, me: id }, "session", "signed in (demo)", ROLE_LABEL[m.role], m.name, nowIso(base)); });
    router.push("/app/");
  };
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <main id="main" className="flex min-w-0 flex-col justify-center px-5 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between gap-3"><Link href="/" className="flex min-h-11 items-center gap-2.5"><Mark /><span className="font-display text-2xl">LegalIntake</span></Link><ThemeToggle /></div>
          <h1 className="text-4xl">Open the demo workspace</h1>
          <p className="mt-2 text-sm text-muted-foreground">There are no real accounts or passwords. Pick a sample teammate to see the product with that role. Your changes stay in this browser.</p>
          {current && <p className="mt-4 rounded-sm bg-muted p-3 text-sm">You are signed in as {current.name}. <Link href="/app/" className="underline underline-offset-4">Go to the workspace</Link> or pick another role.</p>}
          <ul className="mt-5 space-y-3">
            {MEMBERS.map((m) => (
              <li key={m.id}>
                <button onClick={() => enter(m.id)} disabled={busy || !s} className="flex min-h-16 w-full items-center gap-3 rounded-sm border border-border bg-card p-3 text-left hover:border-primary disabled:opacity-60">
                  <span className="num flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary text-sm text-primary-foreground">{m.name.split(" ").map((w) => w[0]).join("")}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Continue as {m.name}</span><span className="block text-xs text-muted-foreground">{ROLE_LABEL[m.role]} · {BLURB[m.id]}</span></span>
                </button>
              </li>
            ))}
          </ul>
          {current && <Button variant="ghost" className="mt-3" onClick={() => update((x) => ({ ...x, me: null }))}>Sign out of this browser</Button>}
          <p className="mt-6 text-xs text-muted-foreground">Harlow &amp; Pryce LLP and every person, company and matter in it are fictional sample data.</p>
        </div>
      </main>
      <aside className="hero hidden p-12 lg:flex lg:flex-col lg:justify-center">
        <p className="font-display text-4xl leading-tight">A conflict check, a deadline with its reasons and a draft memo. An attorney decides.</p>
        <p className="mt-4 max-w-md text-sm text-muted-foreground">Rules do the checking and show their working. A template drafts the memo. Nothing is sent to anyone in this demo, and none of it is legal advice.</p>
      </aside>
    </div>
  );
}
