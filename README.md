# ALONE FOX 🦊 — AI-Powered Brief Review & Requirement Clarification Tool

> **From Vague Ideas to Clear Requirements.**

ALONE FOX is a full-stack, research-driven, human-in-the-loop web application that converts vague, incomplete, or conflicting client project descriptions into structured, evidence-linked software requirements, prioritized clarification questions, and an editable 15-section Project Brief.

---

## Core Capabilities

- **Four-Way Requirement Review:** Classifies findings into **Confirmed**, **Unclear**, **Missing Decisions**, and **Potential Conflicts**.
- **Evidence-Linked Analysis:** Maps every non-missing finding back to exact sentence and character offsets in the immutable original client request. Missing decisions are explicitly marked *"No supporting statement exists in the supplied request."*
- **Multi-Mode AI & Deterministic Fallback:** Internally configured backend AI analysis with explicit **Rule-Based Fallback Mode** (deterministic local NLP)—never silently switching providers or exposing provider selection controls to end users.
- **Smart Clarification Question Generator:** Deduplicates and prioritizes questions (`Critical`, `High Priority`, `Medium Priority`, `Low Priority`).
- **13-Area Completeness Checker:** Evaluates project coverage with a transparently documented indicative heuristic score.
- **Human-in-the-Loop Validation:** Confirm, Edit, Reclassify, Reject/Restore, or Add Custom Requirements while preserving original AI outputs.
- **Editable 15-Section Project Brief & Export:** Edit sections, add/delete custom sections, save locally, and export formatted **PDF** (`pdfkit`) or **JSON** reports.
- **Guest-Mode Storage:** Stores projects locally in browser `LocalStorage` with JSON import/export support.

---

## Tech Stack

- **Frontend:** HTML5, CSS3 (Unified Full Dark Theme — `#080B14` / `#111827` layered navy with `#6366F1` / `#8B5CF6` accents), Vanilla JavaScript
- **Backend:** Node.js, Express.js, Helmet, CORS, `express-rate-limit`, `pdfkit`
- **AI & NLP:** `@google/genai` (v3.7.0), Adaption AI REST API, Hugging Face Router API, deterministic RE heuristics

---

## Installation & Local Setup

```bash
git clone https://github.com/NK-coder-22/alone-fox-brief-review-tool.git
cd alone-fox-brief-review-tool
npm install
cp .env.example .env
```

Edit `.env` with your backend API keys (never expose credentials in frontend code or commit `.env`):

```env
PORT=3000
AI_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
HF_API_TOKEN=your_huggingface_token_here
ADAPTION_API_KEY=your_adaption_api_key_here
ADAPTION_MODEL=gemma-4-26b-a4b-it
PROVIDER_TIMEOUT_MS=50000
```

Start the server:

```bash
npm start
```

Open `http://localhost:3000` in your browser.

---

## Scripts

- `npm start` — Start Express server on configured `PORT` (default `3000`)
- `npm test` — Run backend unit & HTTP integration tests (`node --test`)
- `npm run preprocess` — Deduplicate and clean raw datasets into `datasets/cleaned/`
- `npm run eval` — Run empirical evaluation on `ReqEval` and `datasets/custom_eval/alone_fox_gold_set.json`

---

## Datasets & Licenses

Original datasets in `datasets/` are preserved unmodified:
- **PROMISE** (`datasets/PROMISE/PROMISE.csv`, 969 rows) & reference ARFF (`CC BY-SA 3.0`)
- **FNFC** (`datasets/FNFC/FNFC_utf8.csv`, 7,060 rows)
- **FR_NFR** (`datasets/FR_NFR/FR_NFR_Dataset.csv`, 6,117 rows; Mendeley DOI `10.17632/4ysx9fyzv4.1`)
- **ReqEval** (`datasets/ReqEval/`, 212 pronoun rows across 200 sentences; `CC BY 4.0`)
- **Custom Gold Set** (`datasets/custom_eval/alone_fox_gold_set.json` + `ANNOTATION_GUIDE.md`)

See [`research/dataset_review.md`](research/dataset_review.md), [`research/literature_review.md`](research/literature_review.md), and [`research/novelty_comparison.md`](research/novelty_comparison.md) for full academic citations and measured evaluation metrics.

---

## Known Limitations

- Existing FR/NFR and pronoun-anaphora datasets do not provide ground-truth labels for whole-brief Missing Decisions or Potential Conflicts.
- Completeness percentage is an **indicative heuristic score** across 13 checklist areas and is not a scientifically validated metric.
- Hugging Face Inference Providers returns HTTP `402` unless the configured token's account has active Inference Providers credits or a PRO subscription; ALONE FOX surfaces this error explicitly with fallback options to Gemini, Adaption AI, or Rule-Based Local NLP.
- Guest-mode projects persist in browser `LocalStorage` only; clearing browser data deletes local projects unless exported as JSON or PDF.
- No public cloud deployment URL is claimed unless explicitly deployed and verified.
