# PROGRESS: legalintake-ai
Design pass (6 Dec 2026 IST, after strict design audit 6.5): masthead + register tabs (no sidebar); home is a 90-day docket (docket-board.tsx); matter is a three-column case file with a typeset memo (Edit memo for the textarea); Libre Caslon Text + Source Sans 3; filters in one panel; landing shows the docket. Not yet re-scored by QA.
Done (2 Dec 2026): upgraded to the multi-page product bar: landing, demo sign-in with roles, onboarding, queue (search/filter/bulk), matter detail with attorney gate, history/exports/share links, analytics, rules + conflicts list, simulated team/billing/integrations/activity, command palette, persistence. Live: https://legalintake-ai.pages.dev
Gates: lint, tsc, unit tests, build, e2e + axe (light/dark, 1280/360) green. Screenshots: docs/design-review/{landing,overview,matter}-*.
Research: research/COMPETITORS.md (markets outside India).
Decisions: state is localStorage "legalintake:v2" (v1 removed); all changes go through lib/actions.ts (role checks); hand-written memo = memo differs from run.memo, never replaced without agreement; stale memo blocks approval; undo reverts only its own keys; rules/limitation periods are illustrative, not law.
QA round 2 (2 Dec): all 15 defects on 47cd6af addressed (now 66 unit tests, 30 browser + axe tests). #8: UI/UX and review quotes added, evidence thin. #14: not streamed, stated in app and README.
#15 (hydration #418 on live /): landing made a client component; live loads 3/120 failed before, 0/250 after. Root cause not confirmed.
QA round 3: archived matters take no decision (restore re-checks); undo of a reopen cannot revive a decision on changed checks; an opposing party with no letters or digits is Review "could not be checked" (applies when checks next run).
Next: nothing blocking; the QA low on 35b7e87 (damaged conflicts.unchecked) is fixed: such a matter is dropped like other damaged rows. 67 unit, 31 browser + axe.
QA (2 Dec): fba467c PASS live, Chromium + Firefox; 2 pre-existing lows at top of QA.md.
Unverified: BYOK against a real provider (mock only), WebKit, Lighthouse, screen readers, real phone.
Verified (5 Dec 2026 UTC): redesign live and matches the local build's markup; tests green locally; /data/brand/demo-screens retaken from live. Design QA re-score pending.
Design QA 7.6 fixes (6 Dec UTC): hearing leads when sooner (lib/dates.ts), one date format, pinned decision bar + Actions menu below lg/sm, charts drawn at real width, gridlines clear of labels. State key v3.
Verified live (6 Dec IST): Design QA fixes deployed and checked in Chromium at 1280/360; demo screens retaken. QA re-score pending.
Design QA 7 Dec (7.9) fixes: all 5 items, 4ab8fbc, deployed and checked live in Chromium 1280/360 light/dark. Also US spelling (inquiry), state key v4. Gates: 68 unit, 33 e2e + axe. QA re-score pending.
Design QA round 2 (7 Dec, 7.9): all 5 items, a8c0d00, CI deploy success, checked live 1280/360 light/dark. State key v5; decision.memo = finalMemo (no DRAFT title); desktop actions live in the pinned bar. 69 unit, 34 e2e+axe. Last fix round; QA re-score pending.
- 7 Dec: sample decision times can no longer be after the demo now (H-18); state key v6.
- 7 Dec: same preventive dark-mode fix as SupportPilot (theme script in <body>, ThemeKeeper); e2e serves with public/_headers.
