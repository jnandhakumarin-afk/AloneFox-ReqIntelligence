# ALONE FOX — Testing & Verification Report

## 1. Automated Backend & Security Suite (`npm test`)
Executed via `node --test tests/*.test.js` after final edits: **5 / 5 test suites passed, 0 failed**.

| Test Suite | Coverage | Observed Result |
| :--- | :--- | :--- |
| **TC 1–4** | Clear, Vague, Missing, and Potential Conflict (`mode: 'fallback'`) | Passed — Extracted explicit requirements, flagged vague words, identified missing areas, flagged India vs Tamil Nadu as `Potential Conflict` |
| **TC 5–6** | Short Request, Empty Input & Invalid Mode validation | Passed — Zero fabricated requirements; invalid inputs rejected with `400` |
| **TC 7** | AI Unavailable Handling, Secret Redaction & Provider Hiding | Passed — Returns honest `503`/`402` error with `silent_switch_performed: false` and `fallback_available: true`; zero provider names or API keys exposed |
| **TC 8** | Live AI Analysis (`mode: 'ai'`) | Passed (`4,800 ms`) — Structured four-way JSON returned with `mode_label: "ALONE FOX AI Analysis"` |
| **TC 9–12, 19–20** | 15-Section Brief, PDF Export (with & without pre-generated brief), JSON Export/Import Validation, All 7 Frontend Routes (`200`), Frontend Provider/Secret Scan | Passed — Valid multi-page `%PDF` generated, JSON import/export validated, zero provider names or secrets in `frontend/` |

## 2. Headless Chrome Browser E2E & Responsive Verification
Executed against live local server using headless Chrome CDP (`1440x900` Desktop, `768x1024` Tablet, `390x844` Mobile across all 6 screens):
- **Viewports Checked:** `18 / 18` (`overflowIssues: []`, zero horizontal overflow on Desktop, Tablet, and Mobile).
- **Console / Page Errors:** `0` console errors, `0` uncaught exceptions.
- **Interactive Workflow Verified:** Example 1 submission -> AI Analysis (`confirmed: 3, unclear: 2, missing: 4, conflicts: 1`) -> Evidence card click (`markCount: 1`) -> Confirm validation persisted across reload -> 15-section Brief rendered -> Project list & Duplicate (`1 -> 2`).

## 3. Dataset & Empirical Evaluation (`npm run preprocess`, `npm run eval`)
- Verified `PROMISE` (969 -> 968), `FNFC` (7,060 -> 6,807), `FR_NFR` (6,117 -> 5,961), `ReqEval` (212 rows / 200 unique sentences).
- Measured `alone_fox_gold_set.json`: Evidence Verification Rate `100%` (`31/31`), Duplicate Finding Rate `5.88%`, Avg Latency `1.83 ms`.
