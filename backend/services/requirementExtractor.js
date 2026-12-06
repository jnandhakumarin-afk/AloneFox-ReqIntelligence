/**
 * Rule-based Requirement Extractor.
 * Identifies concrete, explicitly stated functional or constraint requirements
 * from sentences without inventing unstated requirements or treating vague
 * subjective statements as confirmed requirements.
 */

const { locateEvidence } = require('./evidenceMapper');

const VAGUE_TERMS_PATTERN = /\b(modern|fast|quick|quickly|secure|easy|easily|user-friendly|intuitive|nice|good|great|best|flexible|scalable|robust|seamless|smooth|smart|clean|simple|etc\.?|and more|somehow|various|good enough|high quality|world[- ]class)\b/i;

const ACTION_MODAL_PATTERN = /\b(must|shall|should|will|need(?:s)? to|can|able to|allow(?:s)?|support(?:s)?|require(?:s)?|include(?:s)?|provide(?:s)?|enable(?:s)?)\b/i;

const CONCRETE_DOMAIN_HINTS = [
  { regex: /\b(register|sign ?up|login|log ?in|authenticate|password|otp|email|phone|oauth|2fa|role|admin)\b/i, category: 'Authentication & Access' },
  { regex: /\b(buy|purchase|cart|checkout|order|product|catalog|inventory|invoice|refund|subscription|pricing)\b/i, category: 'Commerce & Core Business' },
  { regex: /\b(pay|payment|upi|card|stripe|razorpay|paypal|wallet|billing)\b/i, category: 'Payments' },
  { regex: /\b(deliver|delivery|shipping|track|tracking|location|region|india|state|city|address)\b/i, category: 'Logistics & Scope' },
  { regex: /\b(search|filter|sort|dashboard|report|export|pdf|csv|json|upload|download|notification|email alert|sms)\b/i, category: 'Functional Feature' },
  { regex: /\b(web|website|mobile|android|ios|desktop|api|database|postgres|mysql|mongodb|offline|sync)\b/i, category: 'Platform & Architecture' },
  { regex: /\b(\d+\s*(ms|sec|second|seconds|minute|minutes|%|users|concurrent|mb|gb|hours|days))\b/i, category: 'Measurable Constraint' },
];

/**
 * Extracts concrete candidate requirements from segmented sentences.
 * Clauses dominated solely by vague terms without concrete mechanics are skipped here
 * (handled by ambiguityDetector instead).
 * @param {string} originalText
 * @param {Array<{ id: string, index: number, text: string, start: number, end: number }>} sentences
 * @returns {Array<object>}
 */
function extractConfirmedRequirements(originalText, sentences) {
  const confirmed = [];
  let counter = 1;

  for (const sent of sentences) {
    const text = sent.text.trim();
    if (!text) continue;

    // Split compound sentences on ";" or ", but " or ", and " when clauses express distinct requirements
    const subClauses = splitClauses(text);

    for (const clause of subClauses) {
      const cleanClause = clause.trim();
      if (cleanClause.length < 10) continue;

      const hasActionOrModal = ACTION_MODAL_PATTERN.test(cleanClause);
      const matchedDomain = CONCRETE_DOMAIN_HINTS.find((h) => h.regex.test(cleanClause));

      if (!hasActionOrModal && !matchedDomain) continue;

      // Check if clause is purely vague (e.g., "It should be modern, fast and secure.")
      const stripped = cleanClause
        .replace(/\b(the|system|app|website|platform|application|it|should|must|shall|will|be|is|are|have|has|a|an|and|or|very|really)\b/gi, ' ')
        .replace(VAGUE_TERMS_PATTERN, ' ')
        .replace(/[^a-z0-9]/gi, ' ')
        .trim();

      if (stripped.length < 4) {
        // Purely subjective/vague statement -> belongs in Unclear, not Confirmed
        continue;
      }

      // Skip if vague qualifier is the primary predicate without concrete specification
      // e.g., "Customers should have an easy payment option" -> unclear because "easy payment option" lacks methods
      if (/\b(easy|modern|fast|secure|user-friendly|flexible|scalable|simple)\b/i.test(cleanClause) &&
          !/\b(upi|card|razorpay|stripe|paypal|netbanking|cod|cash on delivery|oauth|jwt|ssl|tls|wcag|\d+)\b/i.test(cleanClause)) {
        // Only allow into Confirmed if it ALSO expresses a concrete verifiable action beyond the vague noun phrase
        const hasDistinctConcreteAction = /\b(register|login|buy|browse|search|filter|upload|download|export|create|edit|delete|schedule|book|track)\b/i.test(cleanClause);
        if (!hasDistinctConcreteAction) continue;
      }

      const loc = locateEvidence(originalText, cleanClause, sentences);
      const category = matchedDomain ? matchedDomain.category : 'Functional Requirement';

      confirmed.push({
        id: `REQ-${String(counter++).padStart(3, '0')}`,
        description: normalizeRequirementStatement(cleanClause),
        category,
        evidence: loc.verified ? loc.matched_text : cleanClause,
        explanation: `Explicitly stated in ${loc.sentence_id || sent.id} with a clear, actionable scope.`,
        validation_status: 'pending',
        ai_original: {
          description: normalizeRequirementStatement(cleanClause),
          category,
        },
        evidence_location: {
          sentence_id: loc.sentence_id || sent.id,
          start: loc.start,
          end: loc.end,
          verified: loc.verified,
          match_type: loc.match_type,
        },
      });
    }
  }

  return deduplicateByDescription(confirmed);
}

function splitClauses(sentence) {
  // Split on semicolons or explicit contrast/conjunction boundaries while keeping intact phrases
  return sentence
    .split(/;|\.\s+(?=[A-Z])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeRequirementStatement(clause) {
  let cleaned = clause.replace(/\s+/g, ' ').trim();
  if (!/[.!?]$/.test(cleaned)) cleaned += '.';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function deduplicateByDescription(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const key = item.description.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

module.exports = {
  extractConfirmedRequirements,
  VAGUE_TERMS_PATTERN,
};
