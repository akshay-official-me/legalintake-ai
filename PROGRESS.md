# PROGRESS: legalintake-ai
Done (2 Dec 2026): upgraded to the multi-page product bar: landing, demo sign-in with roles, onboarding, queue (search/filter/bulk), matter detail with attorney gate, history/exports/share links, analytics, rules + conflicts list, simulated team/billing/integrations/activity, command palette, persistence. Live: https://legalintake-ai.pages.dev
Gates: lint, tsc, unit tests, build, e2e + axe (light/dark, 1280/360) green. Screenshots: docs/design-review/{landing,overview,matter}-*.
Research: research/COMPETITORS.md (markets outside India).
Decisions: state is localStorage "legalintake:v2" (v1 removed); all changes go through lib/actions.ts (role checks); hand-written memo = memo differs from run.memo, never replaced without agreement; stale memo blocks approval; undo reverts only its own keys; rules/limitation periods are illustrative, not law.
Next: developer fixes QA.md (2 Dec): FAIL on 47cd6af, blockers 1-3 (restore/reopen skip re-check, 9th party ignored, stale model dialog), then 4-15; QA re-test.
Blockers: QA 1-3. Unverified: BYOK against a real provider (mock only), Firefox/WebKit, Lighthouse, screen readers.
