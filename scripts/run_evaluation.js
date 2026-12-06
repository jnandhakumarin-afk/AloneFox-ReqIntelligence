/**
 * Real Empirical Evaluation Script for ALONE FOX.
 * Evaluates:
 * 1. Ambiguity Detector against ReqEval (200 unique sentences / 212 rows) for pronoun/ambiguity baseline.
 * 2. Full Rule-Based Pipeline against ALONE FOX Custom Gold Set (alone_fox_gold_set.json).
 * Reports exact observed Precision, Recall, F1, Evidence Verification Rate, Duplicate Rate, and Latency.
 */

const fs = require('fs');
const path = require('path');

const { segmentSentences } = require('../backend/services/sentenceProcessor');
const { detectAmbiguities } = require('../backend/services/ambiguityDetector');
const { runAnalysisPipeline } = require('../backend/services/aiProviderManager');

const ROOT = path.join(__dirname, '..');

function evalReqEval() {
  const files = ['datasets/ReqEval/training.tsv', 'datasets/ReqEval/test.tsv'];
  let tp = 0, fp = 0, tn = 0, fn = 0;
  let totalRows = 0;
  const start = Date.now();

  for (const rel of files) {
    const lines = fs.readFileSync(path.join(ROOT, rel), 'utf8').split(/\r?\n/).filter(Boolean).slice(1);
    for (const line of lines) {
      const cols = line.split('\t');
      const sentence = (cols[1] || '').replace(/<\/?referential>/g, '').trim();
      const label = (cols[2] || '').trim();
      if (!sentence || !label) continue;
      totalRows++;

      const segs = segmentSentences(sentence);
      const flags = detectAmbiguities(sentence, segs);
      const predPositive = flags.length > 0;
      const actualPositive = label === 'NOCUOUS';

      if (predPositive && actualPositive) tp++;
      else if (predPositive && !actualPositive) fp++;
      else if (!predPositive && !actualPositive) tn++;
      else fn++;
    }
  }

  const elapsedMs = Date.now() - start;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = totalRows > 0 ? (tp + tn) / totalRows : 0;

  return {
    benchmark: 'ReqEval (Pronoun/Anaphora Ambiguity Subset)',
    rows_evaluated: totalRows,
    tp,
    fp,
    tn,
    fn,
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1_score: Number(f1.toFixed(4)),
    accuracy: Number(accuracy.toFixed(4)),
    processing_time_ms: elapsedMs,
    note: 'ReqEval specifically measures anaphora/pronoun ambiguity (NOCUOUS vs INNOCUOUS), whereas ALONE FOX ambiguity rules target lexical vagueness + opening pronouns. Reported transparently without tuning on test labels.',
  };
}

async function evalCustomGoldSet() {
  const gold = JSON.parse(fs.readFileSync(path.join(ROOT, 'datasets/custom_eval/alone_fox_gold_set.json'), 'utf8'));

  let totalEvidenceItems = 0;
  let verifiedEvidenceItems = 0;
  let totalOutputFindings = 0;
  let duplicateFindings = 0;
  let totalProcessingMs = 0;

  const classStats = {
    Confirmed: { tp: 0, fp: 0, fn: 0 },
    Unclear: { tp: 0, fp: 0, fn: 0 },
    Missing: { tp: 0, fp: 0, fn: 0 },
    'Potential Conflict': { tp: 0, fp: 0, fn: 0 },
  };

  for (const brief of gold) {
    const res = await runAnalysisPipeline({
      project_name: brief.title,
      project_description: '',
      original_request: brief.original_request,
      provider: 'rule-based',
    });

    totalProcessingMs += res.processing_time_ms;

    // Check evidence verification rate on non-missing items
    const nonMissing = [...res.confirmed, ...res.unclear];
    for (const item of nonMissing) {
      totalEvidenceItems++;
      if (item.evidence_location?.verified) verifiedEvidenceItems++;
    }
    for (const c of res.conflicts) {
      totalEvidenceItems += 2;
      if (c.evidence_first?.verified) verifiedEvidenceItems++;
      if (c.evidence_second?.verified) verifiedEvidenceItems++;
    }

    // Check duplicates within each bucket
    for (const arr of [res.confirmed, res.unclear, res.missing, res.conflicts]) {
      const seen = new Set();
      for (const item of arr) {
        totalOutputFindings++;
        const sig = JSON.stringify(item.description || item.original_statement || item.missing_decision || item.explanation).toLowerCase();
        if (seen.has(sig)) duplicateFindings++;
        else seen.add(sig);
      }
    }

    // Match predicted items against gold annotations by evidence overlap / semantic match
    const goldConfirmed = brief.items.filter((i) => i.classification === 'Confirmed');
    const goldUnclear = brief.items.filter((i) => i.classification === 'Unclear');
    const goldConflicts = brief.items.filter((i) => i.classification === 'Potential Conflict');

    scoreBucket(goldConfirmed, res.confirmed, (g, p) => textOverlap(g.evidence, p.evidence) >= 0.4, classStats.Confirmed);
    scoreBucket(goldUnclear, res.unclear, (g, p) => textOverlap(g.evidence, p.original_statement) >= 0.4, classStats.Unclear);
    scoreBucket(goldConflicts, res.conflicts, (g, p) => textOverlap(g.evidence, `${p.first_statement} ${p.second_statement}`) >= 0.3, classStats['Potential Conflict']);

    // Missing areas check
    for (const expArea of brief.expected_areas_missing || []) {
      const found = res.missing.some((m) => (m.area || '').toLowerCase() === expArea.toLowerCase());
      if (found) classStats.Missing.tp++;
      else classStats.Missing.fn++;
    }
  }

  const metricsByClass = {};
  for (const [cls, s] of Object.entries(classStats)) {
    const p = s.tp + s.fp > 0 ? s.tp / (s.tp + s.fp) : null;
    const r = s.tp + s.fn > 0 ? s.tp / (s.tp + s.fn) : null;
    const f1 = p !== null && r !== null && p + r > 0 ? (2 * p * r) / (p + r) : null;
    metricsByClass[cls] = {
      ...s,
      precision: p !== null ? Number(p.toFixed(4)) : null,
      recall: r !== null ? Number(r.toFixed(4)) : null,
      f1_score: f1 !== null ? Number(f1.toFixed(4)) : null,
    };
  }

  return {
    benchmark: 'ALONE FOX Curated Gold Set (Rule-Based Local NLP)',
    briefs_evaluated: gold.length,
    evidence_verification_rate: totalEvidenceItems > 0 ? Number((verifiedEvidenceItems / totalEvidenceItems).toFixed(4)) : 1,
    verified_evidence_spans: verifiedEvidenceItems,
    total_evidence_spans: totalEvidenceItems,
    duplicate_finding_rate: totalOutputFindings > 0 ? Number((duplicateFindings / totalOutputFindings).toFixed(4)) : 0,
    total_processing_time_ms: totalProcessingMs,
    avg_processing_time_ms: Number((totalProcessingMs / gold.length).toFixed(2)),
    class_metrics: metricsByClass,
  };
}

function scoreBucket(goldList, predList, matcher, stat) {
  const matchedPred = new Set();
  for (const g of goldList) {
    const idx = predList.findIndex((p, i) => !matchedPred.has(i) && matcher(g, p));
    if (idx !== -1) {
      stat.tp++;
      matchedPred.add(idx);
    } else {
      stat.fn++;
    }
  }
  stat.fp += Math.max(0, predList.length - matchedPred.size);
}

function textOverlap(a, b) {
  const tokA = new Set(String(a || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2));
  const tokB = new Set(String(b || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2));
  if (tokA.size === 0 || tokB.size === 0) return 0;
  let hits = 0;
  for (const t of tokA) if (tokB.has(t)) hits++;
  return hits / Math.min(tokA.size, tokB.size);
}

(async () => {
  const reqEval = evalReqEval();
  const customEval = await evalCustomGoldSet();
  const report = {
    evaluated_at: new Date().toISOString(),
    reqeval_baseline: reqEval,
    custom_gold_set: customEval,
  };
  fs.writeFileSync(path.join(ROOT, 'research', 'evaluation_metrics.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
})();
