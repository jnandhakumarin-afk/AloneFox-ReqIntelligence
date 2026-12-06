/**
 * Rule-based Ambiguity & Vagueness Detector.
 * Inspired by linguistic defect taxonomies (QuARS, ISO/IEC 29148) and
 * anaphora/pronoun ambiguity patterns (ReqEval).
 */

const { locateEvidence } = require('./evidenceMapper');

const AMBIGUITY_RULES = [
  {
    id: 'vague-ui',
    pattern: /\b(modern|sleek|clean|attractive|professional|user-friendly|intuitive|nice|aesthetic|beautiful|responsive|engaging)\b/gi,
    explanation: 'Subjective visual or UX quality without measurable design criteria, layout references, or accessibility targets.',
    clarificationNeeded: 'Specific UI style guidelines, target devices/breakpoints, branding colors, or accessibility standards (e.g., WCAG 2.1 AA).',
    question: 'What specific design style, reference websites, or accessibility standards define the expected look and user experience?',
    priority: 'Medium',
  },
  {
    id: 'vague-performance',
    pattern: /\b(fast|quick|quickly|instant|real-time|high performance|low latency|lightweight|responsive)\b/gi,
    explanation: 'Unbounded performance term without quantitative latency, throughput, or concurrency targets.',
    clarificationNeeded: 'Measurable response times (e.g., page load < 2s), expected concurrent users, and peak traffic estimates.',
    question: 'What target page load time and expected concurrent user volume should the system be built to handle?',
    priority: 'High',
  },
  {
    id: 'vague-security',
    pattern: /\b(secure|safe|protected|privacy|encrypted|reliable|robust|resilient)\b/gi,
    explanation: 'Security or reliability expectation stated broadly without specifying controls, standards, or compliance requirements.',
    clarificationNeeded: 'Authentication controls, data encryption expectations, role-based access rules, and applicable compliance (e.g., GDPR, PCI-DSS).',
    question: 'Which specific security controls, authentication protections, or compliance standards are required?',
    priority: 'Critical',
  },
  {
    id: 'vague-payment',
    pattern: /\b(easy payment|simple payment|smooth payment|flexible payment|payment option|online payment|checkout)\b/gi,
    explanation: 'Payment capability is mentioned without specifying supported payment methods, currencies, or gateway providers.',
    clarificationNeeded: 'Supported payment methods (UPI, cards, wallets, net banking, COD), currency, and preferred gateway (e.g., Razorpay, Stripe).',
    question: 'Which payment methods and payment gateway providers should customers be able to use?',
    priority: 'Critical',
  },
  {
    id: 'vague-ease',
    pattern: /\b(easy|simple|effortless|seamless|convenient|smooth|hassle-free)\b/gi,
    explanation: 'Qualitative usability term that does not specify the workflow steps or concrete interaction behavior.',
    clarificationNeeded: 'Concrete user workflow steps, automation expectations, or maximum acceptable friction.',
    question: 'Which specific workflow steps should be simplified or automated for users?',
    priority: 'Medium',
  },
  {
    id: 'vague-scale',
    pattern: /\b(scalable|flexible|extensible|future-proof|modular|enterprise-grade)\b/gi,
    explanation: 'Architectural quality attribute stated without defining growth projections or extension points.',
    clarificationNeeded: 'Expected data/user growth over 12-24 months and planned future modules or integrations.',
    question: 'What expected growth in users, data volume, or future features must the architecture accommodate?',
    priority: 'Medium',
  },
  {
    id: 'open-ended-list',
    pattern: /\b(etc\.?|and so on|and more|such as .+?,|like .+?,|various|multiple|several)\b/gi,
    explanation: 'Open-ended or unbounded list that leaves exact feature scope undefined.',
    clarificationNeeded: 'Complete enumerated list of items, categories, or supported options for the initial release.',
    question: 'Can you provide the complete list of items or options required for the first release?',
    priority: 'High',
  },
  {
    id: 'anaphora-pronoun',
    pattern: /^(it|they|this|that|them|those)\b/i,
    explanation: 'Sentence opens with an ambiguous pronoun ("it", "they", "this") whose exact referent may be unclear across clauses (ReqEval-style anaphora risk).',
    clarificationNeeded: 'Explicitly clarify which system component, user role, or data entity the pronoun refers to.',
    question: 'In the statement starting with a pronoun, which exact user role or system component does it refer to?',
    priority: 'Low',
  },
];

/**
 * Detects unclear / ambiguous phrases in segmented sentences.
 * @param {string} originalText
 * @param {Array<{ id: string, index: number, text: string, start: number, end: number }>} sentences
 * @returns {Array<object>}
 */
function detectAmbiguities(originalText, sentences) {
  const unclear = [];
  const seenKeys = new Set();
  let counter = 1;

  for (const sent of sentences) {
    for (const rule of AMBIGUITY_RULES) {
      rule.pattern.lastIndex = 0;
      const matches = sent.text.match(rule.pattern);
      if (!matches || matches.length === 0) continue;

      // Avoid double-flagging "easy payment" as both vague-payment and vague-ease on same sentence
      if (rule.id === 'vague-ease' && /\b(easy payment|simple payment|smooth payment)\b/i.test(sent.text)) {
        continue;
      }

      const uniqueTerms = [...new Set(matches.map((m) => m.trim()))];
      const dedupeKey = `${sent.id}::${rule.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const loc = locateEvidence(originalText, sent.text, sentences);
      unclear.push({
        id: `UNC-${String(counter++).padStart(3, '0')}`,
        original_statement: sent.text,
        ambiguous_terms: uniqueTerms,
        explanation: `${rule.explanation} Triggered by: "${uniqueTerms.join('", "')}".`,
        clarification_needed: rule.clarificationNeeded,
        suggested_question: rule.question,
        priority: rule.priority,
        evidence: sent.text,
        validation_status: 'pending',
        ai_original: {
          original_statement: sent.text,
          explanation: `${rule.explanation} Triggered by: "${uniqueTerms.join('", "')}".`,
          clarification_needed: rule.clarificationNeeded,
          suggested_question: rule.question,
        },
        evidence_location: {
          sentence_id: loc.sentence_id || sent.id,
          start: loc.start ?? sent.start,
          end: loc.end ?? sent.end,
          verified: true,
          match_type: loc.match_type === 'none' ? 'sentence' : loc.match_type,
        },
      });
    }
  }

  return unclear;
}

module.exports = {
  detectAmbiguities,
};
