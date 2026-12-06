/**
 * Evidence Mapper: ground-truth traceability layer linking extracted findings
 * back to exact sentence and character offsets in the immutable original request.
 * Never fabricates source quotations.
 */

/**
 * Finds the best character span for a quote inside originalText.
 * @param {string} originalText
 * @param {string} quote
 * @param {Array<{ id: string, index: number, text: string, start: number, end: number }>} sentences
 * @returns {{ verified: boolean, start: number|null, end: number|null, sentence_id: string|null, matched_text: string|null, match_type: string }}
 */
function locateEvidence(originalText, quote, sentences) {
  if (!originalText || !quote || typeof quote !== 'string') {
    return {
      verified: false,
      start: null,
      end: null,
      sentence_id: null,
      matched_text: null,
      match_type: 'none',
    };
  }

  const trimmed = quote.trim();
  if (!trimmed || trimmed.toLowerCase().includes('no supporting statement')) {
    return {
      verified: false,
      start: null,
      end: null,
      sentence_id: null,
      matched_text: null,
      match_type: 'none',
    };
  }

  // 1. Exact substring match
  const exactIdx = originalText.indexOf(trimmed);
  if (exactIdx !== -1) {
    const start = exactIdx;
    const end = exactIdx + trimmed.length;
    const sent = findContainingSentence(sentences, start, end);
    return {
      verified: true,
      start,
      end,
      sentence_id: sent ? sent.id : null,
      matched_text: originalText.slice(start, end),
      match_type: 'exact',
    };
  }

  // 2. Case-insensitive match
  const lowerOrig = originalText.toLowerCase();
  const lowerQuote = trimmed.toLowerCase();
  const ciIdx = lowerOrig.indexOf(lowerQuote);
  if (ciIdx !== -1) {
    const start = ciIdx;
    const end = ciIdx + trimmed.length;
    const sent = findContainingSentence(sentences, start, end);
    return {
      verified: true,
      start,
      end,
      sentence_id: sent ? sent.id : null,
      matched_text: originalText.slice(start, end),
      match_type: 'case-insensitive',
    };
  }

  // 3. Token-overlap best sentence fallback (must share >= 55% of non-trivial tokens)
  const quoteTokens = tokenize(trimmed);
  if (quoteTokens.length >= 2) {
    let bestSent = null;
    let bestScore = 0;
    for (const s of sentences) {
      const sTokens = new Set(tokenize(s.text));
      if (sTokens.size === 0) continue;
      let hits = 0;
      for (const tok of quoteTokens) {
        if (sTokens.has(tok)) hits++;
      }
      const score = hits / quoteTokens.length;
      if (score > bestScore) {
        bestScore = score;
        bestSent = s;
      }
    }
    if (bestSent && bestScore >= 0.55) {
      return {
        verified: true,
        start: bestSent.start,
        end: bestSent.end,
        sentence_id: bestSent.id,
        matched_text: bestSent.text,
        match_type: 'sentence-overlap',
      };
    }
  }

  return {
    verified: false,
    start: null,
    end: null,
    sentence_id: null,
    matched_text: null,
    match_type: 'unverified',
  };
}

function findContainingSentence(sentences, start, end) {
  for (const s of sentences) {
    if (start >= s.start && end <= s.end) return s;
    // Partial overlap
    if (start < s.end && end > s.start) return s;
  }
  return null;
}

function tokenize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

/**
 * Enriches an array of findings with verified evidence spans.
 * @param {string} originalText
 * @param {Array<object>} findings
 * @param {Array<object>} sentences
 * @param {string} [evidenceKey='evidence']
 * @returns {Array<object>}
 */
function mapFindingsEvidence(originalText, findings, sentences, evidenceKey = 'evidence') {
  return (findings || []).map((item) => {
    const rawEvidence = item[evidenceKey] || item.original_statement || '';
    const loc = locateEvidence(originalText, rawEvidence, sentences);
    return {
      ...item,
      evidence: loc.verified ? loc.matched_text : rawEvidence,
      evidence_location: {
        sentence_id: loc.sentence_id,
        start: loc.start,
        end: loc.end,
        verified: loc.verified,
        match_type: loc.match_type,
      },
    };
  });
}

module.exports = {
  locateEvidence,
  mapFindingsEvidence,
};
