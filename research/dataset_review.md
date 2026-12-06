# Dataset Review & Preprocessing Report

## 1. Original Datasets Inspected (Preserved Untouched)
All original files inside `datasets/` were preserved without modification and cleaned copies were generated in `datasets/cleaned/` via `npm run preprocess`.

| Dataset | Source File | Raw Rows | Missing Text | Missing Labels | Duplicates Removed | Cleaned Rows | Primary Purpose |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **PROMISE** | `PROMISE/PROMISE.csv` | 969 | 0 | 0 | 1 | 968 | Requirement category / NFR taxonomy (12 classes: F, SE, US, O, PE, LF, A, MN, SC, FT, L, PO) |
| **FNFC** | `FNFC/FNFC_utf8.csv` | 7,060 | 0 | 0 | 253 | 6,807 | Imbalanced 14-class FR/NFR classification (UTF-8 converted from Latin-1) |
| **FR_NFR** | `FR_NFR/FR_NFR_Dataset.csv` | 6,117 | 0 | 31 | 125 | 5,961 | Binary FR (3,923) vs NFR (2,038) classification |
| **ReqEval** | `ReqEval/training.tsv`, `test.tsv` | 212 rows (200 unique sentences) | 0 | 0 | — | 212 rows | Pronoun/anaphora ambiguity (`NOCUOUS`: 114, `INNOCUOUS`: 98; CC BY 4.0) |

## 2. Cross-Dataset Overlap Findings (Leakage Prevention)
Running `scripts/preprocess_datasets.js` identified exact normalized text overlaps across corpora:
- `PROMISE` vs `FR_NFR`: **198 overlapping sentences**
- `PROMISE` vs `FNFC`: **43 overlapping sentences**
- `FNFC` vs `FR_NFR`: **2 overlapping sentences**

These datasets must never be naively concatenated into train/test splits without deduplicating across sources.

## 3. Empirical Evaluation Results (`npm run eval`)
Measured outputs recorded in `research/evaluation_metrics.json`:

### A. ReqEval Anaphora Ambiguity Baseline (212 rows)
- **Precision:** `0.5484` | **Recall:** `0.1491` | **F1-Score:** `0.2345` | **Accuracy:** `0.4764` (`21 ms` total)
- **Interpretation:** Our deterministic rule-based detector targets lexical vagueness and sentence-initial pronouns, whereas ReqEval specifically tests mid-sentence pronoun coreference resolution (`it`, `its`, `they`). This gap is reported honestly without overfitting rules to test data.

### B. ALONE FOX Curated Gold Set (`alone_fox_gold_set.json`, 6 briefs)
- **Evidence Verification Rate:** `1.0000` (`31 / 31` spans verified verbatim against `original_request`)
- **Duplicate Finding Rate:** `0.0588`
- **Average Processing Time (Rule-Based):** `1.83 ms` per brief
- **Per-Class Metrics (Rule-Based Baseline):**
  - `Confirmed`: Precision `0.5385`, Recall `1.0000`, F1 `0.7000`
  - `Unclear`: Precision `0.5000`, Recall `1.0000`, F1 `0.6667`
  - `Missing`: Precision `1.0000`, Recall `0.9474`, F1 `0.9730`
  - `Potential Conflict`: Precision `1.0000`, Recall `0.8000`, F1 `0.8889`

## 4. Limitations
- None of `PROMISE`, `FNFC`, `FR_NFR`, or `ReqEval` provide ground-truth labels for whole-brief Missing Decisions or Potential Conflicts.
- `alone_fox_gold_set.json` is an initial 6-brief curated evaluation set; larger multi-annotator validation is future work.
- License verification is required prior to public commercial redistribution of `FNFC` and `FR_NFR` (Mendeley DOI `10.17632/4ysx9fyzv4.1`); `ReqEval` is `CC BY 4.0` and `PROMISE_NFR` ARFF reference header specifies `CC BY-SA 3.0`.
