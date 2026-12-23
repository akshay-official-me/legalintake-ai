# LegalIntake AI

**Demo project** (portfolio, MIT). An intake-desk agent for a **fictional** law firm, Harlow & Pryce LLP. The firm, its clients, the prospects and the matters are all made up. No real clients, PII or results are behind it. **Not legal advice.**

## What it does
Live: https://legalintake-ai.pages.dev (open the demo, pick a sample role, no password).

**Source:** https://github.com/akshay-official-me/legalintake-ai

- **Landing and one-click sign-in** with three sample roles: partner (admin), attorney, intake paralegal. A first-run guide walks through the main flow.
- **Intake queue** ranked by urgency: search, filters, sort, star, bulk assign and archive, add your own inquiry, CSV export, `j`/`k`/`/` keys.
- **Matter detail**: the inquiry with dates and opposing names highlighted, editable facts, a **conflict check** that cites the list entry behind each match, **urgency** with reasons, basis and confidence, and a traced run (`intake_check` → `conflict_check` → `deadline_triage` → `draft_memo`).
- **Memo draft and attorney gate**: a Hard conflict cannot be approved; a Review conflict needs a tick and a note; dates need a tick. Hand-written memo text is never replaced without asking; if checks change under it, it is kept, flagged and blocks approval until reviewed.
- **History, exports, share links**: matter file as CSV/JSON (spreadsheet-formula-safe), memo as text, printable sheets, and read-only links without names, email or inquiry text.
- **Analytics** and a 90-day docket from the sample data.
- **Rules**: thresholds, illustrative periods, spelling tolerance and the conflicts list, with preview before apply.
- Command palette (Ctrl/⌘K), undo that reverses only its own action, persistence in localStorage, light/dark, 360px layout.
- **Simulated and labeled so**: team, billing, integrations, API keys and the activity log. Role permissions are enforced in the browser only.

## Honest about what is real
| Part | What it is |
|---|---|
| Conflict list | **Sample data**, ten fictional names (editable in your browser). A real check must search the firm's full records. |
| Limitation periods | **Illustrative numbers, not law.** They vary by place and case type. Dates are measured from a fixed sample date (2026-12-01) so the demo is repeatable. |
| Triage and conflicts | Deterministic rules in code in both modes. The model never decides them. |
| Memo, demo mode (default) | A fixed template. The fact summary is an excerpt of the intake text. Not an LLM. |
| Memo, bring your own key | Your OpenAI/Anthropic/Gemini key calls the provider from your browser and writes only the fact summary. The key lives in memory only. **Only mock-tested; never run against a real provider.** The summary is not streamed: it arrives in one piece. The inquiry text is sent to that provider, which real confidential matters would need agreements for. |
| Sign-in, team, billing, integrations | **Simulated.** No accounts, no payments, no connections. |
| "Save" and "send" | There is no server and no email. Approving records the decision in this browser. |
| History and analytics | 18 past matters with made-up decisions and timestamps. Not results from a real firm. |

## Architecture
```mermaid
flowchart LR
  I[Intake] --> C[Conflict check: sample list]
  I --> T[Deadline triage: rules]
  I --> S[Fact summary: excerpt or your LLM]
  C --> M[Memo draft]
  T --> M
  S --> M
  M --> H{Attorney gate}
  H --> F[Matter file: CSV / JSON]
  H --> A[Audit log]
```

## Run it
```bash
export NODE_ENV=development && npm i
npm run dev            # http://localhost:3000
npm run lint && npm test && npm run build && npm run e2e
```
Static export: the site is `out/`. Screenshots for the design review are in `docs/design-review/`.

## Limits
- Name matching is simple (normalisation, edit distance, shared words). It will miss aliases, maiden names and group structures, and may flag unrelated look-alikes.
- Triage knows six matter types and six illustrative periods. It does not know jurisdictions, tolling, discovery rules or court calendars.
- Live mode is mock-tested only. Firefox, WebKit and Lighthouse were not run.

## Post-deploy check
After every deploy, confirm the security headers are served (replace `<host>`):
```bash
curl -sI https://<host>/ | grep -iE "^HTTP|content-security-policy|x-frame-options|x-content-type-options"
```
Expect HTTP 200 and all three headers; retry once on a 5xx.

## License
MIT. Built by [Akshay Kumar](https://akshay.ceo/), available for freelance AI and full-stack work. Case study: [akshay.ceo/works/legalintake-ai](https://akshay.ceo/works/legalintake-ai/).

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/legalintake-ai/actions). If all pass, the build is deployed to https://legalintake-ai.pages.dev (Cloudflare Pages).
