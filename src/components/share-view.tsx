"use client";
import { niceDate } from "@/lib/dates";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SiteShell } from "@/components/kit/site-shell";
import { Badge, Button, Card, Empty } from "@/components/kit/ui";
import { decodeShare } from "@/lib/share";

export function ShareView() {
  const x = decodeShare(useSearchParams().get("d") ?? "");
  const home = <Link href="/" className="inline-flex min-h-11 items-center rounded-sm border border-border bg-card px-4 text-sm">About LegalIntake</Link>;
  return (
    <SiteShell name="LegalIntake AI" tagline="Shared check summary · portfolio demo" repo="https://github.com/akshay-official-me/legalintake-ai">
      {!x ? <div className="space-y-4"><h1 className="text-3xl">Shared summary</h1><Empty title="This share link cannot be read" body="It is incomplete or has been changed." action={home} /></div> : (
        <div className="mx-auto max-w-2xl space-y-4">
          <p className="rounded-sm bg-muted p-3 text-sm"><strong>SAMPLE demo data, unverified. Not legal advice.</strong> The content travels inside the link, so anyone can alter it. It is not signed. No names, email address or inquiry text are included.</p>
          <Card className="sheet !pl-6">
            <h1 className="break-words text-3xl">{x.type}</h1>
            <p className="num mt-1 text-xs text-muted-foreground">Matter {x.ref}</p>
            <p className="mt-3 flex flex-wrap gap-2"><Badge>Urgency: {x.tier}</Badge><Badge>Conflict check: {x.conflict} · {x.hits} match(es)</Badge><Badge>{x.status}</Badge></p>
            {x.limitation && <p className="num mt-3 text-sm">Sample limitation date {niceDate(x.limitation)}{x.days === null ? "" : ` · ${x.days} days from the sample date`}</p>}
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{x.reasons.map((r, n) => <li key={n} className="break-words">{r}</li>)}</ul>
            <p className="mt-3 break-words text-xs text-muted-foreground">{x.basis}</p>
          </Card>
          <div className="no-print flex flex-wrap gap-2"><Button onClick={() => window.print()}>Print / PDF</Button>{home}</div>
        </div>
      )}
    </SiteShell>
  );
}
