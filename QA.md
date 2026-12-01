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
