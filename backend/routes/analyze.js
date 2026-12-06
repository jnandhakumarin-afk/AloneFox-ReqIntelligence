const express = require('express');
const { validateAnalysisInput } = require('../utils/validation');
const { AppError } = require('../utils/errorHandler');
const { getProviderStatus, runAnalysisPipeline } = require('../services/aiProviderManager');

const router = express.Router();

/**
 * GET /api/analyze/providers
 * Returns configured status of each provider without exposing any API secrets.
 */
router.get('/providers', (req, res) => {
  res.json({
    providers: getProviderStatus(),
    rules: {
      silent_switching: false,
      explicit_fallback_required: true,
    },
  });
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
    // Provide structured fallback guidance when an external provider fails
    if (err.statusCode && err.statusCode >= 400 && err.statusCode !== 400) {
      return next(
        new AppError(err.message, err.statusCode, {
          failed_provider: req.body?.provider || 'gemini',
          fallback_options: ['gemini', 'adaption', 'rule-based'].filter(
            (p) => p !== req.body?.provider
          ),
          silent_switch_performed: false,
        })
      );
    }
    next(err);
  }
});

module.exports = router;
