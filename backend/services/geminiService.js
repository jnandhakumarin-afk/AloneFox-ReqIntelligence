/**
 * Google Gemini API Service using official @google/genai SDK (Interactions API).
 * Model: gemini-4-hydrogen (default)
 */

const { GoogleGenAI } = require('@google/genai');
const {
  ANALYSIS_SYSTEM_INSTRUCTION,
  GEMINI_RESPONSE_SCHEMA,
  buildUserPrompt,
  parseJsonResponse,
} = require('./aiPromptSchema');

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
const TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 30000;

function isConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

/**
 * Runs structured requirement analysis using Gemini Interactions API.
 * @param {{ project_name: string, project_description: string, original_request: string }} payload
 */
async function analyzeWithGemini(payload) {
  if (!isConfigured()) {
    const err = new Error('Gemini API key is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const prompt = buildUserPrompt(
    payload.project_name,
    payload.project_description,
    payload.original_request
  );

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => {
      const err = new Error(`Gemini API request timed out after ${TIMEOUT_MS}ms.`);
      err.statusCode = 504;
      reject(err);
    }, TIMEOUT_MS);
  });

  const apiPromise = client.interactions.create({
    model: DEFAULT_MODEL,
    system_instruction: ANALYSIS_SYSTEM_INSTRUCTION,
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: GEMINI_RESPONSE_SCHEMA,
    },
  });

  const interaction = await Promise.race([apiPromise, timeoutPromise]);
  if (!interaction || !interaction.output_text) {
    const err = new Error('Gemini API returned an empty interaction output.');
    err.statusCode = 502;
    throw err;
  }

  const parsed = parseJsonResponse(interaction.output_text);
  return {
    provider: 'gemini',
    provider_label: `Google Gemini (${DEFAULT_MODEL})`,
    model: DEFAULT_MODEL,
    mode: 'ai',
    raw_analysis: parsed,
  };
}

module.exports = {
  isConfigured,
  analyzeWithGemini,
  DEFAULT_MODEL,
};
