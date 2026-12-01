# LegalIntake AI

**Demo project** (portfolio, MIT). An intake-desk agent for a **fictional** law firm, Harlow & Pryce LLP. The firm, its clients, the prospects and the matters are all made up. No real clients, PII or results are behind it. **Not legal advice.**

## What it does
- Six sample enquiries plus your own, each with a structured intake (matter type, key date, opposing party, optional hearing date, safety flag, description).
- **Conflict check** against a sample list of ten fictional names (current clients, former clients, parties the firm is adverse to). Names are normalised and matched exactly, by near spelling (up to 2 edits) or shared words. A current client on the other side is a *Hard* conflict; a former client is *Review*.
- **Urgency triage** with a reason for every outcome: an illustrative period per matter type is added to the key date; 14 days or fewer is Critical, 60 or fewer Urgent. A hearing within 14 days is Critical, a safety flag is Critical, a missing date is Incomplete.
- A visible agent trace: `intake_check` → `conflict_check` → `deadline_triage` → `draft_memo`, each labelled with its source.
- A **memo draft** the attorney can edit, and an **attorney approval gate**: a Hard conflict cannot be saved; a Review conflict needs a confirmation and a note; any date needs a tick that the attorney verified it. Declining and requesting more information are always available.
- A matter file with **CSV and JSON export** (spreadsheet-formula-safe) and per-memo text download, plus an audit log (browser localStorage only).
- Light and dark, 360px layout, axe 0 violations in tests.

## Honest about what is real
| Part | What it is |
|---|---|
| Conflict list | **Sample data**, ten fictional names. A real check must search the firm's full records. |
| Limitation periods | **Illustrative numbers, not law.** They vary by place and case type. Dates are measured from a fixed sample date (2026-12-01) so the demo is repeatable. |
| Triage and conflicts | Deterministic rules in code in both modes. The model never decides them. |
| Memo, demo mode (default) | A fixed template. The fact summary is an excerpt of the intake text. Not an LLM. |
| Memo, bring your own key | Your OpenAI/Anthropic/Gemini key calls the provider from your browser and writes only the fact summary. The key lives in memory only. **Only mock-tested; never run against a real provider.** The enquiry text is sent to that provider, which real confidential matters would need agreements for. |
| "Save" and "send" | There is no server and no email. Approving records the decision in this browser. |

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
MIT. Built by Akshay Kumar, available for freelance AI and full-stack work.
