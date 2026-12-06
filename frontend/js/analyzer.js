/**
 * New Review Screen Controller & API Analysis Client.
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

  const settings = window.AloneFoxStorage.loadSettings();
  const providerSelect = document.getElementById('provider-select');
  if (settings.defaultProvider && providerSelect) {
    providerSelect.value = settings.defaultProvider;
  }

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
    charCount.style.color = len > 24000 ? '#be123c' : 'var(--light-muted)';
  };

  reqInput.addEventListener('input', updateCharCount);
  updateCharCount();

  providerSelect.addEventListener('change', updatePrivacyBanner);
  updatePrivacyBanner();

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
    await submitAnalysis(providerSelect.value);
  });

  loadProviderStatus();
});

function updatePrivacyBanner() {
  const provider = document.getElementById('provider-select').value;
  const notice = document.getElementById('provider-privacy-notice');
  if (!notice) return;
  if (provider === 'rule-based') {
    notice.className = 'notice notice-ok mb-16';
    notice.innerHTML = '<strong>Local Processing Selected:</strong> Analysis runs deterministically on the backend without transmitting client text to any external AI provider.';
  } else {
    notice.className = 'notice notice-info mb-16';
    notice.innerHTML = '<strong>External AI Disclosure:</strong> Client request text will be transmitted securely via the backend to the selected external AI provider. Choose <em>Rule-Based Local NLP</em> if local-only processing is required.';
  }
}

async function loadProviderStatus() {
  const box = document.getElementById('provider-status-summary');
  try {
    const resp = await fetch('/api/analyze/providers');
    if (!resp.ok) throw new Error('Unable to reach backend provider status.');
    const data = await resp.json();
    const providers = data.providers || {};
    box.innerHTML = Object.values(providers)
      .map(
        (p) => `<div style="display:flex;justify-content:space-between;margin-bottom:4px;">
          <span>${window.AloneFoxUI.escapeHtml(p.name)}</span>
          <span style="color:${p.configured ? '#6ee7b7' : '#fda4af'};font-weight:600;">${p.configured ? 'Configured' : 'Missing Key'}</span>
        </div>`
      )
      .join('');
  } catch {
    box.innerHTML = '<span style="color:#fda4af;">Backend unreachable. Start the Node server on port 3000.</span>';
  }
}

function hideErrors() {
  document.getElementById('validation-error-box').style.display = 'none';
  document.getElementById('api-error-box').style.display = 'none';
}

async function submitAnalysis(providerId) {
  hideErrors();

  const projectName = document.getElementById('project-name').value.trim();
  const projectDesc = document.getElementById('project-description').value.trim();
  const originalRequest = document.getElementById('original-request').value;

  const valBox = document.getElementById('validation-error-box');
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
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span> Analyzing...';

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_name: projectName || 'Untitled Project Review',
        project_description: projectDesc,
        original_request: originalRequest,
        provider: providerId,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      showApiError(data.message || `Request failed with status ${resp.status}`, providerId, data.details?.fallback_options);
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

    window.AloneFoxStorage.logActivity('Analyzed Client Request', `${saved.project_name} via ${data.provider_label}`);
    window.location.href = 'analysis.html';
  } catch (err) {
    showApiError(err.message || 'Network error while contacting ALONE FOX backend.', providerId, ['rule-based']);
  } finally {
    btn.disabled = false;
    label.textContent = 'Analyze Request';
  }
}

function showApiError(message, failedProvider, fallbackOptions) {
  const box = document.getElementById('api-error-box');
  const msgEl = document.getElementById('api-error-message');
  const fbEl = document.getElementById('fallback-buttons');

  msgEl.textContent = `Provider Error (${failedProvider}): ${message}`;
  const options = Array.isArray(fallbackOptions) && fallbackOptions.length > 0
    ? fallbackOptions
    : ['gemini', 'adaption', 'rule-based'].filter((p) => p !== failedProvider);

  const labels = {
    gemini: 'Retry with Google Gemini',
    adaption: 'Retry with Adaption AI',
    huggingface: 'Retry with Hugging Face',
    'rule-based': 'Run Rule-Based Local Fallback',
  };

  fbEl.innerHTML = options
    .map(
      (opt) => `<button type="button" class="btn btn-secondary btn-sm" data-fallback="${opt}">${labels[opt] || opt}</button>`
    )
    .join('');

  fbEl.querySelectorAll('[data-fallback]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-fallback');
      document.getElementById('provider-select').value = target;
      updatePrivacyBanner();
      submitAnalysis(target);
    });
  });

  box.style.display = 'block';
}
