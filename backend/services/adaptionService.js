/**
 * Adaption AI Service.
 * Uses OpenAI-compatible Chat Completions endpoint at https://api.prod.adaptionlabs.ai/api/v1/chat/completions
 */

const {
  ANALYSIS_SYSTEM_INSTRUCTION,
  GEMINI_RESPONSE_SCHEMA,
  buildUserPrompt,
  parseJsonResponse,
} = require('./aiPromptSchema');

const BASE_URL = (process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai/api/v1').replace(/\/$/, '');
const DEFAULT_MODEL = process.env.ADAPTION_MODEL || 'gemma-4-26b-a4b-it';
const TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 30000;

function isConfigured() {
  return Boolean(process.env.ADAPTION_API_KEY && process.env.ADAPTION_API_KEY.trim());
}

/**
 * Runs structured requirement analysis using Adaption AI.
 * @param {{ project_name: string, project_description: string, original_request: string }} payload
 */
async function analyzeWithAdaption(payload) {
  if (!isConfigured()) {
    const err = new Error('Adaption AI API key is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const schemaHint = `\nOutput strictly valid JSON matching this schema (no markdown commentary outside JSON):\n${JSON.stringify(GEMINI_RESPONSE_SCHEMA)}`;
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${process.env.ADAPTION_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages: [
          { role: 'system', content: ANALYSIS_SYSTEM_INSTRUCTION + schemaHint },
          {
            role: 'user',
            content: buildUserPrompt(
              payload.project_name,
              payload.project_description,
              payload.original_request
            ),
          },
        ],
        temperature: 0.1,
        max_tokens: 3000,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data?.error?.message || data?.error || `Adaption AI returned HTTP ${response.status}`;
      const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
      err.statusCode = response.status === 429 ? 429 : 502;
      throw err;
    }

    const content = data?.choices?.[0]?.message?.content;
    const parsed = parseJsonResponse(content);
    return {
      provider: 'adaption',
      provider_label: `Adaption AI (${DEFAULT_MODEL})`,
      model: DEFAULT_MODEL,
      mode: 'ai',
      raw_analysis: parsed,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error(`Adaption AI request timed out after ${TIMEOUT_MS}ms.`);
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  isConfigured,
  analyzeWithAdaption,
  DEFAULT_MODEL,
};
