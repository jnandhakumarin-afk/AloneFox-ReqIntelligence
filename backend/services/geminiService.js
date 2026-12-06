/**
 * Google Gemini API Service using official @google/genai SDK (Interactions API).
 * Configured internally on the backend via GEMINI_API_KEY and GEMINI_MODEL.
 */

const { GoogleGenAI } = require('@google/genai');
const {
  ANALYSIS_SYSTEM_INSTRUCTION,
  GEMINI_RESPONSE_SCHEMA,
  buildUserPrompt,
  parseJsonResponse,
} = require('./aiPromptSchema');

const FAST_MODEL = 'gemini-3.5-flash-lite';
const DEFAULT_MODEL = process.env.GEMINI_MODEL || FAST_MODEL;
const TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 50000;

function isConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

async function callGeminiModel(client, model, prompt, timeoutMs) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('AI analysis request timed out.');
      err.statusCode = 504;
      reject(err);
    }, timeoutMs);
  });

  try {
    const apiPromise = client.interactions.create({
      model,
      system_instruction: ANALYSIS_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: {
        temperature: 0.1,
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GEMINI_RESPONSE_SCHEMA,
      },
    });

    return await Promise.race([apiPromise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs structured requirement analysis using Gemini Interactions API.
 * @param {{ project_name: string, project_description: string, original_request: string }} payload
 */
async function analyzeWithGemini(payload) {
  if (!isConfigured()) {
    const err = new Error('AI service credentials are not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const prompt = buildUserPrompt(
    payload.project_name,
    payload.project_description,
    payload.original_request
  );

  let interaction;
  let usedModel = DEFAULT_MODEL;

  try {
    const firstTimeout = DEFAULT_MODEL === FAST_MODEL ? TIMEOUT_MS : Math.min(TIMEOUT_MS, 20000);
    interaction = await callGeminiModel(client, DEFAULT_MODEL, prompt, firstTimeout);
  } catch (err) {
    const status = err?.status || err?.statusCode;
    // Same-provider fast-model recovery only when primary model experiences temporary overload/timeout
    if (DEFAULT_MODEL !== FAST_MODEL && (status === 503 || status === 504 || status === 429)) {
      usedModel = FAST_MODEL;
      interaction = await callGeminiModel(client, FAST_MODEL, prompt, Math.min(TIMEOUT_MS, 25000));
    } else {
      const wrapped = new Error('AI analysis service is temporarily unavailable. Please retry or use Rule-Based Fallback Mode.');
      wrapped.statusCode = status === 504 ? 504 : 503;
      throw wrapped;
    }
  }

  if (!interaction || !interaction.output_text) {
    const err = new Error('AI service returned an empty analysis output.');
    err.statusCode = 502;
    throw err;
  }

  const parsed = parseJsonResponse(interaction.output_text);
  return {
    provider: 'gemini',
    model: usedModel,
    mode: 'ai',
    raw_analysis: parsed,
  };
}

module.exports = {
  isConfigured,
  analyzeWithGemini,
  DEFAULT_MODEL,
};
