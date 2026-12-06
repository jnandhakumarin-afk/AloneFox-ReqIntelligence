/**
 * AI Provider Manager & Full Requirement Analysis Pipeline.
 * Never silently switches providers when an explicitly requested provider fails.
 * Always validates AI-quoted evidence against the immutable original request.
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
 * Returns non-secret configuration status of all providers.
 */
function getProviderStatus() {
  return {
    gemini: {
      id: 'gemini',
      name: 'Google Gemini',
      configured: geminiService.isConfigured(),
      model: geminiService.DEFAULT_MODEL,
      external_data_transfer: true,
    },
    adaption: {
      id: 'adaption',
      name: 'Adaption AI',
      configured: adaptionService.isConfigured(),
      model: adaptionService.DEFAULT_MODEL,
      external_data_transfer: true,
    },
    huggingface: {
      id: 'huggingface',
      name: 'Hugging Face Inference',
      configured: huggingfaceService.isConfigured(),
      model: huggingfaceService.DEFAULT_MODEL,
      external_data_transfer: true,
    },
    'rule-based': {
      id: 'rule-based',
      name: 'Rule-Based Local NLP',
      configured: true,
      model: 'deterministic-re-heuristics-v1',
      external_data_transfer: false,
    },
  };
}

/**
 * Executes the full end-to-end requirement clarification pipeline.
 * @param {{ project_name: string, project_description: string, original_request: string, provider: string }} input
 * @returns {Promise<object>}
 */
async function runAnalysisPipeline(input) {
  const startedAt = Date.now();
  const originalRequest = input.original_request;
  const sentences = segmentSentences(originalRequest);

  let providerMeta;
  let confirmed = [];
  let unclear = [];
  let missing = [];
  let conflicts = [];
  let areaResults = [];

  if (input.provider === 'rule-based') {
    providerMeta = {
      provider: 'rule-based',
      provider_label: 'Rule-Based Local NLP (Fallback / Offline Mode)',
      model: 'deterministic-re-heuristics-v1',
      mode: 'rule-based',
      external_data_processed: false,
      disclosure: 'Processed locally using deterministic NLP rules without sending client text to external AI APIs.',
    };

    confirmed = extractConfirmedRequirements(originalRequest, sentences);
    unclear = detectAmbiguities(originalRequest, sentences);
    conflicts = detectPotentialConflicts(originalRequest, sentences);
    const missingRes = detectMissingDecisions(originalRequest);
    missing = missingRes.missing;
    areaResults = missingRes.areaResults;
  } else {
    let aiResult;
    if (input.provider === 'gemini') {
      aiResult = await geminiService.analyzeWithGemini(input);
    } else if (input.provider === 'huggingface') {
      aiResult = await huggingfaceService.analyzeWithHuggingFace(input);
    } else if (input.provider === 'adaption') {
      aiResult = await adaptionService.analyzeWithAdaption(input);
    } else {
      const err = new Error(`Unsupported provider "${input.provider}".`);
      err.statusCode = 400;
      throw err;
    }

    providerMeta = {
      provider: aiResult.provider,
      provider_label: aiResult.provider_label,
      model: aiResult.model,
      mode: 'ai',
      external_data_processed: true,
      disclosure: `Client request text was transmitted to ${aiResult.provider_label} for analysis.`,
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
    project_description: input.project_description,
    analysis_status: 'completed',
    provider: providerMeta.provider,
    provider_label: providerMeta.provider_label,
    model: providerMeta.model,
    analysis_mode: providerMeta.mode,
    external_data_processed: providerMeta.external_data_processed,
    privacy_disclosure: providerMeta.disclosure,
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

  // Align area assessments to the canonical 13 areas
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
  getProviderStatus,
  runAnalysisPipeline,
};
