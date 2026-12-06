# Novelty & Research Differentiation Matrix

This comparison distinguishes **Existing Capabilities** (established in prior literature/tools), **Proposed Capabilities**, **Implemented Capabilities** (built in ALONE FOX v1.0), and **Experimentally Validated Capabilities** (measured via reproducible evaluation scripts).

| Existing Research / Tool | Main Purpose | Techniques Used | Features Supported | Reported Limitations | ALONE FOX Proposed & Implemented Approach | Evidence / Verification Basis |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **QuARS** (Fabbrini et al., 2001) | Quality analysis of formal SRS documents | Lexical dictionaries & syntactic defect rules | Ambiguity & poor-word flagging | Cannot detect unstated missing project decisions or cross-sentence semantic scope conflicts | Combines deterministic vagueness rules with LLM semantic analysis + 13-area Missing Decision checker (**Implemented**) | `backend/services/ambiguityDetector.js`, `missingDecisionDetector.js` |
| **PROMISE / FNFC / FR_NFR Classifiers** (Cleland-Huang et al., 2007; Kabootari & Abdeahad) | Categorize requirement sentences into FR vs NFR subtypes | Supervised ML, TF-IDF, BiLSTM, BERT, RoBERTa | Sentence-level FR/NFR taxonomy classification | Assumes requirements are already written; does not identify unclear briefs, missing decisions, or conflicts | Operates upstream on raw informal client briefs using 4-way review (`Confirmed`, `Unclear`, `Missing`, `Potential Conflict`) (**Implemented**) | `datasets/DATASET_REVIEW.txt`, `backend/services/aiProviderManager.js` |
| **TAPHSIR / ReqEval** (Abualhaija et al., 2020; Ezzini et al., 2022) | Anaphora/pronoun ambiguity detection & disambiguation | Linguistic features + BERT/SpanBERT classifiers | Nocuous vs. innocuous pronoun flagging | Scoped narrowly to referential pronoun ambiguity rather than brief completeness or client Q&A | Covers lexical vagueness, open-ended lists, opening pronouns, and AI semantic ambiguity with client questions (**Implemented & Benchmarked**) | `research/evaluation_metrics.json` (ReqEval baseline + gold set) |
| **LLM Elicitation & QA Studies** (Ronanki et al., 2023; Fantechi et al., 2023; Lubos et al., 2024) | Prompted elicitation & ISO/IEC 29148 quality review | Prompted GPT / Llama models | Explanations, quality evaluation, question suggestions | Hallucination risk, untraceable quotes, lack of human-in-the-loop edit separation and brief export | **Evidence Mapper** verifies quotes against verbatim source spans; Human Validation separates AI output from edits; exports 15-section brief (**Implemented**) | `evidenceMapper.js`, `validation.js`, `briefGenerator.js` |

## Honest Novelty Statement
ALONE FOX does **not** claim novelty for individual underlying techniques such as LLM prompting, FR/NFR classification, or lexical vagueness rules—each exists in prior literature. Its **engineering and workflow contribution** lies in unifying:
1. **Four-Way Evidence-Grounded Review** (`Confirmed`, `Unclear`, `Missing`, `Potential Conflict`) tailored to pre-development informal client briefs.
2. **Verbatim Quote Verification** (`evidenceMapper.js`) that maps findings to exact character offsets and flags unverified AI quotes rather than displaying fabricated citations.
3. **Explicit Non-Conflation of Missing vs. Confirmed Requirements** (tagging unstated decisions with `"No supporting statement exists in the supplied request"`).
4. **Human-in-the-Loop Validation** preserving original AI output alongside human edits prior to compiling a 15-section PDF/JSON Project Brief.

### Capability Maturity Classification
- **Implemented & Tested:** Full-stack Express + Vanilla JS app, Gemini (`gemini-4-hydrogen`), Adaption AI (`gemma-4-26b-a4b-it`), Hugging Face error/fallback handling, deterministic Rule-Based Local NLP, Evidence Mapper, Human Validation, 15-section Brief Editor, PDF/JSON Export.
- **Experimentally Validated (Small Curated Set + ReqEval):** 100% evidence span verification rate (31/31) on `alone_fox_gold_set.json`; ReqEval baseline measured transparently (`F1 = 0.2345` due to task mismatch between lexical vagueness and mid-sentence coreference).
- **Proposed / Future Work:** Large-scale multi-annotator gold benchmark (50+ real client briefs with inter-annotator kappa) and optional local transformer coreference module.
