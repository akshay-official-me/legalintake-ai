"use client";
import Link from "next/link";
import { SiteShell } from "@/components/kit/site-shell";
import { Icon } from "@/components/kit/icons";
import { FIRM, INTAKES, SAMPLE_TODAY } from "@/lib/data";
import { demoRun } from "@/lib/agent";
import { evidenceSegments } from "@/lib/evidence";
import { TIER_RANK, typeLabel } from "@/lib/queue";

// Ranked by the same rules the app runs, so the page never shows a result that no matter has.
const RANKED = INTAKES.map((i) => ({ i, r: demoRun(i) })).sort((a, b) => TIER_RANK[b.r.triage.tier] - TIER_RANK[a.r.triage.tier] || (a.r.triage.daysLeft ?? 9e9) - (b.r.triage.daysLeft ?? 9e9));
const TOP = RANKED[0];
const cta = "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-5 text-sm font-semibold";
const tierColour = (t: string) => (t === "Critical" ? "var(--bad)" : t === "Urgent" ? "var(--warm)" : "var(--primary)");
const FEATURES = [
  ["filter", "A queue ordered by urgency", "Search, filter, assign and archive in bulk. Each enquiry carries the reasons for its urgency."],
  ["shield", "Conflict check that cites its entry", "Exact and near-spelling matches against a sample list, with the entry that caused each hit."],
  ["check", "An attorney gate", "Hard conflicts cannot be approved. Review hits need a tick and a note. Dates must be verified by a person."],
  ["edit", "Your words are not overwritten", "Memos are editable. If the checks change later, your text is kept and flagged."],
  ["download", "A file you can take away", "Matter file as CSV or JSON, memo as text, printable sheets and name-free share links."],
  ["link", "Honest about what is simulated", "Nothing is sent or filed. Team, billing, integrations and activity are labelled simulated."],
];

export function Landing() {
  return (
    <SiteShell name="LegalIntake AI" tagline="Legal intake with attorney approval · portfolio demo" repo="https://github.com/akshay-official-me/legalintake-ai">
      <div className="space-y-12">
        <section className="hero grid items-center gap-8 rounded-sm p-5 sm:p-8 lg:grid-cols-[1.1fr_1fr]" aria-labelledby="hero-h">
          <div className="min-w-0">
            <p className="num text-xs uppercase tracking-widest text-primary">Sample data · {FIRM}</p>
            <h1 id="hero-h" className="mt-3 text-4xl leading-[1.08] sm:text-5xl">Every enquiry triaged <span className="text-primary">before the clock is.</span></h1>
            <p className="mt-4 max-w-md text-sm">A conflict check against the firm&apos;s list, a deadline estimate with its reasons, and a draft memo. No memo is approved without an attorney. With your own key, the enquiry text goes to that provider when you press Run.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Open the live demo<Icon name="chevron" size={14} /></Link>
              <a href="#how" className={`${cta} border border-border bg-card`}>See how it works</a>
            </div>
            <p className="num mt-3 text-[11px] text-muted-foreground">One click, no sign-up, no card.</p>
          </div>
          <div className="hero-panel min-w-0 rounded-sm p-4">
            <p className="num text-[11px] uppercase tracking-widest text-muted-foreground">Sample matters · days left</p>
            <ol className="mt-3 space-y-3" aria-label="Sample matters by urgency">
              {RANKED.slice(0, 5).map(({ i, r }) => {
                const left = r.triage.daysLeft;
                return (
                  <li key={i.id}>
                    <p className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate">{i.name}<span className="text-muted-foreground"> · {typeLabel(i.matterType)}</span></span><span className="num shrink-0 text-xs" style={{ color: tierColour(r.triage.tier) }}>{r.triage.tier}{left === null ? "" : ` · ${left} d`}</span></p>
                    <div className="mt-1 h-1.5 bg-muted" aria-hidden="true"><div className="meter h-full" style={{ width: `${left === null ? 0 : Math.max(3, (Math.min(left, 180) / 180) * 100)}%`, background: tierColour(r.triage.tier) }} /></div>
                  </li>
                );
              })}
            </ol>
            <p className="num mt-3 text-[11px] text-muted-foreground">Bar: sample limitation days left, capped at 180. Ordered by urgency.</p>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="grid scroll-mt-4 gap-6 lg:grid-cols-2">
          <div>
            <h2 id="how-h" className="!text-3xl">The evidence stays in view</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">This is the most pressing sample enquiry. Dates and opposing-party names are marked in the prospect&apos;s own words, next to the reasons the rules gave.</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{TOP.r.triage.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <figure className="sheet min-w-0 rounded-sm p-5 pl-6">
            <figcaption className="num text-xs text-muted-foreground">{TOP.i.name} · {typeLabel(TOP.i.matterType)} · {TOP.r.triage.tier} · sample</figcaption>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm">{evidenceSegments(TOP.i.description, TOP.i.adverse).map((x, n) => (x.hit ? <mark key={n} className={`evidence ${x.hit === "party" ? "party" : ""}`}>{x.text}</mark> : <span key={n}>{x.text}</span>))}</p>
          </figure>
        </section>

        <section aria-labelledby="what-h">
          <h2 id="what-h" className="!text-3xl">What is in the demo</h2>
          <ul className="mt-4 grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([icon, title, body]) => <li key={title} className="bg-card p-5"><span className="text-primary"><Icon name={icon} /></span><h3 className="mt-2 text-lg">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{body}</p></li>)}
          </ul>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-sm border border-border bg-card p-6">
          <p className="max-w-xl text-sm">Memos in demo mode are fixed templates, not an LLM. With your own API key a model summarises the facts; conflicts, dates and urgency stay rule-based.</p>
          <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Try it now</Link>
        </section>
        <p className="text-xs text-muted-foreground">Not legal advice. {FIRM} and every client, party and matter here are fictional. Dates are checked against a fixed sample date ({SAMPLE_TODAY}) and illustrative periods.</p>
      </div>
    </SiteShell>
  );
}
