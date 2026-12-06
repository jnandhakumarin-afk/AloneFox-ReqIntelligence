# ALONE FOX Custom Evaluation Dataset — Annotation Guide

## Purpose
Existing benchmark corpora (`PROMISE`, `FNFC`, `FR_NFR`, `ReqEval`) label functional/non-functional categories or pronoun anaphora, **not** the four ALONE FOX brief-review classes (`Confirmed`, `Unclear`, `Missing`, `Potential Conflict`). This guide defines consistent human annotation rules for `alone_fox_gold_set.json`.

## Schema Columns
- `request_id`: Unique brief identifier (e.g., `AF-01`).
- `original_request`: Full verbatim client brief text.
- `sentence`: Exact sentence from `original_request` (or `null` for `Missing`).
- `requirement_text`: Normalized summary of the finding or decision gap.
- `classification`: One of `Confirmed`, `Unclear`, `Missing`, `Potential Conflict`.
- `evidence`: Verbatim substring from `original_request`, or `"No supporting statement exists in the supplied request."` for `Missing`.
- `explanation`: Why the finding belongs to that class.
- `clarification_question`: Recommended client question (for `Unclear`, `Missing`, `Potential Conflict`; empty string for `Confirmed`).
- `reviewer_status`: `approved` (human-verified gold standard).

## Decision Rules
1. **Confirmed**: Statement specifies an explicit, testable capability, user role, platform, or measurable constraint without relying on undefined subjective adjectives.
2. **Unclear**: Statement is present in the brief but contains subjective terms (`modern`, `fast`, `secure`, `easy payment`), open-ended lists (`etc.`), or unresolved pronouns (`it`, `they`) lacking concrete acceptance criteria.
3. **Missing**: Critical software decision (e.g., authentication method, payment gateway, admin roles, hosting, database, security compliance) absent from the entire brief. Must NEVER be assigned a fabricated quote.
4. **Potential Conflict**: Two statements inside the same brief appear to create scope or architectural tension (e.g., nationwide delivery vs single-state launch; offline-first vs live real-time sync; guest-only vs login-required).

## Inter-Annotator & Consistency Protocol
- Every `evidence` span in `Confirmed`, `Unclear`, and `Potential Conflict` must match verbatim (`indexOf !== -1`) in `original_request`.
- Missing items are evaluated at the **full-brief** level, never sentence-by-sentence in isolation.
- Dual-reviewer reconciliation should be conducted before publishing external benchmark claims; current gold examples are author-curated for reproducible baseline testing.
