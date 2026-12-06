/**
 * Shared prompt and JSON schema for AI-powered requirement brief analysis.
 * Ensures strict adherence to ALONE FOX principles:
 * - Never invent client requirements
 * - Never treat assumptions as confirmed information
 * - Never fabricate source quotations
 * - Label conflicts conservatively as "Potential Conflict"
 */

const ANALYSIS_SYSTEM_INSTRUCTION = `You are ALONE FOX, an expert Requirements Engineering & NLP Analyst.
Your task is to analyze a raw client project request and produce an evidence-grounded requirement clarification report in strict JSON.

STRICT RULES:
1. NEVER invent client requirements or features not mentioned in the request.
2. NEVER treat assumptions or unstated features as confirmed requirements.
3. Every item in "confirmed", "unclear", and "conflicts" MUST quote an EXACT verbatim substring from the original client request as its evidence. Never paraphrase or fabricate quotes.
4. Distinguish clearly:
   - "confirmed": Explicitly stated, concrete, testable client statements.
   - "unclear": Statements present in the request that use vague, subjective, or underspecified terms (e.g., "modern", "fast", "secure", "easy payment", "etc.") without measurable criteria.
   - "missing": Important software project decisions NOT provided anywhere in the request (e.g., payment gateway, auth method, admin roles, hosting, database, security compliance, maintenance). Do NOT put missing decisions in "confirmed". Set evidence to "No supporting statement exists in the supplied request."
   - "conflicts": Pairs of statements in the request that potentially contradict or create scope ambiguity (e.g., broad nationwide delivery vs restricted initial launch region). Label conservatively as potential conflicts.
5. Evaluate the 13 completeness areas: Project Objective, Target Users, Core Functionality, Platform, User Authentication, User Roles, Database Requirements, Payment Requirements, Security Requirements, Third-Party Integrations, Performance Expectations, Deployment Expectations, Maintenance Expectations. For each area, set status to "completed", "unclear", or "missing".
6. Keep clarification questions simple, context-aware, non-duplicated, and relevant to identified gaps.`;

const GEMINI_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    confirmed: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          category: { type: 'string' },
          evidence: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['description', 'category', 'evidence', 'explanation'],
      },
    },
    unclear: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original_statement: { type: 'string' },
          explanation: { type: 'string' },
          clarification_needed: { type: 'string' },
          suggested_question: { type: 'string' },
          priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
        },
        required: ['original_statement', 'explanation', 'clarification_needed', 'suggested_question', 'priority'],
      },
    },
    missing: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          area: { type: 'string' },
          missing_decision: { type: 'string' },
          why_it_matters: { type: 'string' },
          priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
          suggested_question: { type: 'string' },
        },
        required: ['area', 'missing_decision', 'why_it_matters', 'priority', 'suggested_question'],
      },
    },
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          first_statement: { type: 'string' },
          second_statement: { type: 'string' },
          explanation: { type: 'string' },
          suggested_question: { type: 'string' },
          priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
        },
        required: ['first_statement', 'second_statement', 'explanation', 'suggested_question', 'priority'],
      },
    },
    area_assessments: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          status: { type: 'string', enum: ['completed', 'unclear', 'missing'] },
        },
        required: ['label', 'status'],
      },
    },
  },
  required: ['confirmed', 'unclear', 'missing', 'conflicts', 'area_assessments'],
};

function buildUserPrompt(projectName, projectDescription, originalRequest) {
  return [
    `Project Name: ${projectName}`,
    projectDescription ? `Project Description: ${projectDescription}` : null,
    '--- ORIGINAL CLIENT REQUEST (DO NOT REWRITE QUOTES) ---',
    originalRequest,
    '--- END REQUEST ---',
    'Return ONLY valid JSON matching the required schema.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Safely parses JSON from an LLM response (handling optional markdown code fences).
 * @param {string} rawText
 * @returns {object}
 */
function parseJsonResponse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('AI provider returned an empty response.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

module.exports = {
  ANALYSIS_SYSTEM_INSTRUCTION,
  GEMINI_RESPONSE_SCHEMA,
  buildUserPrompt,
  parseJsonResponse,
};
