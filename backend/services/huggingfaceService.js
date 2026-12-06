/**
 * Hugging Face Inference Providers Service.
 * Uses OpenAI-compatible router endpoint: https://router.huggingface.co/v1/chat/completions
 */

const {
  ANALYSIS_SYSTEM_INSTRUCTION,
  GEMINI_RESPONSE_SCHEMA,
  buildUserPrompt,
  parseJsonResponse,
} = require('./aiPromptSchema');

const HF_URL = 'https://router.huggingface.co/v1/chat/completions';
const DEFAULT_MODEL = process.env.HF_MODEL || 'Qwen/Qwen2.5-72B-Instruct';
const TIMEOUT_MS = Number(process.env.PROVIDER_TIMEOUT_MS) || 30000;

function isConfigured() {
  return Boolean(process.env.HF_API_TOKEN && process.env.HF_API_TOKEN.trim());
}

/**
 * Runs structured requirement analysis via Hugging Face Inference Providers.
 * @param {{ project_name: string, project_description: string, original_request: string }} payload
 */
async function analyzeWithHuggingFace(payload) {
  if (!isConfigured()) {
    const err = new Error('Hugging Face API token is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const schemaHint = `\nOutput strictly valid JSON matching this schema:\n${JSON.stringify(GEMINI_RESPONSE_SCHEMA)}`;
    const response = await fetch(HF_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${process.env.HF_API_TOKEN}`,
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
        max_tokens: 2500,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const msg = data?.error?.message || data?.error || `Hugging Face API returned HTTP ${response.status}`;
      const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
      err.statusCode = response.status === 429 ? 429 : 502;
      throw err;
    }

    const content = data?.choices?.[0]?.message?.content;
    const parsed = parseJsonResponse(content);
    return {
      provider: 'huggingface',
      provider_label: `Hugging Face (${DEFAULT_MODEL})`,
      model: DEFAULT_MODEL,
      mode: 'ai',
      raw_analysis: parsed,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error(`Hugging Face API request timed out after ${TIMEOUT_MS}ms.`);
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
  analyzeWithHuggingFace,
  DEFAULT_MODEL,
};
