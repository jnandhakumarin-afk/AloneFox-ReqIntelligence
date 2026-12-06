# Literature Review: NLP & LLMs in Requirements Engineering

## 1. Evolution of Automated Requirements Analysis

### Phase 1: Rule-Based Lexical & Syntactic Analyzers (2000s)
Early tools such as **QuARS** (Fabbrini et al., 2001) introduced automated linguistic defect scanning for Software Requirements Specifications (SRS). Using curated dictionaries of "poor words" (vague adjectives, optionality phrases, weak verbs), QuARS flagged lexical ambiguity and syntactic complexity. While deterministic and transparent, lexical analyzers struggle with domain-specific semantic gaps, missing architectural decisions, and subtle cross-sentence contradictions.

### Phase 2: Supervised Classification & Benchmark Corpora (2007–2022)
**Cleland-Huang et al. (2007)** pioneered automated classification of Non-Functional Requirements (NFRs), catalyzing the **PROMISE** benchmark. Subsequent corpora such as **FNFC** and **FR_NFR** expanded sentence-level functional vs. non-functional classification. In parallel, **Abualhaija et al. (2020)** introduced **ReqEval** (200 requirement sentences across 7 domains) to benchmark anaphoric pronoun ambiguity (*nocuous* vs. *innocuous*), and **Ezzini et al. (2022)** proposed **TAPHSIR**, combining ML and transformer embeddings for automated anaphora detection and disambiguation.

**Limitation for Early Client Briefs:** Sentence-level FR/NFR and anaphora datasets evaluate individual formal requirement sentences—they do not capture whole-brief *Missing Decisions* (e.g., an unmentioned payment gateway or auth method) or *Potential Scope Conflicts* across client paragraphs.

### Phase 3: LLM-Assisted Requirements Quality Assurance (2023–2026)
Recent studies examine generative LLMs for elicitation and quality checking:
- **Ronanki et al. (2023)** evaluated ChatGPT's potential to assist requirements elicitation against expert-formulated questions across consistency, correctness, abstraction, and atomicity.
- **Fantechi et al. (2023)** compared rule-based ambiguity detection (QuARS-style) against ChatGPT, noting LLMs capture broader semantic nuances while risking inconsistency and over-flagging.
- **Lubos et al. (2024)** assessed LLMs against **ISO/IEC 29148** quality criteria at IEEE RE 2024, showing LLMs can explain *why* a requirement is flawed and propose improved alternatives.

## 2. Persistent Research Gaps Addressed by ALONE FOX
Literature consistently highlights three hurdles in LLM-assisted RE:
1. **Hallucination & Untraceable Claims:** LLMs may invent requirements or paraphrase quotes inaccurately.
2. **Lack of Conservative Conflict Framing:** Treating scope ambiguity as hard logical contradiction confuses stakeholders.
3. **Need for Human-in-the-Loop Validation:** Automated completeness or classification outputs require human confirmation, editing, and rejection before becoming contractual briefs.

ALONE FOX integrates deterministic evidence-span verification (`evidenceMapper.js`), conservative four-way classification (`Confirmed`, `Unclear`, `Missing`, `Potential Conflict`), explicit human validation preserving AI originals, and 15-section brief generation into a single workflow.
