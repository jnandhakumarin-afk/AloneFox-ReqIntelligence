const express = require('express');
const { validateAnalysisInput } = require('../utils/validation');
const { AppError } = require('../utils/errorHandler');
const { getSystemStatus, runAnalysisPipeline } = require('../services/aiProviderManager');

const router = express.Router();

/**
 * GET /api/analyze/status
 * Returns sanitized AI capability status without exposing provider names, models, or credentials.
 */
router.get('/status', (req, res) => {
  res.json(getSystemStatus());
});

/**
 * POST /api/analyze
 * Runs requirement extraction, four-way classification, evidence mapping,
 * completeness heuristic, and clarification question generation.
 */
router.post('/', async (req, res, next) => {
  try {
    const check = validateAnalysisInput(req.body);
    if (!check.valid) {
      throw new AppError(check.errors.join(' '), 400, {
        validation_errors: check.errors,
      });
    }

    const result = await runAnalysisPipeline(check.sanitized);
    res.json(result);
  } catch (err) {
    if (err.statusCode && err.statusCode >= 400 && err.statusCode !== 400) {
      return next(
        new AppError(
          err.message || 'ALONE FOX AI service is currently unavailable. Please retry or run Rule-Based Fallback Mode.',
          err.statusCode,
          {
            fallback_available: true,
            silent_switch_performed: false,
          }
        )
      );
    }
    next(err);
  }
});

module.exports = router;
