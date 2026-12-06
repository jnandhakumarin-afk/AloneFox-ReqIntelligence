/**
 * Centralized safe error handling for Express routes.
 * Never exposes stack traces or API secrets to clients.
 */

class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} statusCode
   * @param {object} [details]
   */
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Redacts potential API key patterns from any message before returning to clients.
 * @param {string} text
 * @returns {string}
 */
function redactSecrets(text) {
  if (typeof text !== 'string') return 'An unexpected error occurred.';
  return text
    .replace(/AQ\.[A-Za-z0-9_\-]+/g, '[REDACTED_KEY]')
    .replace(/hf_[A-Za-z0-9]+/g, '[REDACTED_KEY]')
    .replace(/pt_live_[A-Za-z0-9]+/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]');
}

/**
 * Express error middleware.
 */
function errorHandler(err, req, res, _next) {
  const statusCode = err instanceof AppError ? err.statusCode : (err.statusCode || 500);
  const safeMessage = redactSecrets(err.message || 'Internal server error');

  const payload = {
    error: true,
    message: safeMessage,
    status: statusCode,
  };

  if (err.details && typeof err.details === 'object') {
    payload.details = err.details;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  redactSecrets,
  errorHandler,
};
