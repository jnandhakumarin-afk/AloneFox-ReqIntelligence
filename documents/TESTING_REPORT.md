# ALONE FOX — Testing & Verification Report

## 1. Automated Test Suite (`npm test`)
Executed via `node --test tests/*.test.js` after final edits: **6 / 6 test groups passed, 0 failed**.

| Test Case | Coverage | Observed Result |
| :--- | :--- | :--- |
| **TC 1–4** | Clear Request, Vague Request, Missing Info, Potential Conflict (`rule-based`) | Passed — Extracted explicit requirements, flagged `modern`/`fast`/`secure`/`easy payment`, identified missing areas, flagged India vs Tamil Nadu as `Potential Conflict` |
| **TC 5** | Short Request (`Need a fast app.`) | Passed — `0` confirmed requirements invented; flagged ambiguity and missing decisions |
| **TC 6** | Empty Input validation | Passed — Rejected cleanly with clear validation error (`400`) |
| **TC 7** | API Failure, Secret Redaction & No Silent Switching | Passed — Unknown provider returns `400`; Hugging Face `402` error returns `silent_switch_performed: false` and explicit fallback options; secrets redacted |
| **TC 8** | Long Input (120 repeated sentences, ~8,400 chars) | Passed — Processed 120 sentences cleanly without crashing |
| **TC 9–11** | Brief Generation (15 sections), PDF Export (`%PDF`), JSON Export/Import Validation, Static Frontend Assets & Secret Scan | Passed — Valid PDF binary generated, JSON round-trip validated, all 6 HTML pages + CSS/JS served `200`, zero secrets in frontend |

## 2. Live AI Provider Verification
- **Google Gemini (`@google/genai` v3.7.0, `gemini-4-hydrogen`)**: Verified live structured JSON analysis (`22,549 ms`), returning `confirmed`, `unclear`, `missing`, `conflicts`, `area_assessments`, with `store: false`.
- **Adaption AI (`gemma-4-26b-a4b-it`)**: Verified live OpenAI-compatible `/api/v1/chat/completions` (`9,813 ms`), returning structured JSON analysis.
- **Hugging Face Inference (`router.huggingface.co/v1/chat/completions`)**: Verified live error handling when account returns HTTP `402` (credits/PRO required); surfaced to user with explicit fallback controls.

## 3. Dataset & Empirical Evaluation (`npm run preprocess`, `npm run eval`)
- Verified `PROMISE` (969 -> 968 cleaned), `FNFC` (7,060 -> 6,807 cleaned), `FR_NFR` (6,117 -> 5,961 cleaned, 31 missing labels dropped), `ReqEval` (212 rows / 200 unique sentences).
- Measured `ReqEval` baseline: Precision `0.5484`, Recall `0.1491`, F1 `0.2345`, Accuracy `0.4764` (`21 ms`).
- Measured `alone_fox_gold_set.json` (6 briefs): Evidence Verification Rate `100%` (`31/31`), Duplicate Finding Rate `5.88%`, Avg Latency `1.83 ms`.
