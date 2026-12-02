# QA: LegalIntake AI, fix fba467c, live https://legalintake-ai.pages.dev (QA & Security Engineer, 2 Dec 2026 IST)

## Verdict: PASS (the damaged unchecked-names fix; no regression found)
Design review: no generic AI look: **PASS** (carried over; no visual change in this commit, no new screenshots)

- Live, `run.conflicts.unchecked` on matter S-01 set to string, number, object, `[1]`, null, true: no error screen; that matter shows "Matter not found", queue and overview work, no page errors. `[]` loads normally.
- Clean clone: lint, tsc, 67/67 unit, build, `npm audit` 0; live JS chunks match the local build (12/12).
- Repo browser + axe tests against live, Chromium + Firefox: 57 passed, 4 skipped, 1 harness failure (Firefox rejects the test's clipboard permission call; "share link" passes on Firefox with that line removed). Optional fix: grant it on Chromium only (`e2e/app.spec.ts:255`).

## Open, pre-existing, not caused by this fix (LOW)
1. Set `clockOrigin` to `-1e18` in localStorage `legalintake:v2`: pages load, but writes fail with "Invalid time value" and no message (reproduced: Archive on S-01 adds nothing). Settings, "Reset demo data" recovers. Fix: in `parseState` accept it only between 0 and `Date.now()`, else 0.
2. From code, not run: a rejected matter is hidden, and the next save drops it for good, including any hand-written memo, with no backup. Fix: keep a copy of the raw saved data when a row is rejected, and say so on screen.

## Unverified
Own AI key against a real provider; WebKit/Safari; Lighthouse (not rerun here); screen readers; real phone; print.

---

# Earlier report

# QA: LegalIntake AI, live 35b7e87 (QA & Security Engineer, 2 Dec 2026)

## Verdict: PASS. This replaces the a686c84 FAIL below.
Design review: no generic AI look: **PASS** (carried over from a686c84; only an archived notice and an unchecked-name line changed, no new screenshots)

## Checked on live
- Archived-matter approval: **fixed**. Approve, Ask for more information and Decline are all disabled with a notice, also after reload; archiving in a second tab disables them and clears the date tick. Restore re-checks (Hard, approval blocked).
- Other routes: Undo of Reopen restores the approval only when nothing changed; after a new conflict rule (archived or not) it leaves the matter undecided. Undo of Restore returns it to archived, gate disabled. Queue bulk bar and command palette offer no approve action.
- "???" opposing party: **fixed**. "???" and "...; ---" give Review "could not be checked" (shown after reload, approval needs the tick); with a listed current client alongside it stays Hard.
- Gates on a clean clone: lint, tsc, 66/66 unit, build, npm audit 0. Live browser tests 30/30, including axe.

## Minor (not blocking)
- Low: hand-damaged saved data where the new `conflicts.unchecked` field is not a list shows the "Something went wrong" screen. Needs edited browser storage. Fix: `src/lib/db.ts` run validator (line ~58), require `unchecked` to be absent or a list of strings.

## Unverified
Local browser tests not run this round (live only). Recovery from the damaged-data screen not tried. Real AI provider (mock only before), Firefox/Safari, real phone, Lighthouse, screen readers, full keyboard-only pass, print/PDF. Items already passed on a686c84 were not repeated by hand.

---

# Earlier report: live a686c84 (QA & Security Engineer, 2 Dec 2026)

## Verdict: FAIL (1 blocker). This replaces the 47cd6af FAIL below.
Design review: no generic AI look: **PASS**

## Blocker
1. **An archived matter can be approved on out-of-date checks.** Part of old blocker 1; I missed this route at 47cd6af. Archive S-01, add "Gannet Freight Services" as current client in Rules and apply, open S-01 while still archived: it shows Clear, "Approve memo" is enabled and saves `approved`. Restore afterwards keeps the Clear approval. The same rule on an unarchived S-01 gives Hard.
   Fix: `src/lib/actions.ts` `decide`: refuse decisions (at least `approved`) on archived matters ("Restore it first", which re-checks), and disable the gate in `src/components/app/pages/matter.tsx`. Add unit + e2e.

## Minor (not blocking)
- Low: an opposing party made only of punctuation ("???") is reported Clear, and cannot be added to the conflicts list. Fix: `src/lib/conflicts.ts`, return Review "could not be checked" when a party normalises to nothing.

## Previous 15 on live
| # | Result |
|---|---|
| 1 | **Partly fixed**: Restore, Reopen and Undo of a decision now re-check (hand-written memo kept, flagged stale). Archived-matter approval still open (blocker above) |
| 2 | Fixed: 9th and 15th party that is a current client give Hard |
| 3 | Fixed (mocked): rule applied while waiting, with the result dialog open, and with the pre-send dialog; newer Hard stays |
| 4 | Fixed: logged on send, kept after cancel and 401, logged after confirm |
| 5 | Fixed: new landing copy live, old claim gone |
| 6 | Fixed: 360 and 1280, light and dark, no missing notice or overflow on landing and app routes checked (sign-in says "none of it is legal advice") |
| 7 | Fixed: Cyrillic and Japanese names match once listed |
| 8 | Accepted, non-blocking: UI/UX table (text only, disclosed) and 4 App Store quotes; all 4 quote fragments found on the cited pages; thinness and refused review sites disclosed |
| 9 | Fixed: switching to Demo stops the run, nothing applied |
| 10 | Fixed: "No usable breach date" |
| 11 | Fixed: after Undo the other-tab-edited matter returns to Clear, text kept, flagged stale |
| 12 | Fixed: ticks cleared after Reopen |
| 13 | Fixed: S-06 needs a note to approve |
| 14 | Resolved by disclosure: "not streamed" on screen and in README |
| 15 | Not reproduced: 0 errors in 120 live loads of `/`. Root cause unconfirmed |

## Regression
Clean clone of a686c84: install, lint, tsc, build, 63/63 unit, npm audit 0. Browser tests 29/29 local and 29/29 live, including axe at 360/1280 light and dark. Security headers present, live chunk names match the local build, no key-like strings or .env in git. Screenshots: `docs/design-review/qa3-*.png` (3 viewed for design review).

## Unverified
Real AI provider (mocked OpenAI path only), Firefox/Safari, real phone, Lighthouse, screen readers, full keyboard-only pass, print/PDF, bulk restore by hand (my probe's selector failed; same function as single restore), ticks after Undo of an approval, App Store quote dates.

---

# Earlier report: live 47cd6af (QA & Security Engineer, 2 Dec 2026)

## Verdict: FAIL (3 blockers). This replaces the 06a5a92 PASS below.
Design review: no generic AI look: **PASS**

## Blockers (all reproduced on https://legalintake-ai.pages.dev)
1. **Hard-conflict gate bypassed by Restore or Reopen.** Archive S-01 (or "Ask for more information"), add "Gannet Freight Services" as a current client in Rules and apply, then Restore (or Reopen decision). S-01 still shows Clear, "Approve memo" works and saves `approved`. The same rule on an untouched S-01 gives Hard with approval blocked.
   Fix: `src/lib/actions.ts`, re-run checks with current rules in `reopen()` and `setArchived(false)` (keep hand-written memo, flag stale). Add e2e for both.
2. **Only the first 8 opposing parties are checked.** New enquiry with `Aa; Bb; Cc; Dd; Ee; Ff; Gg; Hh; Orchard & Vale Foods` (9th is a current client) gives **Clear**.
   Fix: `src/lib/conflicts.ts` `splitParties`, drop `.slice(0, 8)`, or reject more than 8 in `validateIntake` with a message.
3. **An old model result can overwrite a newer Hard conflict.** Own key (mocked): run on S-01, type in the memo while waiting; with "Replace your edited memo?" open, apply the Gannet rule in a second tab; press Replace. Result goes Hard + stale -> Clear, stale flag gone, approval enabled.
   Fix: `src/components/app/pages/matter.tsx` `LiveRun`, store the `sent` facts in `ask` and compare again in `replace()`; on mismatch keep the matter and say "run it again". Best also enforce in `applyRun`.

## Other defects (fix in the same pass)
| # | Severity | Defect | File and suggested fix |
|---|---|---|---|
| 4 | Medium | Activity log has no "enquiry sent to provider" entry when the result goes through the confirm dialog, the provider returns 401, or the run is cancelled, although the request had been started | `matter.tsx` `go()`: log when the request is sent |
| 5 | Medium | "Nothing is saved or sent until one approves" is false: enquiries and drafts are saved in the browser, and with own key the enquiry goes to the provider before approval | `landing.tsx` (and similar line in `overview.tsx`): e.g. "No memo is approved without an attorney. With your own key, the enquiry text is sent to that provider when you press Run." |
| 6 | Medium | At 360px, app pages show no "not legal advice" on screen (it sits in the hidden sidebar / drawer); queue, matter, history, rules and others also show no "fictional" outside memo text | `shell.tsx`: add a one-line footer in `main` below `lg` |
| 7 | Medium | Opposing party in a non-Latin script ("ООО Ромашка") is reported **Clear** although it normalises to nothing; adding it to the conflicts list is refused with "Enter a name of up to 80 characters" | `conflicts.ts` `normalise`: keep Unicode letters (`\p{L}\p{N}`), or return Review "could not be checked" |
| 8 | Medium | Competitor research lacks required UI/UX patterns and user praise/complaints (PRODUCT-UPGRADE step 1). The gap on reviews is disclosed | `research/COMPETITORS.md`: add a UI/UX column from public pages; add praise/complaints from a readable public source with links, or get Tech Lead to waive |
| 9 | Low | Switching to Demo mode during a model run does not stop it; the model memo is still applied | `matter.tsx`: abort `ctl` when `ai.mode` leaves `byok` |
| 10 | Low | Copy: "No usable breach date date, so no limitation date can be estimated" | `src/lib/triage.ts:38`: drop the second "date" when the anchor already ends with it |
| 11 | Low | Undo of a rules change skips a matter edited meanwhile: rules revert, that matter keeps the Hard result, no message | `actions.ts` `undoChange`: re-check skipped matters (memo kept, stale) or say which were left |
| 12 | Low | Review tick and "dates verified" tick stay ticked after approve then Reopen | `matter.tsx` `Gate`: clear both on reopen |
| 13 | Low | An Incomplete matter (S-06) can still be approved (carried over from 06a5a92) | require a note or block in `validateApproval` |
| 14 | Low | Own-model summary is not streamed (product bar asks for streaming) | use `streamChat` in `src/lib/llm.ts`, or state that it is not streamed |
| 15 | Low | Intermittent React hydration error #418 on live `/` (about 2 to 4 per 30-40 loads); 0/40 on a local build; page still renders. Cause not found | reproduce with a dev-mode or source-mapped build of `landing.tsx` |

## Passed
- Clean clone: install, build (static), lint, typecheck, 56/56 unit tests, `npm audit` 0. Playwright 23/23 local and 23/23 live (includes axe, light/dark, 360/1280).
- Live security headers and CSP present; unknown path 404; live JS chunk names match the local build (landing, matter, sign-in). No key-like strings or .env in tracked files or history.
- Own key (mock): not found in localStorage, sessionStorage or cookies; sign-out and reset clear it (e2e). Only external request seen was the mocked provider call.
- Markup in names, party, description and model reply did not execute; CSV matter file neutralises a formula name; share page has no inputs, stores nothing, payload has no name, email or enquiry text, bad links do not crash.
- Roles: paralegal cannot approve; non-admins cannot apply rules, invite, connect, create keys or reset. Hard conflict blocked on a fresh matter; Review and date ticks enforced.
- Hand-written memo survives reload and rules apply (marked stale). Reset asks first; Cancel keeps data. 18 kinds of damaged saved data: no error screen.
- Onboarding, sign-out and signed-out deep link, queue search/filter/bulk assign/archive/undo, `/` `j` Enter, command palette, queue and daily CSV, History CSV/JSON, missing-matter state, simulated pages labelled (billing, integrations, team, activity), demo API key secret not saved.
- No horizontal overflow on any route at 360 or 1280.
- Competitors: 4 real products; MyCase prices and 10-day trial, and Clio Grow conflict wording, match their public pages today.

## Design review (docs/design-review/qa2-{landing,queue,matter}-{1280,360}-{light,dark}.png)
PASS. Identity: ledger-blue, serif headings with mono data labels, fits a law intake desk; not a default kit look. Type and spacing: consistent scale and grid, dark theme is designed. Empty states: present with next action (code and missing-matter view). Motion: restrained (not judged frame by frame). Copy: specific, fictional firm; see defects 5, 6, 10. Nit: names and types truncate in the landing chart and queue rows at 360.

## Unverified
Real AI provider (mock only; only the OpenAI path exercised), Firefox/Safari, real phone, Lighthouse, screen readers, full keyboard-only walkthrough, print/PDF output, Lead Docket and Intaker claims line by line.

---

# Earlier report (06a5a92, superseded)

# QA: legalintake-ai 06a5a92 (live https://legalintake-ai.pages.dev)
Reviewer: QA Engineer 2, 1 Dec 2026. **Verdict: PASS** (functional, security, design). No blocking fixes.

## Clean clone and gates
- Fresh clone: `npm ci` ok, `npm audit --omit=dev` 0 vulnerabilities, lint clean, 40 unit tests pass, `next build` ok (static export).
- Repo e2e on the clean build: 14/14 (10 app + 4 axe). Same suite against live: 10/10 app, 4/4 axe (light/dark x 1280/360, all tabs, 0 violations). Note: `e2e/a11y.spec.ts` hard-codes `http://localhost:4421`, so I pointed my copy at live.

## Headers (3 curls, all 200, identical)
CSP present: `default-src 'self'`, connect-src only self + api.openai.com, api.anthropic.com, generativelanguage.googleapis.com, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'none'`. Also nosniff, X-Frame-Options DENY, strict-origin-when-cross-origin. No 522.

## Own probes on live
- Attorney gate: hard conflict (exact, `PENHALLOW  LOGISTICS, LTD.`, typo `penhalow logistics`, `Penhallow Logistics Limited`) is never saveable, even with every tick and a note; decline works and Reopen works. Review conflict needs the conflict tick and a note; dates need the verified tick; attorney name required (e2e).
- CSV: client `=HYPERLINK("http://evil.test","x")` exported as `'=HYPERLINK(...)` and attorney `+cmd|...` as `'+cmd|...`; JSON export also downloads. Only approved matters are exported.
- XSS (`<img onerror>`, `<script>`) renders as text, 0 dialogs, 0 injected img.
- Console: 0 errors/warnings, no #418. Network: 0 external requests in demo mode.
- BYOK: typed key not in localStorage, sessionStorage or cookies, also after reload. Only storage key: `legalintake:v1` (+ `theme`).
- Demo honestly labelled ("rules and template, not an LLM", "Not legal advice", fictional firm, fixed sample date 2026-12-01).
- 360px: no horizontal overflow, one-line logo, 44px targets and detail jump covered by e2e (pass on live).

## Design review: no generic AI look: PASS
Screenshots (mine): docs/design-review/qa-{1-landing,1b-landing-full,2-hard-conflict,3-matter-file,4-audit}-{1280,360}-{light,dark}.png.
- Identity: cool chancery white and cobalt, Young Serif display ("Every enquiry triaged before the clock is."), Figtree body, Red Hat Mono labels. Hero is a blueprint grid with a ranked urgency bars card fed by the real sample data (8, 76, 19, 148, 999+, n/a days), ruled memo sheet. Specific copy (Harlow & Pryce LLP, Orchard & Vale Foods, HP-25-0302), no emoji icons, no lorem.
- Dark theme is designed (ink navy, cobalt/pink/amber badges), not inverted; badges and 360 layout read well.
- Sibling comparison: docuchat burgundy/warm grey, supportpilot forest/cream, invoicedesk deep teal/pale green-grey, insightboard navy/lime, flowpilot dark green/vermilion, leadlens graphite/lime/porcelain. legalintake is the only cobalt, blueprint-grid demo with Young Serif/Figtree/Red Hat Mono; no font overlap. Closest in mood: insightboard (navy) and leadlens (cool paper), but different hue, hero and type. Not a sibling.

## Nits (non-blocking)
1. An "Incomplete" matter (no dates, e.g. a new intake with no deadline text) can be approved and saved to the matter file after the attorney signs. Consider requiring "Request more information" for Incomplete, or an explicit tick.
2. `e2e/a11y.spec.ts` hard-codes localhost:4421; use baseURL from config so the suite can target live.
3. Screenshot pairs: 360 landing is long (full-page shots included).

## Not verified
Real BYOK call to a provider; Firefox/WebKit; Lighthouse; reduced-motion; keyboard-only walkthrough beyond axe; the Sample dates logic beyond the e2e cases.
