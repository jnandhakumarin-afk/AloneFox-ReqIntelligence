/**
 * Settings & Transparency Controller.
 */

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('settings');

  const settings = window.AloneFoxStorage.loadSettings();
  document.getElementById('setting-default-provider').value = settings.defaultProvider || 'gemini';
  document.getElementById('setting-reduced-motion').checked = Boolean(settings.reducedMotion);

  document.getElementById('btn-save-settings').addEventListener('click', () => {
    const updated = window.AloneFoxStorage.saveSettings({
      defaultProvider: document.getElementById('setting-default-provider').value,
      reducedMotion: document.getElementById('setting-reduced-motion').checked,
    });
    document.body.classList.toggle('reduced-motion', updated.reducedMotion);
    const msg = document.getElementById('settings-saved-msg');
    msg.style.display = 'block';
    setTimeout(() => (msg.style.display = 'none'), 2000);
  });

  document.getElementById('btn-clear-local').addEventListener('click', () => {
    if (confirm('Clear all locally saved projects and activity history? This cannot be undone.')) {
      window.AloneFoxStorage.clearAllLocalData();
      updateStorageSummary();
      alert('Local browser project data cleared.');
    }
  });

  updateStorageSummary();
  loadBackendProviders();
});

function updateStorageSummary() {
  const m = window.AloneFoxStorage.getStorageMetrics();
  document.getElementById('storage-summary').textContent =
    `Currently storing ${m.projectCount} saved project(s) using ${m.kb} KB of browser LocalStorage.`;
}

async function loadBackendProviders() {
  const el = document.getElementById('settings-provider-list');
  const esc = window.AloneFoxUI.escapeHtml;
  try {
    const resp = await fetch('/api/analyze/providers');
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    const providers = Object.values(data.providers || {});
    el.innerHTML = providers
      .map(
        (p) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--dark-border);">
          <div>
            <div style="font-weight:600;font-size:14px;">${esc(p.name)}</div>
            <div style="font-size:12px;color:var(--dark-muted);">Model: ${esc(p.model)} &bull; ${p.external_data_transfer ? 'External API' : 'Local Only'}</div>
          </div>
          <span class="badge ${p.configured ? 'badge-confirmed' : 'badge-conflict'}">${p.configured ? 'Configured' : 'Not Configured'}</span>
        </div>`
      )
      .join('');
  } catch {
    el.innerHTML = '<div class="notice notice-error">Could not connect to backend /api/analyze/providers.</div>';
  }
}
