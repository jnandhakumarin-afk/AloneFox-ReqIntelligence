/**
 * Reproducible Dataset Preprocessing Script for ALONE FOX.
 * Reads original files in datasets/ without modifying them, creates cleaned
 * copies in datasets/cleaned/, checks missing values, duplicates, and cross-dataset overlaps.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATASETS_DIR = path.join(ROOT, 'datasets');
const CLEANED_DIR = path.join(DATASETS_DIR, 'cleaned');

fs.mkdirSync(CLEANED_DIR, { recursive: true });

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function writeCsv(filePath, header, rows) {
  const lines = [header.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(r.map(escapeCsvCell).join(','));
  }
  fs.writeFileSync(filePath, lines.join('\n'), 'utf8');
}

function cleanDataset(name, relPath, textIdx, labelIdx, extraIdIdx = null) {
  const raw = fs.readFileSync(path.join(DATASETS_DIR, relPath), 'utf8');
  const parsed = parseCSV(raw);
  const header = parsed[0];
  const rows = parsed.slice(1);

  const seenExact = new Set();
  const seenText = new Set();
  let missingText = 0;
  let missingLabel = 0;
  let duplicatesRemoved = 0;
  const cleaned = [];
  const labelCounts = {};
  const normalizedTexts = new Set();

  for (const r of rows) {
    const text = (r[textIdx] || '').replace(/\s+/g, ' ').trim();
    const label = (r[labelIdx] || '').trim();
    if (!text) {
      missingText++;
      continue;
    }
    if (!label) {
      missingLabel++;
      continue;
    }
    const norm = text.toLowerCase();
    const key = `${norm}|||${label}`;
    if (seenExact.has(key) || seenText.has(norm)) {
      duplicatesRemoved++;
      continue;
    }
    seenExact.add(key);
    seenText.add(norm);
    normalizedTexts.add(norm);
    labelCounts[label] = (labelCounts[label] || 0) + 1;

    if (extraIdIdx !== null) {
      cleaned.push([r[extraIdIdx], text, label]);
    } else {
      cleaned.push([text, label]);
    }
  }

  const outFile = path.join(CLEANED_DIR, `${name}_cleaned.csv`);
  const outHeader = extraIdIdx !== null ? [header[extraIdIdx], header[textIdx], header[labelIdx]] : [header[textIdx], header[labelIdx]];
  writeCsv(outFile, outHeader, cleaned);

  return {
    name,
    source_file: relPath,
    cleaned_file: `datasets/cleaned/${name}_cleaned.csv`,
    raw_rows: rows.length,
    missing_text_dropped: missingText,
    missing_label_dropped: missingLabel,
    duplicates_dropped: duplicatesRemoved,
    cleaned_rows: cleaned.length,
    label_counts: labelCounts,
    normalizedTexts,
  };
}

const promise = cleanDataset('PROMISE', 'PROMISE/PROMISE.csv', 1, 2, 0);
const fnfc = cleanDataset('FNFC', 'FNFC/FNFC_utf8.csv', 0, 1);
const frNfr = cleanDataset('FR_NFR', 'FR_NFR/FR_NFR_Dataset.csv', 0, 1);

function overlapCount(a, b) {
  let count = 0;
  for (const x of a) if (b.has(x)) count++;
  return count;
}

const report = {
  generated_at: new Date().toISOString(),
  datasets: [
    { ...promise, normalizedTexts: undefined },
    { ...fnfc, normalizedTexts: undefined },
    { ...frNfr, normalizedTexts: undefined },
  ],
  cross_dataset_text_overlaps: {
    PROMISE_vs_FNFC: overlapCount(promise.normalizedTexts, fnfc.normalizedTexts),
    PROMISE_vs_FR_NFR: overlapCount(promise.normalizedTexts, frNfr.normalizedTexts),
    FNFC_vs_FR_NFR: overlapCount(fnfc.normalizedTexts, frNfr.normalizedTexts),
  },
};

fs.writeFileSync(path.join(CLEANED_DIR, 'preprocessing_report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
