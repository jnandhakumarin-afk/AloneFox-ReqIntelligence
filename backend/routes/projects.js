const express = require('express');
const { validateProjectImport } = require('../utils/validation');
const { AppError } = require('../utils/errorHandler');

const router = express.Router();

/**
 * POST /api/projects/validate-import
 * Validates an uploaded JSON project file before loading into browser LocalStorage.
 */
router.post('/validate-import', (req, res, next) => {
  try {
    const result = validateProjectImport(req.body);
    if (!result.valid) {
      throw new AppError(result.errors.join(' '), 400, { validation_errors: result.errors });
    }
    res.json({ valid: true, project: req.body });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
