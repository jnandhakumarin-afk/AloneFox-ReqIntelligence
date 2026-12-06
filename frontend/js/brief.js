/**
 * Editable Project Brief Screen Controller.
 */

let activeProject = null;

document.addEventListener('DOMContentLoaded', async () => {
  window.AloneFoxUI.initShell('brief');

  activeProject = window.AloneFoxStorage.getActiveProject();
  if (!activeProject || !activeProject.analysis) {
    document.getElementById('brief-empty-state').style.display = 'block';
    return;
  }

  document.getElementById('brief-workspace').style.display = 'block';
  document.getElementById('brief-header-title').textContent = `${activeProject.project_name} — Project Brief`;

  if (!activeProject.brief) {
    await generateBriefFromBackend();
  } else {
    renderBriefSections();
  }

  document.getElementById('btn-regenerate-brief').addEventListener('click', generateBriefFromBackend);
  document.getElementById('btn-save-brief').addEventListener('click', () => {
    syncEditsFromDom();
    const saved = window.AloneFoxStorage.upsertProject(activeProject);
    if (!saved) {
      showToast(window.AloneFoxStorage.getLastStorageError() || 'Failed to save project locally.', true);
      return;
    }
    activeProject = saved;
    window.AloneFoxStorage.logActivity('Saved Project Brief', activeProject.project_name);
    showToast('Project brief saved locally.');
  });

  document.getElementById('btn-copy-brief').addEventListener('click', async () => {
    syncEditsFromDom();
    const text = activeProject.brief.sections
      .map((s) => `## ${s.title}\n${s.content}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Complete project brief copied to clipboard.');
    } catch {
      showToast('Clipboard access blocked by browser. Use Export JSON or PDF instead.', true);
    }
  });

  document.getElementById('btn-add-section').addEventListener('click', () => {
    syncEditsFromDom();
    const title = document.getElementById('custom-sec-title').value.trim();
    const content = document.getElementById('custom-sec-content').value.trim();
    if (!title) return;
    activeProject.brief.sections.push({
      id: `custom_${Date.now()}`,
      title,
      content: content || '',
      editable: true,
      custom: true,
    });
    document.getElementById('custom-sec-title').value = '';
    document.getElementById('custom-sec-content').value = '';
    activeProject = window.AloneFoxStorage.upsertProject(activeProject);
    renderBriefSections();
  });

  document.getElementById('btn-export-pdf').addEventListener('click', exportPdf);
  document.getElementById('btn-export-json').addEventListener('click', exportJson);
});

async function generateBriefFromBackend() {
  const banner = document.getElementById('brief-status-banner');
  const container = document.getElementById('brief-sections-container');
  banner.className = 'notice notice-info mb-16';
  banner.textContent = 'Generating structured 15-section brief from latest human-reviewed findings...';
  container.innerHTML = `
    <div class="card mb-16">
      <div class="skeleton-line" style="width:45%;"></div>
      <div class="skeleton-line" style="width:92%;"></div>
      <div class="skeleton-line" style="width:76%;margin-bottom:0;"></div>
    </div>
  `;

  const resp = await fetch('/api/brief/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activeProject.analysis),
  });
  if (!resp.ok) {
    banner.className = 'notice notice-error mb-16';
    banner.textContent = 'Failed to generate brief from backend.';
    container.innerHTML = '';
    window.AloneFoxUI.showToast('Failed to generate brief.', 'error');
    return;
  }
  const brief = await resp.json();
  activeProject.brief = brief;
  activeProject.review_status = brief.review_status;
  const saved = window.AloneFoxStorage.upsertProject(activeProject);
  if (!saved) {
    showToast(window.AloneFoxStorage.getLastStorageError() || 'Generated brief, but could not save to browser storage.', true);
  } else {
    activeProject = saved;
    window.AloneFoxStorage.logActivity('Generated Project Brief', activeProject.project_name);
    window.AloneFoxUI.showToast('Project brief synced with latest review.', 'success');
  }
  renderBriefSections();
}

function renderBriefSections() {
  const esc = window.AloneFoxUI.escapeHtml;
  const brief = activeProject.brief;
  const banner = document.getElementById('brief-status-banner');
  banner.className = 'notice notice-info mb-16';
  banner.innerHTML = `<strong>Status:</strong> ${esc(brief.review_status)} &nbsp;|&nbsp; <strong>Original Request Preserved:</strong> Unverified assumptions are isolated from Confirmed Requirements.`;

  const container = document.getElementById('brief-sections-container');
  container.innerHTML = (brief.sections || [])
    .map(
      (sec, idx) => `
      <section class="card mb-16 stagger-item" style="--stagger-index:${idx};">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
          <h2 style="font-size:16px;">${esc(sec.title)}</h2>
          <div style="display:flex;gap:8px;align-items:center;">
            ${!sec.editable ? '<span class="badge badge-neutral">Read-Only Original</span>' : ''}
            ${sec.custom ? `<button type="button" class="btn btn-danger btn-sm" data-del-sec="${idx}">Delete Section</button>` : ''}
          </div>
        </div>
        <textarea
          class="textarea ${sec.editable ? 'brief-textarea' : 'brief-textarea-readonly'}"
          data-sec-idx="${idx}"
          style="min-height:${sec.content && sec.content.length > 260 ? '150px' : '90px'};"
          ${sec.editable ? '' : 'readonly'}
        >${esc(sec.content)}</textarea>
      </section>`
    )
    .join('');

  container.querySelectorAll('[data-del-sec]').forEach((btn) => {
    btn.addEventListener('click', () => {
      syncEditsFromDom();
      const idx = Number(btn.getAttribute('data-del-sec'));
      activeProject.brief.sections.splice(idx, 1);
      activeProject = window.AloneFoxStorage.upsertProject(activeProject);
      renderBriefSections();
    });
  });
}

function syncEditsFromDom() {
  if (!activeProject?.brief?.sections) return;
  document.querySelectorAll('[data-sec-idx]').forEach((ta) => {
    const idx = Number(ta.getAttribute('data-sec-idx'));
    if (activeProject.brief.sections[idx] && activeProject.brief.sections[idx].editable) {
      activeProject.brief.sections[idx].content = ta.value;
    }
  });
}

async function exportPdf() {
  syncEditsFromDom();
  const resp = await fetch('/api/export/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project_name: activeProject.project_name,
      brief: activeProject.brief,
      analysis: activeProject.analysis,
    }),
  });
  if (!resp.ok) {
    showToast('PDF export failed.', true);
    return;
  }
  const blob = await resp.blob();
  downloadBlob(blob, `${safeName(activeProject.project_name)}_brief.pdf`);
  window.AloneFoxStorage.logActivity('Exported PDF Brief', activeProject.project_name);
}

async function exportJson() {
  syncEditsFromDom();
  const resp = await fetch('/api/export/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(activeProject),
  });
  if (!resp.ok) {
    showToast('JSON export failed.', true);
    return;
  }
  const blob = await resp.blob();
  downloadBlob(blob, `${safeName(activeProject.project_name)}.json`);
  window.AloneFoxStorage.logActivity('Exported JSON Project', activeProject.project_name);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function safeName(name) {
  return String(name || 'alone_fox_brief').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 50);
}

function showToast(msg, isError = false) {
  const banner = document.getElementById('brief-status-banner');
  banner.className = `notice ${isError ? 'notice-error' : 'notice-ok'} mb-16`;
  banner.textContent = msg;
  window.AloneFoxUI.showToast(msg, isError ? 'error' : 'success');
}
