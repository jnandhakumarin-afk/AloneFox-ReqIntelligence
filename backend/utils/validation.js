/**
 * Request & payload validation utilities for ALONE FOX.
 */

const MAX_REQUEST_CHARS = Number(process.env.MAX_REQUEST_CHARS) || 25000;
const MIN_REQUEST_CHARS = 5;

/**
 * Validates an analysis request payload.
 * Provider selection is handled internally on the backend; clients only request
 * standard AI analysis ('ai') or explicit deterministic fallback ('fallback').
 * @param {object} body
 * @returns {{ valid: boolean, errors: string[], sanitized: { project_name: string, project_description: string, original_request: string, mode: 'ai'|'fallback' } | null }}
 */
function validateAnalysisInput(body) {
  const errors = [];
  if (!body || typeof body !== 'object') {
    return {
      valid: false,
      errors: ['Request body must be a JSON object.'],
      sanitized: null,
    };
  }

  const rawRequest = typeof body.original_request === 'string' ? body.original_request : '';
  const trimmedRequest = rawRequest.trim();

  if (!trimmedRequest) {
    errors.push('Client request text cannot be empty.');
  } else if (trimmedRequest.length < MIN_REQUEST_CHARS) {
    errors.push(`Client request must be at least ${MIN_REQUEST_CHARS} characters long.`);
  } else if (rawRequest.length > MAX_REQUEST_CHARS) {
    errors.push(`Client request exceeds maximum allowed length of ${MAX_REQUEST_CHARS} characters.`);
  }

  const projectName = typeof body.project_name === 'string' && body.project_name.trim()
    ? body.project_name.trim().slice(0, 140)
    : 'Untitled Project Review';

  const projectDescription = typeof body.project_description === 'string'
    ? body.project_description.trim().slice(0, 1000)
    : '';

  const allowedModes = ['ai', 'fallback', 'rule-based'];
  let mode = 'ai';
  if (body.mode !== undefined) {
    if (typeof body.mode !== 'string' || !allowedModes.includes(body.mode)) {
      errors.push(`Unsupported analysis mode "${body.mode}". Allowed: ai, fallback.`);
    } else {
      mode = body.mode === 'rule-based' ? 'fallback' : body.mode;
    }
  } else if (body.provider === 'rule-based') {
    mode = 'fallback';
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      project_name: projectName,
      project_description: projectDescription,
      original_request: rawRequest,
      mode,
    },
  };
}

/**
 * Validates a project JSON import payload.
 * @param {object} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateProjectImport(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['Imported JSON must be a project object.'] };
  }
  if (typeof data.project_name !== 'string' || !data.project_name.trim()) {
    errors.push('Project JSON must include a non-empty "project_name".');
  }
  const hasTopRequest = typeof data.original_request === 'string';
  const hasAnalysisRequest = typeof data.analysis?.original_request === 'string';
  if (!hasTopRequest && !hasAnalysisRequest) {
    errors.push('Project JSON must include "original_request" as a string.');
  }
  return { valid: errors.length === 0, errors };
}

module.exports = {
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
  validateAnalysisInput,
  validateProjectImport,
};
