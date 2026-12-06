# ALONE FOX Methodology & Architecture

## 1. End-to-End Pipeline
1. **Input Validation & Preservation (`validation.js`)**: Validates length (5 to 25,000 characters) and preserves `original_request` verbatim without rewriting client language.
2. **Sentence & Offset Segmentation (`sentenceProcessor.js`)**: Splits the request into sentence spans (`S1`, `S2`, ...) with exact `[start, end]` character offsets.
3. **Provider Selection (`aiProviderManager.js`)**: Executes the user-selected provider (`gemini`, `adaption`, `huggingface`, or `rule-based`). Never silently switches providers upon failure; returns structured fallback choices.
4. **Four-Way Extraction & Classification**:
   - **Confirmed Requirements**: Explicitly stated, actionable statements.
   - **Unclear Requirements**: Subjective terms, unbounded lists, or ambiguous references.
   - **Missing Decisions**: Unaddressed areas among 13 software project dimensions, explicitly marked `"No supporting statement exists in the supplied request."`
   - **Potential Conflicts**: Co-occurring statements creating scope or architectural tension, conservatively labeled `"Potential Conflict"`.
5. **Evidence Verification (`evidenceMapper.js`)**: Matches every quote against `original_request` (exact -> case-insensitive -> token-overlap sentence match) and records `verified: true/false`.
6. **Clarification Questions & Completeness (`questionGenerator.js`, `completenessChecker.js`)**: Deduplicates and prioritizes client questions (`Critical`, `High Priority`, `Medium Priority`, `Low Priority`) and computes a transparent **indicative heuristic score** across 13 areas.
7. **Human Validation & Brief Generation (`validation.js`, `briefGenerator.js`)**: Users confirm, edit, reject, or reclassify findings while retaining `ai_original`, then compile and export a 15-section PDF/JSON Project Brief.
