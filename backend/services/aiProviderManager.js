/**
 * Internal AI Integration Manager & Full Requirement Analysis Pipeline.
 * - Selects the configured AI backend internally via environment variables.
 * - Never exposes AI provider names or keys to ordinary users.
 * - Never silently switches providers or fakes AI results when unavailable.
 * - Always verifies extracted evidence spans against the immutable original request.
 */

const geminiService = require('./geminiService');
const huggingfaceService = require('./huggingfaceService');
const adaptionService = require('./adaptionService');
const { segmentSentences } = require('./sentenceProcessor');
const { extractConfirmedRequirements } = require('./requirementExtractor');
const { detectAmbiguities } = require('./ambiguityDetector');
const { detectPotentialConflicts } = require('./conflictDetector');
const { detectMissingDecisions, COMPLETENESS_AREAS } = require('./missingDecisionDetector');
const { mapFindingsEvidence, locateEvidence } = require('./evidenceMapper');
const { generateClarificationQuestions } = require('./questionGenerator');
const { evaluateCompleteness } = require('./completenessChecker');

/**
 * Resolves the backend-configured AI provider strictly from server environment variables.
 * @returns {'gemini'|'adaption'|'huggingface'|null}
 */
function resolveConfiguredAIProvider() {
  const envChoice = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (envChoice === 'gemini') return geminiService.isConfigured() ? 'gemini' : null;
  if (envChoice === 'adaption') return adaptionService.isConfigured() ? 'adaption' : null;
  if (envChoice === 'huggingface') return huggingfaceService.isConfigured() ? 'huggingface' : null;
  if (envChoice === 'rule-based') return null;

  // Default internal selection when AI_PROVIDER is not pinned
  if (geminiService.isConfigured()) return 'gemini';
  if (adaptionService.isConfigured()) return 'adaption';
  if (huggingfaceService.isConfigured()) return 'huggingface';
  return null;
}

/**
 * Returns sanitized system capability status without exposing provider names, models, or keys.
 */
function getSystemStatus() {
  const configuredProvider = resolveConfiguredAIProvider();
  return {
    ai_configured: configuredProvider !== null,
    fallback_available: true,
    silent_switching: false,
    explicit_fallback_required: true,
  };
}

/**
 * Executes the full end-to-end requirement clarification pipeline.
 * @param {{ project_name: string, project_description: string, original_request: string, mode?: 'ai'|'fallback', provider?: string }} input
 * @returns {Promise<object>}
 */
async function runAnalysisPipeline(input) {
  const startedAt = Date.now();
  const originalRequest = input.original_request;
  const sentences = segmentSentences(originalRequest);

  const requestedFallback = input.mode === 'fallback' || input.provider === 'rule-based';

  let modeMeta;
  let confirmed = [];
  let unclear = [];
  let missing = [];
  let conflicts = [];
  let areaResults = [];

  if (requestedFallback) {
    modeMeta = {
      analysis_mode: 'rule-based-fallback',
      mode_label: 'Rule-Based Fallback Mode (Deterministic Local NLP)',
      external_data_processed: false,
      disclosure: 'Rule-Based Fallback Mode active: analyzed locally using deterministic heuristics. External AI analysis was not used.',
    };

    confirmed = extractConfirmedRequirements(originalRequest, sentences);
    unclear = detectAmbiguities(originalRequest, sentences);
    conflicts = detectPotentialConflicts(originalRequest, sentences);
    const missingRes = detectMissingDecisions(originalRequest);
    missing = missingRes.missing;
    areaResults = missingRes.areaResults;
  } else {
    // Allow internal test override only via explicit input._internalProvider in Node tests; otherwise strictly env-configured
    const activeProvider = input._internalProvider || resolveConfiguredAIProvider();
    if (!activeProvider) {
      const err = new Error('ALONE FOX AI service is not configured on the server. You can run Rule-Based Fallback Mode instead.');
      err.statusCode = 503;
      throw err;
    }

    let aiResult;
    if (activeProvider === 'gemini') {
      aiResult = await geminiService.analyzeWithGemini(input);
    } else if (activeProvider === 'adaption') {
      aiResult = await adaptionService.analyzeWithAdaption(input);
    } else if (activeProvider === 'huggingface') {
      aiResult = await huggingfaceService.analyzeWithHuggingFace(input);
    } else {
      const err = new Error('Configured AI integration is invalid.');
      err.statusCode = 500;
      throw err;
    }

    modeMeta = {
      analysis_mode: 'ai',
      mode_label: 'ALONE FOX AI Analysis',
      external_data_processed: true,
      disclosure: 'Analyzed via ALONE FOX configured AI service. Verify findings and evidence before finalizing your brief.',
    };

    const normalized = normalizeAIOutput(aiResult.raw_analysis, originalRequest, sentences);
    confirmed = normalized.confirmed;
    unclear = normalized.unclear;
    missing = normalized.missing;
    conflicts = normalized.conflicts;
    areaResults = normalized.areaResults;
  }

  const clarificationQuestions = generateClarificationQuestions({
    unclear,
    missing,
    conflicts,
  });

  const completeness = evaluateCompleteness(areaResults);

  return {
    project_name: input.project_name,
    project_description: input.project_description || '',
    analysis_status: 'completed',
    analysis_mode: modeMeta.analysis_mode,
    mode_label: modeMeta.mode_label,
    external_data_processed: modeMeta.external_data_processed,
    privacy_disclosure: modeMeta.disclosure,
    processing_time_ms: Date.now() - startedAt,
    original_request: originalRequest,
    sentences,
    confirmed,
    unclear,
    missing,
    conflicts,
    clarification_questions: clarificationQuestions,
    completeness,
  };
}

/**
 * Normalizes AI JSON output into ALONE FOX's strict schema and verifies all evidence quotes
 * against originalRequest using evidenceMapper so unverified/fabricated quotes are flagged.
 */
function normalizeAIOutput(raw, originalRequest, sentences) {
  const rawConfirmed = Array.isArray(raw?.confirmed) ? raw.confirmed : [];
  const rawUnclear = Array.isArray(raw?.unclear) ? raw.unclear : [];
  const rawMissing = Array.isArray(raw?.missing) ? raw.missing : [];
  const rawConflicts = Array.isArray(raw?.conflicts) ? raw.conflicts : [];
  const rawAreas = Array.isArray(raw?.area_assessments) ? raw.area_assessments : [];

  const confirmedMapped = mapFindingsEvidence(
    originalRequest,
    rawConfirmed.map((item, idx) => ({
      id: `REQ-${String(idx + 1).padStart(3, '0')}`,
      description: String(item.description || '').trim(),
      category: String(item.category || 'Functional Requirement').trim(),
      evidence: String(item.evidence || '').trim(),
      explanation: String(item.explanation || '').trim(),
      validation_status: 'pending',
      ai_original: {
        description: String(item.description || '').trim(),
        category: String(item.category || 'Functional Requirement').trim(),
      },
    })),
    sentences,
    'evidence'
  ).filter((item) => item.description.length > 0);

  const unclearMapped = mapFindingsEvidence(
    originalRequest,
    rawUnclear.map((item, idx) => ({
      id: `UNC-${String(idx + 1).padStart(3, '0')}`,
      original_statement: String(item.original_statement || '').trim(),
      explanation: String(item.explanation || '').trim(),
      clarification_needed: String(item.clarification_needed || '').trim(),
      suggested_question: String(item.suggested_question || '').trim(),
      priority: normalizePriorityLabel(item.priority),
      evidence: String(item.original_statement || '').trim(),
      validation_status: 'pending',
      ai_original: {
        original_statement: String(item.original_statement || '').trim(),
        explanation: String(item.explanation || '').trim(),
        clarification_needed: String(item.clarification_needed || '').trim(),
        suggested_question: String(item.suggested_question || '').trim(),
      },
    })),
    sentences,
    'evidence'
  ).filter((item) => item.original_statement.length > 0);

  const missingNormalized = rawMissing
    .map((item, idx) => ({
      id: `MIS-${String(idx + 1).padStart(3, '0')}`,
      area: String(item.area || 'Project Decision').trim(),
      missing_decision: String(item.missing_decision || '').trim(),
      why_it_matters: String(item.why_it_matters || '').trim(),
      priority: normalizePriorityLabel(item.priority),
      suggested_question: String(item.suggested_question || '').trim(),
      evidence: 'No supporting statement exists in the supplied request.',
      evidence_location: {
        sentence_id: null,
        start: null,
        end: null,
        verified: false,
        match_type: 'missing',
      },
      validation_status: 'pending',
      ai_original: {
        missing_decision: String(item.missing_decision || '').trim(),
        why_it_matters: String(item.why_it_matters || '').trim(),
        suggested_question: String(item.suggested_question || '').trim(),
      },
    }))
    .filter((item) => item.missing_decision.length > 0);

  const conflictsNormalized = rawConflicts
    .map((item, idx) => {
      const firstStmt = String(item.first_statement || '').trim();
      const secondStmt = String(item.second_statement || '').trim();
      const locA = locateEvidence(originalRequest, firstStmt, sentences);
      const locB = locateEvidence(originalRequest, secondStmt, sentences);
      return {
        id: `CON-${String(idx + 1).padStart(3, '0')}`,
        classification: 'Potential Conflict',
        first_statement: locA.verified ? locA.matched_text : firstStmt,
        second_statement: locB.verified ? locB.matched_text : secondStmt,
        explanation: String(item.explanation || '').trim(),
        evidence_first: {
          text: locA.verified ? locA.matched_text : firstStmt,
          sentence_id: locA.sentence_id,
          start: locA.start,
          end: locA.end,
          verified: locA.verified,
        },
        evidence_second: {
          text: locB.verified ? locB.matched_text : secondStmt,
          sentence_id: locB.sentence_id,
          start: locB.start,
          end: locB.end,
          verified: locB.verified,
        },
        suggested_question: String(item.suggested_question || '').trim(),
        priority: normalizePriorityLabel(item.priority || 'High'),
        validation_status: 'pending',
        ai_original: {
          first_statement: firstStmt,
          second_statement: secondStmt,
          explanation: String(item.explanation || '').trim(),
          suggested_question: String(item.suggested_question || '').trim(),
        },
      };
    })
    .filter((item) => item.first_statement.length > 0 && item.second_statement.length > 0);

  const areaMap = new Map();
  for (const a of rawAreas) {
    if (a && a.label) {
      areaMap.set(a.label.toLowerCase().trim(), a.status);
    }
  }
  const areaResults = COMPLETENESS_AREAS.map((area) => {
    const matched = areaMap.get(area.label.toLowerCase());
    const status = ['completed', 'unclear', 'missing'].includes(matched) ? matched : 'missing';
    return { key: area.key, label: area.label, status };
  });

  return {
    confirmed: confirmedMapped,
    unclear: unclearMapped,
    missing: missingNormalized,
    conflicts: conflictsNormalized,
    areaResults,
  };
}

function normalizePriorityLabel(p) {
  const val = String(p || '').toLowerCase();
  if (val.includes('crit')) return 'Critical';
  if (val.includes('high')) return 'High';
  if (val.includes('low')) return 'Low';
  return 'Medium';
}

module.exports = {
  getSystemStatus,
  resolveConfiguredAIProvider,
  runAnalysisPipeline,
};
