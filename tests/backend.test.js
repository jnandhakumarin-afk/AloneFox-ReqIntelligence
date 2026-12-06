const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const app = require('../backend/server');
const { runAnalysisPipeline } = require('../backend/services/aiProviderManager');
const { generateProjectBrief } = require('../backend/services/briefGenerator');
const { validateAnalysisInput } = require('../backend/utils/validation');
const { redactSecrets } = require('../backend/utils/errorHandler');

function requestRaw(server, method, reqPath, body) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path: reqPath,
        method,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
          : {},
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('TC 1-4: Clear, Vague, Missing, and Potential Conflict in Rule-Based Fallback Mode', async () => {
  const sampleText =
    'Customers should be able to register using their email address. ' +
    'I need an e-commerce website where customers can buy products. ' +
    'It should be modern, fast and secure. ' +
    'Delivery should be available across India, but initially I want to launch only in Tamil Nadu. ' +
    'Customers should have an easy payment option.';

  const res = await runAnalysisPipeline({
    project_name: 'Tamil Nadu E-Commerce',
    project_description: 'Sample client brief',
    original_request: sampleText,
    mode: 'fallback',
  });

  assert.equal(res.analysis_status, 'completed');
  assert.equal(res.analysis_mode, 'rule-based-fallback');
  assert.equal(res.original_request, sampleText);
  assert.ok(res.confirmed.length >= 1);
  assert.ok(res.unclear.length >= 2);
  assert.ok(res.missing.length >= 3);
  assert.ok(res.conflicts.length >= 1);
  assert.equal(res.conflicts[0].classification, 'Potential Conflict');
  assert.ok(res.missing.every((m) => m.evidence === 'No supporting statement exists in the supplied request.'));
  assert.ok(res.clarification_questions.length >= 3);
  assert.equal(res.completeness.is_heuristic, true);
});

test('TC 5 & 6: Short Request & Empty/Invalid Input Handling', async () => {
  const shortRes = await runAnalysisPipeline({
    project_name: 'Tiny Brief',
    project_description: '',
    original_request: 'Need a fast app.',
    mode: 'fallback',
  });
  assert.equal(shortRes.confirmed.length, 0);
  assert.ok(shortRes.unclear.length >= 1);

  const emptyCheck = validateAnalysisInput({
    project_name: 'Empty',
    original_request: '   ',
    mode: 'ai',
  });
  assert.equal(emptyCheck.valid, false);

  const badModeCheck = validateAnalysisInput({
    project_name: 'Bad Mode',
    original_request: 'Valid text here.',
    mode: 'invalid-mode',
  });
  assert.equal(badModeCheck.valid, false);
});

test('TC 7: AI Failure does not silently switch providers, redacts secrets, and hides provider names', async () => {
  const dummyGemini = 'AQ.' + 'DummyTestKeyForRedactionCheck123456';
  const dummyHf = 'hf_' + 'DummyTestTokenForRedactionCheck1234';
  const dummyAdaption = 'pt_live_' + 'DummyAdaptionKey123456';
  const redacted = redactSecrets(`Failed with ${dummyGemini} and ${dummyHf} and ${dummyAdaption}`);
  assert.ok(!redacted.includes('DummyTestKeyForRedactionCheck'));
  assert.ok(!redacted.includes('DummyTestTokenForRedactionCheck'));
  assert.ok(!redacted.includes('DummyAdaptionKey'));

  // Simulate unavailable AI service by temporarily unsetting AI_PROVIDER=huggingface (returns 402 error without silent switch)
  const prevProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = 'huggingface';
  const server = app.listen(0);
  try {
    const failResp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'Unavailable AI Test',
      original_request: 'Users must sign in with email and password.',
      mode: 'ai',
    });
    assert.ok(failResp.status >= 400);
    const bodyText = failResp.body.toString('utf8');
    const body = JSON.parse(bodyText);
    assert.equal(body.error, true);
    assert.equal(body.details?.silent_switch_performed, false);
    assert.equal(body.details?.fallback_available, true);
    assert.ok(!/gemini|adaption|hugging\s*face/i.test(bodyText), 'Must not expose provider names in API error');

    const statusResp = await requestRaw(server, 'GET', '/api/analyze/status');
    assert.equal(statusResp.status, 200);
    const statusText = statusResp.body.toString('utf8');
    assert.ok(!/gemini|adaption|hugging\s*face/i.test(statusText), 'Must not expose provider names in /status');
  } finally {
    if (prevProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = prevProvider;
    server.close();
  }
});

test('TC 8: Live AI Analysis with backend-configured service', async () => {
  const server = app.listen(0);
  try {
    const resp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'Live AI Brief Test',
      original_request: 'Customers can register with email and buy products. The app must be modern and fast.',
      mode: 'ai',
    });
    assert.equal(resp.status, 200);
    const data = JSON.parse(resp.body.toString('utf8'));
    assert.equal(data.analysis_mode, 'ai');
    assert.equal(data.mode_label, 'ALONE FOX AI Analysis');
    assert.ok(!/gemini|adaption|hugging\s*face/i.test(JSON.stringify({ mode_label: data.mode_label, privacy_disclosure: data.privacy_disclosure })));
    assert.ok(Array.isArray(data.confirmed));
    assert.ok(Array.isArray(data.unclear));
    assert.ok(Array.isArray(data.missing));
    assert.ok(Array.isArray(data.conflicts));
  } finally {
    server.close();
  }
});

test('TC 9-12 & 19-20: Brief Generation, PDF Export (with & without brief), JSON Export/Import & No Provider Names in Frontend', async () => {
  const server = app.listen(0);
  try {
    const analyzeResp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'HTTP Test Project',
      original_request: 'Customers should be able to register using their email address. The UI should be modern.',
      mode: 'fallback',
    });
    assert.equal(analyzeResp.status, 200);
    const analysis = JSON.parse(analyzeResp.body.toString('utf8'));

    if (analysis.confirmed.length > 0) {
      analysis.confirmed[0].validation_status = 'confirmed';
    }

    const briefResp = await requestRaw(server, 'POST', '/api/brief/generate', analysis);
    assert.equal(briefResp.status, 200);
    const brief = JSON.parse(briefResp.body.toString('utf8'));
    assert.equal(brief.sections.length, 15);

    // PDF export with explicit brief
    const pdfResp = await requestRaw(server, 'POST', '/api/export/pdf', {
      project_name: 'HTTP Test Project',
      brief,
      analysis,
    });
    assert.equal(pdfResp.status, 200);
    assert.ok(pdfResp.headers['content-type'].includes('application/pdf'));
    assert.equal(pdfResp.body.slice(0, 4).toString('utf8'), '%PDF');
    assert.ok(pdfResp.body.length > 1500, 'PDF must contain full formatted content');

    // PDF export directly from analysis (without pre-generated brief)
    const pdfDirectResp = await requestRaw(server, 'POST', '/api/export/pdf', {
      project_name: 'Direct Export Test',
      analysis,
    });
    assert.equal(pdfDirectResp.status, 200);
    assert.equal(pdfDirectResp.body.slice(0, 4).toString('utf8'), '%PDF');
    assert.ok(pdfDirectResp.body.length > 1500);

    // JSON export & import validation
    const jsonResp = await requestRaw(server, 'POST', '/api/export/json', {
      project_name: 'HTTP Test Project',
      original_request: analysis.original_request,
      analysis,
      brief,
    });
    assert.equal(jsonResp.status, 200);
    const exported = JSON.parse(jsonResp.body.toString('utf8'));
    assert.equal(exported.project_name, 'HTTP Test Project');

    const importResp = await requestRaw(server, 'POST', '/api/projects/validate-import', exported);
    assert.equal(importResp.status, 200);
    assert.equal(JSON.parse(importResp.body.toString('utf8')).valid, true);

    const badImportResp = await requestRaw(server, 'POST', '/api/projects/validate-import', { invalid: true });
    assert.equal(badImportResp.status, 400);

    // Serve all frontend pages & verify zero AI provider names or secrets in frontend files
    for (const page of ['/', '/dashboard.html', '/review.html', '/analysis.html', '/brief.html', '/projects.html', '/settings.html']) {
      const pageResp = await requestRaw(server, 'GET', page);
      assert.equal(pageResp.status, 200, `${page} must return 200`);
    }

    const frontendDir = path.join(__dirname, '..', 'frontend');
    for (const f of fs.readdirSync(frontendDir, { recursive: true })) {
      const full = path.join(frontendDir, f);
      if (fs.statSync(full).isFile() && /\.(html|js|css)$/i.test(f)) {
        const content = fs.readFileSync(full, 'utf8');
        assert.ok(!/\b(gemini|hugging\s*face|adaption)\b/i.test(content), `Provider name leaked in frontend/${f}`);
        if (process.env.GEMINI_API_KEY) assert.ok(!content.includes(process.env.GEMINI_API_KEY), `Secret leaked in ${f}`);
        if (process.env.HF_API_TOKEN) assert.ok(!content.includes(process.env.HF_API_TOKEN), `Secret leaked in ${f}`);
        if (process.env.ADAPTION_API_KEY) assert.ok(!content.includes(process.env.ADAPTION_API_KEY), `Secret leaked in ${f}`);
      }
    }
  } finally {
    server.close();
  }
});
