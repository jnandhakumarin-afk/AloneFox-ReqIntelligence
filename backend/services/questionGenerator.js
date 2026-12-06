/**
 * Smart Clarification Question Generator.
 * Consolidates, deduplicates, and prioritizes client-facing questions
 * into Critical, High Priority, Medium Priority, and Low Priority.
 */

const PRIORITY_ORDER = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

const PRIORITY_BUCKET_LABELS = {
  Critical: 'Critical',
  High: 'High Priority',
  Medium: 'Medium Priority',
  Low: 'Low Priority',
};

/**
 * Builds deduplicated, prioritized clarification questions from findings.
 * @param {{ unclear: Array<object>, missing: Array<object>, conflicts: Array<object> }} findings
 * @returns {Array<object>}
 */
function generateClarificationQuestions({ unclear = [], missing = [], conflicts = [] }) {
  const candidates = [];

  for (const c of conflicts) {
    if (c.validation_status === 'rejected') continue;
    if (c.suggested_question) {
      candidates.push({
        source_type: 'conflict',
        source_id: c.id,
        topic: 'Scope / Potential Conflict',
        question: c.suggested_question.trim(),
        priority: normalizePriority(c.priority || 'High'),
      });
    }
  }

  for (const u of unclear) {
    if (u.validation_status === 'rejected') continue;
    if (u.suggested_question) {
      candidates.push({
        source_type: 'unclear',
        source_id: u.id,
        topic: u.original_statement ? u.original_statement.slice(0, 80) : 'Unclear Requirement',
        question: u.suggested_question.trim(),
        priority: normalizePriority(u.priority || 'Medium'),
      });
    }
  }

  for (const m of missing) {
    if (m.validation_status === 'rejected') continue;
    if (m.suggested_question) {
      candidates.push({
        source_type: 'missing',
        source_id: m.id,
        topic: m.area || m.missing_decision || 'Missing Decision',
        question: m.suggested_question.trim(),
        priority: normalizePriority(m.priority || 'Medium'),
      });
    }
  }

  // Deduplicate by normalized question stem
  const deduped = [];
  const seen = new Set();
  for (const item of candidates) {
    const key = item.question.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  // Sort by priority order
  deduped.sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9));

  return deduped.map((item, idx) => ({
    id: `Q-${String(idx + 1).padStart(3, '0')}`,
    question: item.question,
    priority: PRIORITY_BUCKET_LABELS[item.priority] || 'Medium Priority',
    priority_key: item.priority,
    source_type: item.source_type,
    source_id: item.source_id,
    topic: item.topic,
    edited: false,
  }));
}

function normalizePriority(p) {
  const lower = String(p || '').toLowerCase();
  if (lower.includes('crit')) return 'Critical';
  if (lower.includes('high')) return 'High';
  if (lower.includes('low')) return 'Low';
  return 'Medium';
}

module.exports = {
  generateClarificationQuestions,
};
