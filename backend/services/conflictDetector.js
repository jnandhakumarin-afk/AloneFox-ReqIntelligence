/**
 * Potential Conflict & Scope Tension Detector.
 * Conservatively identifies statements that may conflict or introduce scope ambiguity.
 * Always labels findings as "Potential Conflict" rather than definite contradictions
 * unless an explicit logical negation is established.
 */

const { locateEvidence } = require('./evidenceMapper');

const CONFLICT_PAIR_RULES = [
  {
    id: 'geo-scope-tension',
    testA: (t) => /\b(across|all over|nationwide|pan[- ]?india|global|worldwide|entire country|everywhere)\b/i.test(t),
    testB: (t) => /\b(only in|initially.*only|single city|local|phase 1.*only|one state|tamil nadu|specific region)\b/i.test(t),
    explanation: 'The request mentions both broad geographic availability and a restricted initial launch region, creating scope and logistics ambiguity (e.g., whether shipping rules, taxes, and checkout restrictions must block out-of-region orders at launch).',
    question: 'Should users outside the initial launch region be blocked from ordering at launch, or allowed to browse without checkout?',
    priority: 'High',
  },
  {
    id: 'offline-vs-realtime',
    testA: (t) => /\b(offline|without internet|no internet|local[- ]only)\b/i.test(t),
    testB: (t) => /\b(real[- ]?time|live sync|live tracking|instant cloud|always online|multi[- ]user sync)\b/i.test(t),
    explanation: 'Offline operation and real-time live synchronization may conflict unless conflict-resolution and sync queues are explicitly designed.',
    question: 'Which actions must work offline, and how should data conflicts be resolved when connectivity returns?',
    priority: 'High',
  },
  {
    id: 'guest-vs-mandatory-auth',
    testA: (t) => /\b(no login|without account|guest checkout|no registration|anonymous)\b/i.test(t),
    testB: (t) => /\b(must register|login required|authenticated only|account required|must sign in)\b/i.test(t),
    explanation: 'Statements describe both unauthenticated/guest access and mandatory login/registration, which require role-based boundary clarification.',
    question: 'Which pages or actions are permitted for guest users versus requiring mandatory login?',
    priority: 'High',
  },
  {
    id: 'free-vs-paid',
    testA: (t) => /\b(completely free|no cost|free for all|zero fees)\b/i.test(t),
    testB: (t) => /\b(subscription|paid plan|checkout|commission|payment gateway|charge users|pricing tier)\b/i.test(t),
    explanation: 'Free-access expectations alongside paid/monetization flows indicate a potential pricing or tier-boundary conflict.',
    question: 'Which features are free for all users and which require payment or a subscription?',
    priority: 'High',
  },
  {
    id: 'no-backend-vs-persisted',
    testA: (t) => /\b(static site|no backend|no database|frontend only)\b/i.test(t),
    testB: (t) => /\b(user accounts|admin panel|order history|store data|database|analytics dashboard|payment)\b/i.test(t),
    explanation: 'A static or frontend-only preference conflicts with stateful features such as user accounts, admin management, or order persistence.',
    question: 'Are dynamic backend APIs and a database acceptable to support user accounts and persistent data?',
    priority: 'Critical',
  },
  {
    id: 'single-platform-vs-multi',
    testA: (t) => /\b(web[- ]only|website only|desktop only|android only|ios only)\b/i.test(t),
    testB: (t) => /\b(cross[- ]platform|mobile app|ios and android|all devices|native app)\b/i.test(t),
    explanation: 'Platform boundaries appear in tension between single-platform focus and multi-platform availability.',
    question: 'Which exact platforms (web, Android, iOS) must be delivered in the initial release?',
    priority: 'High',
  },
];

/**
 * Detects potential conflicts across or within sentences.
 * @param {string} originalText
 * @param {Array<{ id: string, index: number, text: string, start: number, end: number }>} sentences
 * @returns {Array<object>}
 */
function detectPotentialConflicts(originalText, sentences) {
  const conflicts = [];
  let counter = 1;

  for (const rule of CONFLICT_PAIR_RULES) {
    const matchA = sentences.find((s) => rule.testA(s.text));
    const matchB = sentences.find((s) => rule.testB(s.text));

    if (matchA && matchB) {
      const locA = locateEvidence(originalText, matchA.text, sentences);
      const locB = locateEvidence(originalText, matchB.text, sentences);

      conflicts.push({
        id: `CON-${String(counter++).padStart(3, '0')}`,
        classification: 'Potential Conflict',
        first_statement: matchA.text,
        second_statement: matchB.text,
        explanation: rule.explanation,
        evidence_first: {
          text: matchA.text,
          sentence_id: locA.sentence_id || matchA.id,
          start: locA.start ?? matchA.start,
          end: locA.end ?? matchA.end,
          verified: true,
        },
        evidence_second: {
          text: matchB.text,
          sentence_id: locB.sentence_id || matchB.id,
          start: locB.start ?? matchB.start,
          end: locB.end ?? matchB.end,
          verified: true,
        },
        suggested_question: rule.question,
        priority: rule.priority,
        validation_status: 'pending',
        ai_original: {
          first_statement: matchA.text,
          second_statement: matchB.text,
          explanation: rule.explanation,
          suggested_question: rule.question,
        },
      });
    }
  }

  return conflicts;
}

module.exports = {
  detectPotentialConflicts,
};
