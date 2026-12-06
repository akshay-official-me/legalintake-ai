"use client";
import { niceDate } from "@/lib/dates";
import Link from "next/link";
import { SiteShell } from "@/components/kit/site-shell";
import { Icon } from "@/components/kit/icons";
import { DocketHead, Line, cols, tierColour } from "@/components/app/docket-board";
import { FIRM, INTAKES, SAMPLE_TODAY } from "@/lib/data";
import { demoRun } from "@/lib/agent";
import { evidenceSegments } from "@/lib/evidence";
import { TIER_RANK, typeLabel } from "@/lib/queue";

// Ranked by the same rules the app runs, so the page never shows a result that no matter has.
const RANKED = INTAKES.map((i) => ({ i, r: demoRun(i) })).sort((a, b) => TIER_RANK[b.r.triage.tier] - TIER_RANK[a.r.triage.tier] || (a.r.triage.daysLeft ?? 9e9) - (b.r.triage.daysLeft ?? 9e9));
const TOP = RANKED[0];
const cta = "inline-flex min-h-11 items-center justify-center gap-2 rounded-sm px-5 text-sm font-semibold";
const FEATURES = [
  ["A queue ordered by urgency", "Search, filter, assign and archive in bulk. Each enquiry carries the reasons for its urgency."],
  ["A conflict check that cites its entry", "Exact and near-spelling matches against a sample list, with the entry that caused each hit."],
  ["An attorney gate", "Hard conflicts cannot be approved. Review hits need a tick and a note. Dates must be verified by a person."],
  ["Your words are not overwritten", "Memos are editable. If the checks change later, your text is kept and flagged."],
  ["A file you can take away", "Matter file as CSV or JSON, memo as text, printable sheets and name-free share links."],
  ["Honest about what is simulated", "Nothing is sent or filed. Team, billing, integrations and activity are labelled simulated."],
];
const marksOf = (x: (typeof RANKED)[number]) => ([["limitation", x.r.triage.limitation], ["hearing", x.i.hearingDate]] as const).flatMap(([kind, date]) =>
  date ? [{ kind, date, days: Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${SAMPLE_TODAY}T00:00:00Z`)) / 86_400_000) }] : []);

export function Landing() {
  return (
    <SiteShell name="LegalIntake AI" tagline="Legal intake with attorney approval · portfolio demo" repo="https://github.com/akshay-official-me/legalintake-ai">
      <div className="space-y-14">
        <section aria-labelledby="hero-h">
          <div className="masthead grid items-end gap-6 pb-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <h1 id="hero-h" className="text-[2.6rem] leading-[1.05] sm:text-6xl">Every enquiry triaged <em className="text-primary">before the clock is.</em></h1>
            <div>
              <p className="text-[15px]">A conflict check against the firm&apos;s list, a deadline estimate with its reasons, and a draft memo. No memo is approved without an attorney. With your own key, the enquiry text goes to that provider when you press Run.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Open the live demo<Icon name="chevron" size={14} /></Link>
                <a href="#how" className={`${cta} border border-border bg-card`}>See how it works</a>
              </div>
            </div>
          </div>
          <div className="mt-5 border border-border bg-card px-3 pt-4 sm:px-5">
            <p className="mb-3 text-[13px] text-muted-foreground">This morning&apos;s sample docket at {FIRM} (fictional), ordered by urgency by the same rules the app runs.</p>
            <DocketHead today={SAMPLE_TODAY} side="Urgency" />
            <ol className="divide-y divide-border" aria-label="Sample matters by urgency">
              {RANKED.slice(0, 5).map((x) => (
                <li key={x.i.id} className={`${cols} items-center py-2.5`}>
                  <span className="min-w-0"><span className="font-display block break-words text-[1.05rem] leading-snug">{x.i.name}</span><span className="block break-words text-[13px] text-muted-foreground">{typeLabel(x.i.matterType)}</span></span>
                  <Line r={{ m: { run: x.r }, marks: marksOf(x) }} today={SAMPLE_TODAY} />
                  <span className="text-sm font-semibold" style={{ color: tierColour(x.r.triage.tier) }}>{x.r.triage.tier}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="grid scroll-mt-4 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div>
            <h2 id="how-h" className="!text-3xl">The evidence stays in view</h2>
            <p className="mt-2 max-w-md text-[15px] text-muted-foreground">This is the most pressing sample enquiry. Dates and opposing-party names are marked in the prospect&apos;s own words, next to the reasons the rules gave.</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{TOP.r.triage.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <figure className="paper min-w-0 px-6 py-7 sm:px-10">
            <figcaption className="text-[13px] text-muted-foreground">{TOP.i.name} · {typeLabel(TOP.i.matterType)} · {TOP.r.triage.tier} · sample</figcaption>
            <p className="memo mt-3 whitespace-pre-wrap break-words !text-lg">{evidenceSegments(TOP.i.description, TOP.i.adverse).map((x, n) => (x.hit ? <mark key={n} className={`evidence ${x.hit === "party" ? "party" : ""}`}>{x.text}</mark> : <span key={n}>{x.text}</span>))}</p>
          </figure>
        </section>

        <section aria-labelledby="what-h">
          <h2 id="what-h" className="masthead pb-2 !text-3xl">How the desk behaves</h2>
          <ol className="mt-2 gap-x-12 md:columns-2">
            {FEATURES.map(([title, body], i) => <li key={title} className="grid break-inside-avoid grid-cols-[3rem_1fr] border-b border-border py-4"><span className="font-display text-xl text-primary">§{i + 1}</span><span><h3 className="text-lg">{title}</h3><span className="mt-1 block text-sm text-muted-foreground">{body}</span></span></li>)}
          </ol>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-sm">Memos in demo mode are fixed templates, not an LLM. With your own API key a model summarises the facts; conflicts, dates and urgency stay rule-based.</p>
          <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Try it now</Link>
        </section>
        <p className="text-xs text-muted-foreground">Not legal advice. {FIRM} and every client, party and matter here are fictional. Dates are checked against a fixed sample date ({niceDate(SAMPLE_TODAY)}) and illustrative periods.</p>
      </div>
    </SiteShell>
  );
}
