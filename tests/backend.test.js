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

test('Test Case 1, 2, 3, 4: Clear, Vague, Missing, and Potential Conflict in Rule-Based Pipeline', async () => {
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
    provider: 'rule-based',
  });

  assert.equal(res.analysis_status, 'completed');
  assert.equal(res.provider, 'rule-based');
  assert.equal(res.original_request, sampleText, 'Original request must stay untouched');
  assert.ok(res.confirmed.length >= 1, 'Should extract explicit registration/buy requirements');
  assert.ok(res.unclear.length >= 2, 'Should flag modern/fast/secure/easy payment');
  assert.ok(res.missing.length >= 3, 'Should identify missing decisions');
  assert.ok(res.conflicts.length >= 1, 'Should flag India vs Tamil Nadu scope potential conflict');
  assert.equal(res.conflicts[0].classification, 'Potential Conflict');
  assert.ok(res.missing.every((m) => m.evidence === 'No supporting statement exists in the supplied request.'));
  assert.ok(res.clarification_questions.length >= 3);
  assert.equal(res.completeness.is_heuristic, true);
});

test('Test Case 5: Short Request does not invent confirmed requirements', async () => {
  const res = await runAnalysisPipeline({
    project_name: 'Tiny Brief',
    project_description: '',
    original_request: 'Need a fast app.',
    provider: 'rule-based',
  });

  assert.equal(res.confirmed.length, 0, 'Must not fabricate confirmed requirements from vague short request');
  assert.ok(res.unclear.length >= 1);
  assert.ok(res.missing.length >= 5);
});

test('Test Case 6: Empty Input fails validation cleanly', () => {
  const emptyCheck = validateAnalysisInput({
    project_name: 'Empty',
    original_request: '   ',
    provider: 'rule-based',
  });
  assert.equal(emptyCheck.valid, false);
  assert.ok(emptyCheck.errors[0].includes('empty'));
});

test('Test Case 7: API Failure does not silently switch providers & redacts secrets', async () => {
  const dummyGemini = 'AQ.' + 'DummyTestKeyForRedactionCheck123456';
  const dummyHf = 'hf_' + 'DummyTestTokenForRedactionCheck1234';
  const dummyAdaption = 'pt_live_' + 'DummyAdaptionKey123456';
  const redacted = redactSecrets(`Failed with ${dummyGemini} and ${dummyHf} and ${dummyAdaption}`);
  assert.ok(!redacted.includes('DummyTestKeyForRedactionCheck'));
  assert.ok(!redacted.includes('DummyTestTokenForRedactionCheck'));
  assert.ok(!redacted.includes('DummyAdaptionKey'));

  const server = app.listen(0);
  try {
    const resp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'Unsupported Provider Test',
      original_request: 'Users must sign in with email.',
      provider: 'unsupported-xyz',
    });
    assert.equal(resp.status, 400);

    // Hugging Face token lacks Inference Providers credits -> verify explicit error & fallback options without silent switch
    const hfResp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'HF Failure Test',
      original_request: 'Users must sign in with email.',
      provider: 'huggingface',
    });
    assert.ok(hfResp.status >= 400);
    const hfBody = JSON.parse(hfResp.body.toString('utf8'));
    assert.equal(hfBody.error, true);
    assert.equal(hfBody.details?.silent_switch_performed, false);
    assert.ok(Array.isArray(hfBody.details?.fallback_options));

    const provResp = await requestRaw(server, 'GET', '/api/analyze/providers');
    assert.equal(provResp.status, 200);
    const provText = provResp.body.toString('utf8');
    assert.ok(!provText.includes(process.env.GEMINI_API_KEY || 'NEVER_MATCH'));
    assert.ok(!provText.includes(process.env.ADAPTION_API_KEY || 'NEVER_MATCH'));
    const provJson = JSON.parse(provText);
    assert.equal(provJson.rules.silent_switching, false);
  } finally {
    server.close();
  }
});

test('Test Case 8: Long Input processes without crashing', async () => {
  const sentence = 'Users must be able to upload PDF invoices and search records by date. ';
  const longText = sentence.repeat(120);
  const res = await runAnalysisPipeline({
    project_name: 'Long Brief',
    project_description: '',
    original_request: longText,
    provider: 'rule-based',
  });
  assert.equal(res.analysis_status, 'completed');
  assert.ok(res.sentences.length >= 100);
});

test('Test Case 9, 10, 11: Brief generation, PDF/JSON Export, Project Import Validation & Frontend Pages Serve 200', async () => {
  const server = app.listen(0);
  try {
    const analyzeResp = await requestRaw(server, 'POST', '/api/analyze', {
      project_name: 'HTTP Test Project',
      original_request: 'Customers should be able to register using their email address. The UI should be modern.',
      provider: 'rule-based',
    });
    assert.equal(analyzeResp.status, 200);
    const analysis = JSON.parse(analyzeResp.body.toString('utf8'));
    assert.equal(analysis.project_name, 'HTTP Test Project');

    // Simulate Human Validation (Confirm first item, Reject second if present)
    if (analysis.confirmed.length > 0) {
      analysis.confirmed[0].validation_status = 'confirmed';
    }

    const briefResp = await requestRaw(server, 'POST', '/api/brief/generate', analysis);
    assert.equal(briefResp.status, 200);
    const brief = JSON.parse(briefResp.body.toString('utf8'));
    assert.equal(brief.sections.length, 15);

    const pdfResp = await requestRaw(server, 'POST', '/api/export/pdf', {
      project_name: 'HTTP Test Project',
      brief,
      analysis,
    });
    assert.equal(pdfResp.status, 200);
    assert.ok(pdfResp.headers['content-type'].includes('application/pdf'));
    assert.equal(pdfResp.body.slice(0, 4).toString('utf8'), '%PDF');

    const jsonResp = await requestRaw(server, 'POST', '/api/export/json', {
      project_name: 'HTTP Test Project',
      analysis,
      brief,
    });
    assert.equal(jsonResp.status, 200);
    const exported = JSON.parse(jsonResp.body.toString('utf8'));
    assert.equal(exported.project_name, 'HTTP Test Project');

    const importResp = await requestRaw(server, 'POST', '/api/projects/validate-import', exported);
    assert.equal(importResp.status, 200);
    assert.equal(JSON.parse(importResp.body.toString('utf8')).valid, true);

    // Check all frontend HTML pages serve HTTP 200
    for (const page of ['/', '/dashboard.html', '/review.html', '/analysis.html', '/brief.html', '/projects.html', '/settings.html', '/css/style.css', '/js/app.js']) {
      const pageResp = await requestRaw(server, 'GET', page);
      assert.equal(pageResp.status, 200, `${page} must return 200`);
    }

    // Verify no API secrets appear in frontend JS/HTML files
    const frontendDir = path.join(__dirname, '..', 'frontend');
    for (const f of fs.readdirSync(frontendDir, { recursive: true })) {
      const full = path.join(frontendDir, f);
      if (fs.statSync(full).isFile()) {
        const content = fs.readFileSync(full, 'utf8');
        if (process.env.GEMINI_API_KEY) assert.ok(!content.includes(process.env.GEMINI_API_KEY), `Secret leaked in ${f}`);
        if (process.env.HF_API_TOKEN) assert.ok(!content.includes(process.env.HF_API_TOKEN), `Secret leaked in ${f}`);
        if (process.env.ADAPTION_API_KEY) assert.ok(!content.includes(process.env.ADAPTION_API_KEY), `Secret leaked in ${f}`);
      }
    }
  } finally {
    server.close();
  }
});
