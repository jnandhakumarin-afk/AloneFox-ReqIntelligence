const express = require('express');
const PDFDocument = require('pdfkit');
const { AppError } = require('../utils/errorHandler');

const router = express.Router();

/**
 * POST /api/export/pdf
 * Generates a formatted PDF report of the reviewed Project Brief.
 */
router.post('/pdf', (req, res, next) => {
  try {
    const { project_name, brief, analysis } = req.body || {};
    if (!brief && !analysis) {
      throw new AppError('Brief or analysis payload is required for PDF export.', 400);
    }

    const title = (project_name || brief?.project_name || analysis?.project_name || 'Alone Fox Project Brief').trim();
    const safeFileName = title.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').slice(0, 60) || 'alone_fox_brief';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}.pdf"`);

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Header Banner
    doc.rect(0, 0, doc.page.width, 92).fill('#0f172a');
    doc.fillColor('#f8fafc').fontSize(20).font('Helvetica-Bold').text('ALONE FOX — PROJECT BRIEF', 50, 26);
    doc.fillColor('#c4b5fd').fontSize(10).font('Helvetica').text('From Vague Ideas to Clear Requirements  |  Evidence-Driven Review Report', 50, 54);
    doc.moveDown(2);

    // Metadata block
    doc.y = 112;
    doc.fillColor('#0f172a').fontSize(14).font('Helvetica-Bold').text(title);
    doc.moveDown(0.3);
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text(
      `Generated: ${new Date().toISOString()}   |   Provider: ${analysis?.provider_label || brief?.provider || 'Reviewed Brief'}   |   Status: ${brief?.review_status || 'Reviewed'}`
    );
    doc.moveDown(1);

    const sections = Array.isArray(brief?.sections) ? brief.sections : [];
    for (const sec of sections) {
      if (doc.y > doc.page.height - 120) {
        doc.addPage();
      }
      doc.fillColor('#312e81').fontSize(11).font('Helvetica-Bold').text(sec.title || 'Section');
      doc.moveDown(0.2);
      doc.fillColor('#1e293b').fontSize(9.5).font('Helvetica').text(String(sec.content || '—'), {
        lineGap: 3,
      });
      doc.moveDown(0.8);
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/export/json
 * Validates and formats a complete JSON export bundle.
 */
router.post('/json', (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      throw new AppError('Export payload must be a JSON object.', 400);
    }

    const title = String(payload.project_name || 'alone_fox_project').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 60);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${title}.json"`);
    res.send(JSON.stringify({
      exported_by: 'ALONE FOX Brief Review Tool',
      exported_at: new Date().toISOString(),
      ...payload,
    }, null, 2));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
