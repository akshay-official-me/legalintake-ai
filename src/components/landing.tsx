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
/** What the app itself enforces before a memo can be approved, with the sample inquiries each one catches today. */
const GATES: [string, string, (x: (typeof RANKED)[number]) => boolean][] = [
  ["The other side is a current client", "No approval. Decline or ask for more, and escalate to a partner.", (x) => x.r.conflicts.level === "Hard"],
  ["A name needs a second look", "The attorney ticks the match and writes how it was cleared.", (x) => x.r.conflicts.level === "Review"],
  ["There is a limitation or hearing date", "The attorney confirms the dates were checked by a person.", (x) => x.r.conflicts.level !== "Hard" && (x.r.triage.limitation !== null || x.i.hearingDate !== "")],
  ["Facts are missing", "Approval needs a written reason.", (x) => x.r.triage.tier === "Incomplete"],
];
const marksOf = (x: (typeof RANKED)[number]) => ([["limitation", x.r.triage.limitation], ["hearing", x.i.hearingDate]] as const).flatMap(([kind, date]) =>
  date ? [{ kind, date, days: Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${SAMPLE_TODAY}T00:00:00Z`)) / 86_400_000) }] : []);

function Step({ n, title }: { n: number; title: string }) {
  return <h3 className="text-xl"><span aria-hidden className="absolute -left-[15px] top-0 grid h-7 w-7 place-items-center rounded-full bg-foreground text-sm text-background">{n}</span><span className="ml-1">{title}</span></h3>;
}

export function Landing() {
  return (
    <SiteShell name="LegalIntake AI" tagline="Legal intake with attorney approval · portfolio demo" repo="https://github.com/akshay-official-me/legalintake-ai">
      <div className="space-y-14">
        <section aria-labelledby="hero-h">
          <div className="masthead grid items-end gap-6 pb-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <h1 id="hero-h" className="text-[2.6rem] leading-[1.05] sm:text-6xl">Every inquiry triaged before the clock is.</h1>
            <div>
              <p className="text-[15px]">A conflict check against the firm&apos;s list, a deadline estimate with its reasons, and a draft memo. No memo is approved without an attorney. With your own key, the inquiry text goes to that provider when you press Run.</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/signin/" className={`${cta} bg-primary text-primary-foreground`}>Open the live demo<Icon name="chevron" size={14} /></Link>
                <a href="#gates" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">What stops an approval</a>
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

        <section id="gates" aria-labelledby="gates-h" className="scroll-mt-4">
          <h2 id="gates-h" className="!text-3xl">What stops an approval</h2>
          <table className="mt-3 w-full border-t-2 border-foreground text-left text-sm max-sm:block">
            <thead className="max-sm:sr-only"><tr className="border-b border-border text-[13px] text-muted-foreground"><th scope="col" className="py-2 pr-6 font-normal">When</th><th scope="col" className="py-2 pr-6 font-normal">Then</th><th scope="col" className="py-2 font-normal">In the sample inbox today</th></tr></thead>
            <tbody className="max-sm:block">
              {GATES.map(([when, then, hit]) => {
                const who = RANKED.filter(hit).map((x) => x.i.name);
                return (
                  <tr key={when} className="border-b border-border align-top max-sm:block max-sm:py-3">
                    <th scope="row" className="font-display py-3 pr-6 text-lg font-normal leading-snug max-sm:block max-sm:py-0 sm:w-[30%]">{when}</th>
                    <td className="py-3 pr-6 max-sm:block max-sm:py-1">{then}</td>
                    <td className="py-3 text-muted-foreground max-sm:block max-sm:py-0 sm:w-[30%]">{who.join(", ") || "None"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="file-h">
          <h2 id="file-h" className="!text-3xl">One file, start to finish</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-muted-foreground">The most pressing sample inquiry, {TOP.i.name} ({typeLabel(TOP.i.matterType).toLowerCase()}), from the first email to the signature line.</p>
          <ol className="mt-4 border-l-2 border-foreground">
            <li className="relative pb-8 pl-6"><Step n={1} title="The inquiry, in their words" />
              <p className="memo mt-2 max-w-3xl whitespace-pre-wrap break-words !text-lg">{evidenceSegments(TOP.i.description, TOP.i.adverse).map((x, n) => (x.hit ? <mark key={n} className={`evidence ${x.hit === "party" ? "party" : ""}`}>{x.text}</mark> : <span key={n}>{x.text}</span>))}</p></li>
            <li className="relative pb-8 pl-6"><Step n={2} title="Checked against the firm's list and the calendar" />
              <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 text-sm">
                {TOP.r.conflicts.hits.map((h) => <li key={h.entry.name}>{h.party}: {h.reason}</li>)}
                {TOP.r.triage.reasons.map((x) => <li key={x}>{x}</li>)}
              </ul></li>
            <li className="relative pb-8 pl-6"><Step n={3} title="Drafted as a memo" />
              <p className="mt-2 max-w-3xl text-sm">Facts, conflict result, urgency and a suggested next step. In demo mode the text is a fixed template, not an LLM. With your own API key a model summarizes the facts; conflicts, dates and urgency stay rule-based.</p></li>
            <li className="relative pl-6"><Step n={4} title="Held for an attorney" />
              <div className="paper mt-3 max-w-xl px-6 py-5">
                <p className="memo">Approved by</p>
                <p className="mt-6 border-t border-foreground pt-1 text-[13px] text-muted-foreground">Empty until an attorney decides. Nothing is filed or sent.</p>
              </div>
              <Link href="/signin/" className="mt-4 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-4">Open the sample docket and decide it<Icon name="chevron" size={14} /></Link></li>
          </ol>
        </section>
        <p className="text-xs text-muted-foreground">Not legal advice. {FIRM} and every client, party and matter here are fictional. Dates are checked against a fixed sample date ({niceDate(SAMPLE_TODAY)}) and illustrative periods.</p>
      </div>
    </SiteShell>
  );
}
