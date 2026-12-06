# ALONE FOX Datasets Directory

Original datasets are preserved unmodified in their respective folders:
- `PROMISE/PROMISE.csv` (969 rows)
- `FNFC/FNFC_utf8.csv` (7,060 rows)
- `FR_NFR/FR_NFR_Dataset.csv` (6,117 rows)
- `ReqEval/training.tsv` & `test.tsv` (212 pronoun rows across 200 unique sentences; `CC BY 4.0`)
- `Reference_only/PROMISE_NFR_original_license_CC_BY_SA_3.0.arff`

Generated artifacts:
- `cleaned/` — Deduplicated and missing-label-filtered copies generated via `npm run preprocess` (`preprocessing_report.json`).
- `custom_eval/` — `alone_fox_gold_set.json` and `ANNOTATION_GUIDE.md` for evaluating ALONE FOX's four-way brief review and evidence mapping.

See `DATASET_REVIEW.txt` and `../research/dataset_review.md` for provenance, license notes, and limitations.
