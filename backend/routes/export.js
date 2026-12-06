const express = require('express');
const PDFDocument = require('pdfkit');
const { AppError } = require('../utils/errorHandler');
const { generateProjectBrief } = require('../services/briefGenerator');

const router = express.Router();

/**
 * POST /api/export/pdf
 * Generates a formatted, multi-page PDF report of the reviewed Project Brief.
 * Auto-builds brief sections from analysis if brief is not pre-populated.
 */
router.post('/pdf', (req, res, next) => {
  try {
    const { project_name, brief: rawBrief, analysis } = req.body || {};
    if (!rawBrief && !analysis) {
      throw new AppError('Brief or analysis payload is required for PDF export.', 400);
    }

    const brief =
      rawBrief && Array.isArray(rawBrief.sections) && rawBrief.sections.length > 0
        ? rawBrief
        : analysis
          ? generateProjectBrief(analysis)
          : null;

    if (!brief || !Array.isArray(brief.sections) || brief.sections.length === 0) {
      throw new AppError('Cannot export an empty project brief.', 400);
    }

    const title = (project_name || brief.project_name || analysis?.project_name || 'Alone Fox Project Brief').trim();
    const safeFileName = title.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '_').slice(0, 60) || 'alone_fox_brief';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}.pdf"`);

    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true });
    doc.pipe(res);

    // Header Banner
    doc.rect(0, 0, doc.page.width, 92).fill('#0f172a');
    doc.fillColor('#f8fafc').fontSize(20).font('Helvetica-Bold').text('ALONE FOX — PROJECT BRIEF', 50, 26);
    doc.fillColor('#c4b5fd').fontSize(10).font('Helvetica').text('From Vague Ideas to Clear Requirements  |  Evidence-Driven Review Report', 50, 54);

    // Metadata block
    doc.y = 112;
    doc.fillColor('#0f172a').fontSize(15).font('Helvetica-Bold').text(title);
    doc.moveDown(0.35);

    const modeLabel = analysis?.mode_label || brief.mode_label || 'ALONE FOX Review';
    const statusLabel = brief.review_status || 'Reviewed';
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text(
      `Generated: ${new Date().toISOString()}   |   Mode: ${modeLabel}   |   Status: ${statusLabel}`
    );

    if (analysis) {
      const cCount = (analysis.confirmed || []).filter((x) => x.validation_status !== 'rejected').length;
      const uCount = (analysis.unclear || []).filter((x) => x.validation_status !== 'rejected').length;
      const mCount = (analysis.missing || []).filter((x) => x.validation_status !== 'rejected').length;
      const kCount = (analysis.conflicts || []).filter((x) => x.validation_status !== 'rejected').length;
      doc.moveDown(0.4);
      doc.fillColor('#312e81').fontSize(9.5).font('Helvetica-Bold').text(
        `Summary: ${cCount} Confirmed  |  ${uCount} Unclear  |  ${mCount} Missing Decisions  |  ${kCount} Potential Conflicts`
      );
    }

    doc.moveDown(1);
    doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor('#cbd5e1').stroke();
    doc.moveDown(0.8);

    for (const sec of brief.sections) {
      if (doc.y > doc.page.height - 120) {
        doc.addPage();
      }
      doc.fillColor('#312e81').fontSize(11).font('Helvetica-Bold').text(sec.title || 'Section');
      doc.moveDown(0.25);
      doc.fillColor('#1e293b').fontSize(9.5).font('Helvetica').text(String(sec.content || '—'), {
        lineGap: 3,
      });
      doc.moveDown(0.9);
    }

    // Add page numbers in footers across all buffered pages
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(
        `ALONE FOX — ReqIntelligence   |   Page ${i + 1} of ${range.count}`,
        50,
        doc.page.height - 32,
        { align: 'center', width: doc.page.width - 100 }
      );
    }

    doc.end();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/export/json
 * Validates and formats a complete JSON export bundle without provider internals.
 */
router.post('/json', (req, res, next) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new AppError('Export payload must be a JSON object.', 400);
    }
    if (!payload.project_name && !payload.analysis && !payload.brief) {
      throw new AppError('Export payload is empty.', 400);
    }

    const title = String(payload.project_name || 'alone_fox_project').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 60);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${title}.json"`);
    res.send(
      JSON.stringify(
        {
          exported_by: 'ALONE FOX — ReqIntelligence',
          exported_at: new Date().toISOString(),
          ...payload,
        },
        null,
        2
      )
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
