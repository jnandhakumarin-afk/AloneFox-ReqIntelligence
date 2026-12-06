/**
 * New Review Screen Controller & ALONE FOX Analysis Client.
 * Never exposes underlying AI provider names or selection controls to users.
 */

const EXAMPLES = {
  ecommerce: {
    name: 'Tamil Nadu E-Commerce Storefront',
    description: 'Discovery brief for regional retail launch with pan-India delivery goals.',
    text: 'I need an e-commerce website where customers can buy products. Customers should be able to register using their email address. It should be modern, fast and secure. Delivery should be available across India, but initially I want to launch only in Tamil Nadu. Customers should have an easy payment option.',
  },
  clinic: {
    name: 'CarePulse Clinic Appointment Portal',
    description: 'Patient booking and doctor scheduling web application.',
    text: 'We want a web application where patients can book doctor appointments online and receive email reminders. Doctors should view their daily schedule and update consultation notes. It must be very user-friendly, secure, and mobile friendly. Patients should be able to book without creating an account, but all users must sign in before viewing appointment history. We also need reports, notifications, etc.',
  },
  saas: {
    name: 'QuickFlow Team Workspace',
    description: 'Early startup concept note.',
    text: 'Build a smart and scalable team collaboration app that works offline and syncs in real-time across all devices. Keep it completely free for users with premium subscription plans.',
  },
};

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('review');

  const nameInput = document.getElementById('project-name');
  const descInput = document.getElementById('project-description');
  const reqInput = document.getElementById('original-request');
  const charCount = document.getElementById('char-count');
  const exampleSelect = document.getElementById('example-select');
  const clearBtn = document.getElementById('btn-clear-form');
  const form = document.getElementById('review-form');

  const updateCharCount = () => {
    const len = reqInput.value.length;
    charCount.textContent = `${len.toLocaleString()} / 25,000 characters`;
    charCount.style.color = len > 24000 ? 'var(--error-text)' : 'var(--text-secondary)';
  };

  reqInput.addEventListener('input', updateCharCount);
  updateCharCount();

  exampleSelect.addEventListener('change', () => {
    const key = exampleSelect.value;
    if (!key || !EXAMPLES[key]) return;
    nameInput.value = EXAMPLES[key].name;
    descInput.value = EXAMPLES[key].description;
    reqInput.value = EXAMPLES[key].text;
    updateCharCount();
    hideErrors();
  });

  clearBtn.addEventListener('click', () => {
    nameInput.value = '';
    descInput.value = '';
    reqInput.value = '';
    exampleSelect.value = '';
    updateCharCount();
    hideErrors();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await submitAnalysis('ai');
  });

  document.getElementById('btn-retry-ai').addEventListener('click', async () => {
    await submitAnalysis('ai');
  });

  document.getElementById('btn-run-fallback').addEventListener('click', async () => {
    await submitAnalysis('fallback');
  });

  loadSystemStatus();
});

async function loadSystemStatus() {
  const box = document.getElementById('engine-status-summary');
  if (!box) return;
  try {
    const resp = await fetch('/api/analyze/status');
    if (!resp.ok) throw new Error('Unable to reach ALONE FOX backend.');
    const data = await resp.json();
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
        <span>ALONE FOX AI Engine</span>
        <span style="color:${data.ai_configured ? '#6ee7b7' : '#fda4af'};font-weight:600;">${data.ai_configured ? 'Ready' : 'Unavailable'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span>Rule-Based Fallback</span>
        <span style="color:#6ee7b7;font-weight:600;">Ready</span>
      </div>
    `;
  } catch {
    box.innerHTML = '<span style="color:#fda4af;">Backend unreachable. Ensure the server is running.</span>';
  }
}

function hideErrors() {
  document.getElementById('validation-error-box').style.display = 'none';
  document.getElementById('api-error-box').style.display = 'none';
}

async function submitAnalysis(mode) {
  hideErrors();

  const projectName = document.getElementById('project-name').value.trim();
  const projectDesc = document.getElementById('project-description').value.trim();
  const originalRequest = document.getElementById('original-request').value;

  const valBox = document.getElementById('validation-error-box');
  if (!projectName) {
    valBox.textContent = 'Please enter a Project Name before analyzing.';
    valBox.style.display = 'block';
    return;
  }
  if (!originalRequest.trim()) {
    valBox.textContent = 'Please paste or enter a client project request before running analysis.';
    valBox.style.display = 'block';
    return;
  }
  if (originalRequest.trim().length < 5) {
    valBox.textContent = 'Client request must be at least 5 characters long.';
    valBox.style.display = 'block';
    return;
  }

  const btn = document.getElementById('btn-analyze');
  const label = document.getElementById('btn-analyze-label');
  const retryBtn = document.getElementById('btn-retry-ai');
  const fallbackBtn = document.getElementById('btn-run-fallback');
  const progressBox = document.getElementById('analysis-progress-box');
  const progressBar = document.getElementById('analysis-progress-bar');
  const progressPct = document.getElementById('analysis-progress-pct');
  const progressText = document.getElementById('analysis-progress-text');

  btn.disabled = true;
  if (retryBtn) retryBtn.disabled = true;
  if (fallbackBtn) fallbackBtn.disabled = true;
  label.innerHTML = mode === 'fallback'
    ? '<span class="spinner"></span> Running Fallback Analysis...'
    : '<span class="spinner"></span> Analyzing Brief...';

  let stepIdx = 0;
  let stepTimer = null;
  if (progressBox) {
    progressBox.style.display = 'block';
    const pcts = [25, 55, 78, 92];
    const msgs = [
      'Validating and preserving original client text...',
      'Classifying Confirmed, Unclear, Missing & Conflicts...',
      'Verifying phrase-level evidence spans...',
      'Generating prioritized clarification questions...',
    ];
    const applyStep = (i) => {
      progressBar.style.width = `${pcts[i]}%`;
      progressPct.textContent = `${pcts[i]}%`;
      progressText.textContent = msgs[i];
      progressBox.querySelectorAll('.loader-step').forEach((el, idx) => {
        el.classList.toggle('active', idx <= i);
      });
    };
    applyStep(0);
    stepTimer = setInterval(() => {
      if (stepIdx < 3) {
        stepIdx++;
        applyStep(stepIdx);
      }
    }, 1100);
  }

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_name: projectName,
        project_description: projectDesc,
        original_request: originalRequest,
        mode,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      showApiError(data.message || `Analysis failed with status ${resp.status}.`);
      return;
    }

    const saved = window.AloneFoxStorage.upsertProject({
      project_name: data.project_name,
      project_description: data.project_description,
      original_request: data.original_request,
      review_status: 'In Review',
      analysis: data,
      brief: null,
    });

    if (!saved) {
      valBox.textContent = window.AloneFoxStorage.getLastStorageError() || 'Unable to save project to browser LocalStorage.';
      valBox.style.display = 'block';
      return;
    }

    if (progressBox) {
      progressBar.style.width = '100%';
      progressPct.textContent = '100%';
      progressText.textContent = 'Analysis complete. Opening workspace...';
    }
    window.AloneFoxStorage.logActivity('Analyzed Client Request', `${saved.project_name} (${data.mode_label || 'ALONE FOX'})`);
    document.body.classList.add('page-leaving');
    setTimeout(() => {
      window.location.href = 'analysis.html';
    }, document.body.classList.contains('reduced-motion') ? 0 : 160);
  } catch (err) {
    showApiError(err.message || 'Network error while contacting ALONE FOX backend.');
  } finally {
    if (stepTimer) clearInterval(stepTimer);
    if (progressBox && document.getElementById('api-error-box').style.display !== 'none') {
      progressBox.style.display = 'none';
    } else if (progressBox && valBox.style.display !== 'none') {
      progressBox.style.display = 'none';
    }
    btn.disabled = false;
    if (retryBtn) retryBtn.disabled = false;
    if (fallbackBtn) fallbackBtn.disabled = false;
    label.textContent = 'Analyze Request';
  }
}

function showApiError(message) {
  const progressBox = document.getElementById('analysis-progress-box');
  if (progressBox) progressBox.style.display = 'none';
  const box = document.getElementById('api-error-box');
  const msgEl = document.getElementById('api-error-message');
  msgEl.textContent = message;
  box.style.display = 'block';
}
