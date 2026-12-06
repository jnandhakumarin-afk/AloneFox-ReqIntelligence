/**
 * Settings & Transparency Controller.
 */

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('settings');

  const settings = window.AloneFoxStorage.loadSettings();
  document.getElementById('setting-reduced-motion').checked = Boolean(settings.reducedMotion);

  document.getElementById('btn-save-settings').addEventListener('click', () => {
    const updated = window.AloneFoxStorage.saveSettings({
      reducedMotion: document.getElementById('setting-reduced-motion').checked,
    });
    const msg = document.getElementById('settings-saved-msg');
    if (!updated._saved) {
      msg.className = 'notice notice-error mt-16';
      msg.textContent = updated._error || 'Failed to save preferences to browser storage.';
      msg.style.display = 'block';
      return;
    }
    document.body.classList.toggle('reduced-motion', updated.reducedMotion);
    msg.className = 'notice notice-ok mt-16';
    msg.textContent = 'Preferences updated.';
    msg.style.display = 'block';
    window.AloneFoxUI.showToast('Preferences saved.', 'success');
    setTimeout(() => (msg.style.display = 'none'), 2000);
  });

  document.getElementById('btn-clear-local').addEventListener('click', () => {
    if (confirm('Clear all locally saved projects and activity history? This cannot be undone.')) {
      const cleared = window.AloneFoxStorage.clearAllLocalData();
      if (!cleared) {
        window.AloneFoxUI.showToast('Unable to clear browser LocalStorage.', 'error');
        return;
      }
      updateStorageSummary();
      window.AloneFoxUI.showToast('Local browser project data cleared.', 'success');
    }
  });

  updateStorageSummary();
  loadBackendStatus();
});

function updateStorageSummary() {
  const available = window.AloneFoxStorage.isStorageAvailable();
  const m = window.AloneFoxStorage.getStorageMetrics();
  document.getElementById('storage-summary').textContent = available
    ? `Currently storing ${m.projectCount} saved project(s) using ${m.kb} KB of browser LocalStorage.`
    : 'Browser LocalStorage is disabled or unavailable in this session.';
}

async function loadBackendStatus() {
  const el = document.getElementById('settings-engine-status');
  try {
    const resp = await fetch('/api/analyze/status');
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const data = await resp.json();
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid var(--dark-border);">
        <div>
          <div style="font-weight:600;font-size:14px;">ALONE FOX AI Engine</div>
          <div style="font-size:12px;color:var(--dark-muted);">Server-configured semantic brief analysis</div>
        </div>
        <span class="badge ${data.ai_configured ? 'badge-confirmed' : 'badge-conflict'}">${data.ai_configured ? 'Ready' : 'Unavailable'}</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;">
        <div>
          <div style="font-weight:600;font-size:14px;">Rule-Based Fallback Mode</div>
          <div style="font-size:12px;color:var(--dark-muted);">Deterministic local heuristics (always available)</div>
        </div>
        <span class="badge badge-confirmed">Ready</span>
      </div>
    `;
  } catch {
    el.innerHTML = '<div class="notice notice-error">Could not connect to ALONE FOX backend service.</div>';
  }
}
