const express = require('express');
const { generateProjectBrief } = require('../services/briefGenerator');
const { AppError } = require('../utils/errorHandler');

const router = express.Router();

/**
 * POST /api/brief/generate
 * Compiles a 15-section editable project brief from a reviewed analysis object.
 */
router.post('/generate', (req, res, next) => {
  try {
    const analysis = req.body;
    if (!analysis || typeof analysis !== 'object') {
      throw new AppError('Analysis payload is required to generate a project brief.', 400);
    }
    if (typeof analysis.original_request !== 'string' || !analysis.original_request.trim()) {
      throw new AppError('Original client request is required in the analysis payload.', 400);
    }

    const brief = generateProjectBrief(analysis);
    res.json(brief);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
