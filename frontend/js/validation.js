/**
 * Analysis Results & Human-in-the-Loop Validation Controller.
 */

let currentProject = null;
let activeTab = 'confirmed';
let selectedFindingId = null;
let editContext = null;

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('analysis');

  currentProject = window.AloneFoxStorage.getActiveProject();
  if (!currentProject || !currentProject.analysis) {
    document.getElementById('analysis-empty-state').style.display = 'block';
    return;
  }

  document.getElementById('analysis-workspace').style.display = 'block';
  document.getElementById('analysis-project-title').textContent = currentProject.project_name;
  document.getElementById('analysis-provider-subtitle').textContent =
    `${currentProject.analysis.mode_label || 'ALONE FOX Analysis'} • ${currentProject.analysis.processing_time_ms || 0} ms`;

  renderBanner();
  updateCounts();
  renderOriginalPanel([]);
  renderActiveTab();

  // Tab bindings
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-tab');
      selectedFindingId = null;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderActiveTab();
    });
  });

  document.querySelectorAll('[data-summary-tab]').forEach((card) => {
    card.addEventListener('click', () => {
      activeTab = card.getAttribute('data-summary-tab');
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === activeTab));
      renderActiveTab();
    });
  });

  // Mobile collapse toggle for original request
  document.getElementById('btn-toggle-evidence')?.addEventListener('click', () => {
    document.getElementById('original-request-body').classList.toggle('collapsed-mobile');
  });

  // Add custom requirement & Edit Project Metadata & Quick Exports
  document.getElementById('btn-add-custom-req').addEventListener('click', openAddCustomModal);
  document.getElementById('btn-edit-project-meta')?.addEventListener('click', openEditProjectMetaModal);
  document.getElementById('btn-analysis-export-pdf')?.addEventListener('click', quickExportPdf);
  document.getElementById('btn-analysis-export-json')?.addEventListener('click', quickExportJson);

  // Brief CTA
  document.getElementById('btn-go-brief').addEventListener('click', () => {
    const saved = window.AloneFoxStorage.upsertProject(currentProject);
    if (!saved) {
      alert(window.AloneFoxStorage.getLastStorageError() || 'Unable to save project changes locally.');
      return;
    }
    window.location.href = 'brief.html';
  });

  // Modal controls
  document.getElementById('btn-close-modal').addEventListener('click', closeModal);
  document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);
  document.getElementById('finding-edit-form').addEventListener('submit', handleModalSubmit);
});

function renderBanner() {
  const a = currentProject.analysis;
  const banner = document.getElementById('provider-banner');
  const esc = window.AloneFoxUI.escapeHtml;
  const isFallback = a.analysis_mode === 'rule-based-fallback' || a.analysis_mode === 'rule-based';
  banner.className = `notice ${isFallback ? 'notice-warn' : 'notice-info'} mb-16`;
  banner.innerHTML = `
    <strong>Mode:</strong> ${esc(a.mode_label || (isFallback ? 'Rule-Based Fallback Mode (Deterministic Local NLP)' : 'ALONE FOX AI Analysis'))}
    <div style="font-size:12.5px;margin-top:4px;">${esc(a.privacy_disclosure || '')} Human review is recommended before finalizing requirements.</div>
  `;
}

function updateCounts() {
  const a = currentProject.analysis;
  const activeCount = (arr) => (arr || []).filter((x) => x.validation_status !== 'rejected').length;

  const c = activeCount(a.confirmed);
  const u = activeCount(a.unclear);
  const m = activeCount(a.missing);
  const k = activeCount(a.conflicts);
  const q = (a.clarification_questions || []).length;

  document.getElementById('sum-confirmed').textContent = String(c);
  document.getElementById('sum-unclear').textContent = String(u);
  document.getElementById('sum-missing').textContent = String(m);
  document.getElementById('sum-conflicts').textContent = String(k);

  document.getElementById('tab-count-confirmed').textContent = String((a.confirmed || []).length);
  document.getElementById('tab-count-unclear').textContent = String((a.unclear || []).length);
  document.getElementById('tab-count-missing').textContent = String((a.missing || []).length);
  document.getElementById('tab-count-conflicts').textContent = String((a.conflicts || []).length);
  document.getElementById('tab-count-questions').textContent = String(q);
}

function renderOriginalPanel(highlights, statusNote) {
  const body = document.getElementById('original-request-body');
  const note = document.getElementById('evidence-status-note');
  if (note && statusNote) note.textContent = statusNote;
  window.AloneFoxEvidence.renderOriginalRequestWithHighlight(
    body,
    currentProject.analysis.original_request,
    currentProject.analysis.sentences,
    highlights
  );
}

function persistProject(activityMsg) {
  currentProject.analysis.clarification_questions = rebuildQuestions(currentProject.analysis);
  const updated = window.AloneFoxStorage.upsertProject(currentProject);
  if (!updated) {
    alert(window.AloneFoxStorage.getLastStorageError() || 'Failed to save changes to browser storage.');
    return false;
  }
  currentProject = updated;
  if (activityMsg) {
    window.AloneFoxStorage.logActivity(activityMsg, currentProject.project_name);
  }
  updateCounts();
  return true;
}

function rebuildQuestions(analysis) {
  const bucketMap = { Critical: 'Critical', High: 'High Priority', Medium: 'Medium Priority', Low: 'Low Priority' };
  const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  const items = [];
  for (const c of analysis.conflicts || []) {
    if (c.validation_status === 'rejected' || !c.suggested_question) continue;
    items.push({ source_type: 'conflict', source_id: c.id, topic: 'Potential Conflict', question: c.suggested_question, priority_key: c.priority || 'High' });
  }
  for (const u of analysis.unclear || []) {
    if (u.validation_status === 'rejected' || !u.suggested_question) continue;
    items.push({ source_type: 'unclear', source_id: u.id, topic: (u.original_statement || '').slice(0, 60), question: u.suggested_question, priority_key: u.priority || 'Medium' });
  }
  for (const m of analysis.missing || []) {
    if (m.validation_status === 'rejected' || !m.suggested_question) continue;
    items.push({ source_type: 'missing', source_id: m.id, topic: m.area || 'Missing Decision', question: m.suggested_question, priority_key: m.priority || 'Medium' });
  }
  const seen = new Set();
  const deduped = [];
  for (const it of items) {
    const k = it.question.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    deduped.push(it);
  }
  deduped.sort((a, b) => (order[a.priority_key] ?? 2) - (order[b.priority_key] ?? 2));
  return deduped.map((it, i) => ({
    id: `Q-${String(i + 1).padStart(3, '0')}`,
    question: it.question,
    priority: bucketMap[it.priority_key] || 'Medium Priority',
    priority_key: it.priority_key,
    source_type: it.source_type,
    source_id: it.source_id,
    topic: it.topic,
  }));
}

function renderActiveTab() {
  const container = document.getElementById('tab-panel-content');
  const a = currentProject.analysis;

  container.classList.remove('tab-panel-animate');
  void container.offsetWidth;
  container.classList.add('tab-panel-animate');

  if (activeTab === 'confirmed') renderConfirmedList(container, a.confirmed || []);
  else if (activeTab === 'unclear') renderUnclearList(container, a.unclear || []);
  else if (activeTab === 'missing') renderMissingList(container, a.missing || []);
  else if (activeTab === 'conflicts') renderConflictsList(container, a.conflicts || []);
  else if (activeTab === 'questions') renderQuestionsPanel(container, a.clarification_questions || []);
  else if (activeTab === 'completeness') renderCompletenessPanel(container, a.completeness || {});
}

function validationBadge(status, edited) {
  const map = {
    confirmed: '<span class="badge badge-confirmed">Human Confirmed</span>',
    rejected: '<span class="badge badge-conflict">Rejected</span>',
    pending: '<span class="badge badge-neutral">Pending Review</span>',
  };
  return (map[status] || map.pending) + (edited ? ' <span class="badge badge-pink">Edited</span>' : '');
}

function renderConfirmedList(container, items) {
  const esc = window.AloneFoxUI.escapeHtml;
  if (items.length === 0) {
    container.innerHTML = '<div class="notice notice-info">No confirmed requirements extracted yet. Use <strong>+ Add Custom Requirement</strong> or review Unclear/Missing tabs.</div>';
    return;
  }

  container.innerHTML = items
    .map(
      (r, idx) => `
      <article class="finding-card stagger-item ${selectedFindingId === r.id ? 'selected' : ''} status-${esc(r.validation_status)}" style="--stagger-index:${idx};" data-card-id="${esc(r.id)}" data-list-key="confirmed">
        <div class="finding-head">
          <div>
            <span class="finding-id">${esc(r.id)}</span>
            <span class="badge badge-neutral" style="margin-left:6px;">${esc(r.category || 'Requirement')}</span>
          </div>
          <div>${validationBadge(r.validation_status, r.edited)}</div>
        </div>
        <div style="font-weight:600;font-size:15px;margin-bottom:6px;">${esc(r.description)}</div>
        <div style="font-size:13px;color:var(--light-muted);">${esc(r.explanation)}</div>
        <div class="evidence-box">
          <strong>Evidence:</strong> "${esc(r.evidence)}"
          ${r.evidence_location?.verified ? `<span class="badge badge-confirmed" style="margin-left:6px;">Verified (${esc(r.evidence_location.sentence_id || 'Match')})</span>` : `<span class="badge badge-neutral" style="margin-left:6px;">Manual / Unmatched</span>`}
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="confirm" data-id="${esc(r.id)}" data-list="confirmed">Confirm</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${esc(r.id)}" data-list="confirmed">Edit / Reclassify</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="reject" data-id="${esc(r.id)}" data-list="confirmed">${r.validation_status === 'rejected' ? 'Restore' : 'Reject'}</button>
        </div>
      </article>`
    )
    .join('');

  bindCardEvents(container, 'confirmed');
}

function renderUnclearList(container, items) {
  const esc = window.AloneFoxUI.escapeHtml;
  if (items.length === 0) {
    container.innerHTML = '<div class="notice notice-ok">No unclear or vague statements detected.</div>';
    return;
  }

  container.innerHTML = items
    .map(
      (u, idx) => `
      <article class="finding-card type-unclear stagger-item ${selectedFindingId === u.id ? 'selected' : ''} status-${esc(u.validation_status)}" style="--stagger-index:${idx};" data-card-id="${esc(u.id)}" data-list-key="unclear">
        <div class="finding-head">
          <div>
            <span class="finding-id">${esc(u.id)}</span>
            <span class="badge badge-unclear" style="margin-left:6px;">${esc(u.priority || 'Medium')} Priority</span>
          </div>
          <div>${validationBadge(u.validation_status, u.edited)}</div>
        </div>
        <div style="font-weight:600;font-size:15px;margin-bottom:6px;">"${esc(u.original_statement)}"</div>
        <div style="font-size:13px;color:var(--light-muted);margin-bottom:6px;"><strong>Why unclear:</strong> ${esc(u.explanation)}</div>
        <div style="font-size:13px;color:var(--light-text);"><strong>Needs clarification:</strong> ${esc(u.clarification_needed)}</div>
        <div class="evidence-box">
          <strong>Suggested Question:</strong> ${esc(u.suggested_question)}
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="confirm" data-id="${esc(u.id)}" data-list="unclear">Confirm</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${esc(u.id)}" data-list="unclear">Edit / Reclassify</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="reject" data-id="${esc(u.id)}" data-list="unclear">${u.validation_status === 'rejected' ? 'Restore' : 'Reject'}</button>
        </div>
      </article>`
    )
    .join('');

  bindCardEvents(container, 'unclear');
}

function renderMissingList(container, items) {
  const esc = window.AloneFoxUI.escapeHtml;
  if (items.length === 0) {
    container.innerHTML = '<div class="notice notice-ok">No missing project decisions detected across tracked areas.</div>';
    return;
  }

  container.innerHTML = items
    .map(
      (m, idx) => `
      <article class="finding-card type-missing stagger-item ${selectedFindingId === m.id ? 'selected' : ''} status-${esc(m.validation_status)}" style="--stagger-index:${idx};" data-card-id="${esc(m.id)}" data-list-key="missing">
        <div class="finding-head">
          <div>
            <span class="finding-id">${esc(m.id)}</span>
            <span class="badge badge-missing" style="margin-left:6px;">${esc(m.area || 'Decision')} &bull; ${esc(m.priority || 'Medium')}</span>
          </div>
          <div>${validationBadge(m.validation_status, m.edited)}</div>
        </div>
        <div style="font-weight:600;font-size:15px;margin-bottom:6px;">${esc(m.missing_decision)}</div>
        <div style="font-size:13px;color:var(--light-muted);margin-bottom:6px;"><strong>Why it matters:</strong> ${esc(m.why_it_matters)}</div>
        <div class="evidence-box">
          <strong>Evidence Status:</strong> No supporting statement exists in the supplied request.<br/>
          <strong>Suggested Question:</strong> ${esc(m.suggested_question)}
        </div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="confirm" data-id="${esc(m.id)}" data-list="missing">Confirm Gap</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${esc(m.id)}" data-list="missing">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="reject" data-id="${esc(m.id)}" data-list="missing">${m.validation_status === 'rejected' ? 'Restore' : 'Not Applicable'}</button>
        </div>
      </article>`
    )
    .join('');

  bindCardEvents(container, 'missing');
}

function renderConflictsList(container, items) {
  const esc = window.AloneFoxUI.escapeHtml;
  if (items.length === 0) {
    container.innerHTML = '<div class="notice notice-ok">No potential conflicts or scope contradictions detected.</div>';
    return;
  }

  container.innerHTML = items
    .map(
      (c, idx) => `
      <article class="finding-card type-conflict stagger-item ${selectedFindingId === c.id ? 'selected' : ''} status-${esc(c.validation_status)}" style="--stagger-index:${idx};" data-card-id="${esc(c.id)}" data-list-key="conflicts">
        <div class="finding-head">
          <div>
            <span class="finding-id">${esc(c.id)}</span>
            <span class="badge badge-conflict" style="margin-left:6px;">Potential Conflict</span>
          </div>
          <div>${validationBadge(c.validation_status, c.edited)}</div>
        </div>
        <div class="conflict-compare">
          <div class="conflict-box">
            <div class="text-conflict" style="font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:4px;">Statement 1</div>
            "${esc(c.first_statement)}"
          </div>
          <div class="conflict-box">
            <div class="text-conflict" style="font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:4px;">Statement 2</div>
            "${esc(c.second_statement)}"
          </div>
        </div>
        <div style="font-size:13px;color:var(--light-muted);margin-bottom:6px;"><strong>Explanation:</strong> ${esc(c.explanation)}</div>
        <div style="font-size:13px;"><strong>Clarification Question:</strong> ${esc(c.suggested_question)}</div>
        <div class="card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="confirm" data-id="${esc(c.id)}" data-list="conflicts">Confirm Conflict</button>
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${esc(c.id)}" data-list="conflicts">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="reject" data-id="${esc(c.id)}" data-list="conflicts">${c.validation_status === 'rejected' ? 'Restore' : 'Dismiss'}</button>
        </div>
      </article>`
    )
    .join('');

  bindCardEvents(container, 'conflicts');
}

function renderQuestionsPanel(container, questions) {
  const esc = window.AloneFoxUI.escapeHtml;
  if (questions.length === 0) {
    container.innerHTML = '<div class="notice notice-info">No clarification questions generated.</div>';
    return;
  }

  const header = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:10px;flex-wrap:wrap;">
      <div style="font-size:13px;color:var(--light-muted);">Prioritized client questions derived directly from identified gaps &amp; conflicts.</div>
      <button type="button" id="btn-copy-all-qs" class="btn btn-primary btn-sm">Copy All Questions</button>
    </div>
  `;

  const rows = questions
    .map(
      (q, idx) => `
      <div class="finding-card stagger-item" style="cursor:default;--stagger-index:${idx};">
        <div class="finding-head">
          <div>
            <span class="finding-id">${esc(q.id)}</span>
            <span class="badge ${q.priority_key === 'Critical' ? 'badge-conflict' : q.priority_key === 'High' ? 'badge-unclear' : 'badge-neutral'}" style="margin-left:6px;">${esc(q.priority)}</span>
            <span class="badge badge-neutral" style="margin-left:4px;">From ${esc(q.source_id)}</span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" data-copy-q="${esc(q.question)}">Copy</button>
        </div>
        <div style="font-weight:600;font-size:14.5px;">${esc(q.question)}</div>
      </div>`
    )
    .join('');

  container.innerHTML = header + rows;

  document.getElementById('btn-copy-all-qs')?.addEventListener('click', async () => {
    const text = questions.map((q) => `[${q.priority}] ${q.question}`).join('\n');
    await navigator.clipboard.writeText(text);
    const btn = document.getElementById('btn-copy-all-qs');
    btn.textContent = 'Copied!';
    setTimeout(() => (btn.textContent = 'Copy All Questions'), 1500);
  });

  container.querySelectorAll('[data-copy-q]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(btn.getAttribute('data-copy-q'));
      btn.textContent = 'Copied';
      setTimeout(() => (btn.textContent = 'Copy'), 1200);
    });
  });
}

function renderCompletenessPanel(container, comp) {
  const esc = window.AloneFoxUI.escapeHtml;
  const completed = comp.completed_areas || [];
  const unclear = comp.unclear_areas || [];
  const missing = comp.missing_areas || [];
  const total = Math.max(1, Number(comp.total_areas || 13));
  const score = Number(comp.score ?? 0);
  const cPct = Math.round((completed.length / total) * 100);
  const uPct = Math.round((unclear.length / total) * 100);
  const mPct = Math.round((missing.length / total) * 100);

  container.innerHTML = `
    <div class="notice notice-warn mb-16">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <strong>${esc(comp.label || 'Indicative Heuristic Score')}: ${score}%</strong>
        <span>${completed.length} / ${total} Completed</span>
      </div>
      <div class="progress-track" style="margin:10px 0 8px;">
        <div class="progress-fill" data-progress-width="${score}%"></div>
      </div>
      <div style="font-size:12.5px;">${esc(comp.indicator || '')} — Formula: <code>${esc(comp.method || '')}</code></div>
    </div>

    <div class="grid-3">
      <div class="card-secondary stagger-item" style="padding:16px;--stagger-index:0;">
        <h3 class="text-confirmed" style="font-size:14px;margin-bottom:8px;">Completed (${completed.length})</h3>
        <div class="progress-track" style="margin-bottom:10px;"><div class="progress-fill success" data-progress-width="${cPct}%"></div></div>
        ${completed.length ? completed.map((x) => `<div style="font-size:13px;padding:4px 0;">&check; ${esc(x)}</div>`).join('') : '<div class="text-muted" style="font-size:13px;">None</div>'}
      </div>
      <div class="card-secondary stagger-item" style="padding:16px;--stagger-index:1;">
        <h3 class="text-unclear" style="font-size:14px;margin-bottom:8px;">Unclear (${unclear.length})</h3>
        <div class="progress-track" style="margin-bottom:10px;"><div class="progress-fill warning" data-progress-width="${uPct}%"></div></div>
        ${unclear.length ? unclear.map((x) => `<div style="font-size:13px;padding:4px 0;">? ${esc(x)}</div>`).join('') : '<div class="text-muted" style="font-size:13px;">None</div>'}
      </div>
      <div class="card-secondary stagger-item" style="padding:16px;--stagger-index:2;">
        <h3 class="text-missing" style="font-size:14px;margin-bottom:8px;">Missing (${missing.length})</h3>
        <div class="progress-track" style="margin-bottom:10px;"><div class="progress-fill missing" data-progress-width="${mPct}%"></div></div>
        ${missing.length ? missing.map((x) => `<div style="font-size:13px;padding:4px 0;">&times; ${esc(x)}</div>`).join('') : '<div class="text-muted" style="font-size:13px;">None</div>'}
      </div>
    </div>
  `;

  requestAnimationFrame(() => {
    container.querySelectorAll('[data-progress-width]').forEach((bar) => {
      bar.style.width = bar.getAttribute('data-progress-width');
    });
  });
}

function bindCardEvents(container, listKey) {
  container.querySelectorAll('.finding-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const id = card.getAttribute('data-card-id');
      selectedFindingId = id;
      container.querySelectorAll('.finding-card').forEach((c) => c.classList.toggle('selected', c === card));

      const item = (currentProject.analysis[listKey] || []).find((x) => x.id === id);
      if (!item) return;

      if (listKey === 'missing') {
        renderOriginalPanel([], 'Missing Decision: No supporting statement exists in the supplied request.');
      } else if (listKey === 'conflicts') {
        const specs = [item.evidence_first, item.evidence_second].filter(Boolean);
        renderOriginalPanel(specs, `Highlighting potential conflict evidence for ${item.id}`);
      } else {
        const spec = item.evidence_location ? [item.evidence_location] : [];
        renderOriginalPanel(spec, `Highlighting evidence for ${item.id}`);
      }
    });
  });

  container.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = btn.getAttribute('data-action');
      const id = btn.getAttribute('data-id');
      const list = btn.getAttribute('data-list');
      const arr = currentProject.analysis[list] || [];
      const item = arr.find((x) => x.id === id);
      if (!item) return;

      if (action === 'confirm') {
        item.validation_status = 'confirmed';
        if (persistProject('Confirmed Finding')) {
          window.AloneFoxUI.showToast(`Confirmed ${item.id}`, 'success');
        }
        renderActiveTab();
      } else if (action === 'reject') {
        item.validation_status = item.validation_status === 'rejected' ? 'pending' : 'rejected';
        if (persistProject(item.validation_status === 'rejected' ? 'Rejected Finding' : 'Restored Finding')) {
          window.AloneFoxUI.showToast(
            item.validation_status === 'rejected' ? `Rejected ${item.id}` : `Restored ${item.id}`,
            item.validation_status === 'rejected' ? 'warn' : 'info'
          );
        }
        renderActiveTab();
      } else if (action === 'edit') {
        openEditModal(list, item);
      }
    });
  });
}

function openEditModal(listKey, item) {
  editContext = { mode: 'edit', listKey, id: item.id };
  const esc = window.AloneFoxUI.escapeHtml;
  document.getElementById('modal-title').textContent = `Edit ${item.id}`;

  let fieldsHtml = '';
  if (listKey === 'confirmed') {
    fieldsHtml = `
      <div class="field"><label>Description</label><textarea id="edit-description" class="textarea" style="min-height:90px;">${esc(item.description)}</textarea></div>
      <div class="field"><label>Category</label><input id="edit-category" class="input" value="${esc(item.category || '')}" /></div>
      <div class="field"><label>Explanation</label><textarea id="edit-explanation" class="textarea" style="min-height:70px;">${esc(item.explanation || '')}</textarea></div>
      <div class="field"><label>Reclassify Into</label>
        <select id="edit-reclassify" class="select">
          <option value="confirmed" selected>Confirmed Requirement</option>
          <option value="unclear">Move to Unclear Requirement</option>
        </select>
      </div>
    `;
  } else if (listKey === 'unclear') {
    fieldsHtml = `
      <div class="field"><label>Original Statement</label><textarea id="edit-statement" class="textarea" style="min-height:80px;">${esc(item.original_statement)}</textarea></div>
      <div class="field"><label>Explanation of Ambiguity</label><textarea id="edit-explanation" class="textarea" style="min-height:80px;">${esc(item.explanation)}</textarea></div>
      <div class="field"><label>Clarification Needed</label><input id="edit-needed" class="input" value="${esc(item.clarification_needed || '')}" /></div>
      <div class="field"><label>Suggested Question</label><input id="edit-question" class="input" value="${esc(item.suggested_question || '')}" /></div>
      <div class="field"><label>Reclassify Into</label>
        <select id="edit-reclassify" class="select">
          <option value="unclear" selected>Unclear Requirement</option>
          <option value="confirmed">Move to Confirmed Requirement</option>
        </select>
      </div>
    `;
  } else if (listKey === 'missing') {
    fieldsHtml = `
      <div class="field"><label>Missing Decision</label><input id="edit-missing" class="input" value="${esc(item.missing_decision)}" /></div>
      <div class="field"><label>Why It Matters</label><textarea id="edit-why" class="textarea" style="min-height:80px;">${esc(item.why_it_matters)}</textarea></div>
      <div class="field"><label>Suggested Question</label><input id="edit-question" class="input" value="${esc(item.suggested_question)}" /></div>
    `;
  } else if (listKey === 'conflicts') {
    fieldsHtml = `
      <div class="field"><label>Explanation</label><textarea id="edit-explanation" class="textarea" style="min-height:90px;">${esc(item.explanation)}</textarea></div>
      <div class="field"><label>Suggested Question</label><input id="edit-question" class="input" value="${esc(item.suggested_question)}" /></div>
    `;
  }

  document.getElementById('modal-fields').innerHTML = fieldsHtml;

  const origBox = document.getElementById('modal-ai-original');
  if (item.ai_original) {
    origBox.style.display = 'block';
    origBox.innerHTML = `<strong>Preserved Original AI Output:</strong><br/><code>${esc(JSON.stringify(item.ai_original))}</code>`;
  } else {
    origBox.style.display = 'none';
  }

  document.getElementById('finding-modal-backdrop').classList.add('open');
}

function openAddCustomModal() {
  editContext = { mode: 'add' };
  document.getElementById('modal-title').textContent = 'Add Custom Requirement';
  document.getElementById('modal-fields').innerHTML = `
    <div class="field"><label>Requirement Description</label><textarea id="edit-description" class="textarea" style="min-height:90px;" placeholder="Describe the verified requirement..."></textarea></div>
    <div class="field"><label>Category</label><input id="edit-category" class="input" value="Human-Added Requirement" /></div>
    <div class="field"><label>Supporting Client Quote / Note</label><input id="edit-evidence" class="input" placeholder="Paste supporting quote from client or note clarification call" /></div>
  `;
  document.getElementById('modal-ai-original').style.display = 'none';
  document.getElementById('finding-modal-backdrop').classList.add('open');
}

function openEditProjectMetaModal() {
  editContext = { mode: 'project-meta' };
  const esc = window.AloneFoxUI.escapeHtml;
  document.getElementById('modal-title').textContent = 'Edit Project Info';
  document.getElementById('modal-fields').innerHTML = `
    <div class="field"><label>Project Name</label><input id="edit-proj-name" class="input" maxlength="140" value="${esc(currentProject.project_name || '')}" required /></div>
    <div class="field"><label>Project Description</label><textarea id="edit-proj-desc" class="textarea" style="min-height:90px;">${esc(currentProject.project_description || '')}</textarea></div>
  `;
  document.getElementById('modal-ai-original').style.display = 'none';
  document.getElementById('finding-modal-backdrop').classList.add('open');
}

async function quickExportPdf() {
  const resp = await fetch('/api/export/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project_name: currentProject.project_name,
      brief: currentProject.brief,
      analysis: currentProject.analysis,
    }),
  });
  if (!resp.ok) {
    alert('Failed to export PDF.');
    return;
  }
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(currentProject.project_name || 'alone_fox').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 50)}_brief.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  window.AloneFoxStorage.logActivity('Exported PDF Brief', currentProject.project_name);
}

async function quickExportJson() {
  const resp = await fetch('/api/export/json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentProject),
  });
  if (!resp.ok) {
    alert('Failed to export JSON.');
    return;
  }
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(currentProject.project_name || 'alone_fox').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 50)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  window.AloneFoxStorage.logActivity('Exported JSON Project', currentProject.project_name);
}

function closeModal() {
  document.getElementById('finding-modal-backdrop').classList.remove('open');
  editContext = null;
}

function handleModalSubmit(e) {
  e.preventDefault();
  if (!editContext) return;

  if (editContext.mode === 'project-meta') {
    const newName = document.getElementById('edit-proj-name').value.trim();
    if (!newName) return;
    currentProject.project_name = newName;
    currentProject.project_description = document.getElementById('edit-proj-desc').value.trim();
    currentProject.analysis.project_name = newName;
    currentProject.analysis.project_description = currentProject.project_description;
    if (currentProject.brief) currentProject.brief.project_name = newName;
    if (persistProject('Updated Project Info')) {
      document.getElementById('analysis-project-title').textContent = newName;
      closeModal();
    }
    return;
  }

  if (editContext.mode === 'add') {
    const desc = document.getElementById('edit-description').value.trim();
    if (!desc) return;
    const nextNum = (currentProject.analysis.confirmed || []).length + 1;
    currentProject.analysis.confirmed.push({
      id: `REQ-${String(nextNum).padStart(3, '0')}`,
      description: desc,
      category: document.getElementById('edit-category').value.trim() || 'Human-Added Requirement',
      evidence: document.getElementById('edit-evidence').value.trim() || 'Added manually by human reviewer.',
      explanation: 'Manually added during human validation.',
      validation_status: 'confirmed',
      edited: true,
    });
    activeTab = 'confirmed';
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === 'confirmed'));
    persistProject('Added Custom Requirement');
    closeModal();
    renderActiveTab();
    return;
  }

  const { listKey, id } = editContext;
  const arr = currentProject.analysis[listKey] || [];
  const idx = arr.findIndex((x) => x.id === id);
  if (idx === -1) return;
  const item = arr[idx];

  if (listKey === 'confirmed') {
    item.description = document.getElementById('edit-description').value.trim() || item.description;
    item.category = document.getElementById('edit-category').value.trim() || item.category;
    item.explanation = document.getElementById('edit-explanation').value.trim() || item.explanation;
    item.edited = true;
    const target = document.getElementById('edit-reclassify').value;
    if (target === 'unclear') {
      arr.splice(idx, 1);
      currentProject.analysis.unclear.push({
        id: `UNC-${String(currentProject.analysis.unclear.length + 1).padStart(3, '0')}`,
        original_statement: item.evidence || item.description,
        explanation: item.explanation,
        clarification_needed: 'Reclassified by human reviewer for clarification.',
        suggested_question: `Could you clarify the details of: "${item.description}"?`,
        priority: 'Medium',
        evidence: item.evidence,
        evidence_location: item.evidence_location,
        validation_status: 'pending',
        edited: true,
        ai_original: item.ai_original,
      });
    }
  } else if (listKey === 'unclear') {
    item.original_statement = document.getElementById('edit-statement').value.trim() || item.original_statement;
    item.explanation = document.getElementById('edit-explanation').value.trim() || item.explanation;
    item.clarification_needed = document.getElementById('edit-needed').value.trim() || item.clarification_needed;
    item.suggested_question = document.getElementById('edit-question').value.trim() || item.suggested_question;
    item.edited = true;
    const target = document.getElementById('edit-reclassify').value;
    if (target === 'confirmed') {
      arr.splice(idx, 1);
      currentProject.analysis.confirmed.push({
        id: `REQ-${String(currentProject.analysis.confirmed.length + 1).padStart(3, '0')}`,
        description: item.original_statement,
        category: 'Clarified & Confirmed',
        evidence: item.evidence || item.original_statement,
        explanation: item.explanation,
        evidence_location: item.evidence_location,
        validation_status: 'confirmed',
        edited: true,
        ai_original: item.ai_original,
      });
    }
  } else if (listKey === 'missing') {
    item.missing_decision = document.getElementById('edit-missing').value.trim() || item.missing_decision;
    item.why_it_matters = document.getElementById('edit-why').value.trim() || item.why_it_matters;
    item.suggested_question = document.getElementById('edit-question').value.trim() || item.suggested_question;
    item.edited = true;
  } else if (listKey === 'conflicts') {
    item.explanation = document.getElementById('edit-explanation').value.trim() || item.explanation;
    item.suggested_question = document.getElementById('edit-question').value.trim() || item.suggested_question;
    item.edited = true;
  }

  persistProject('Edited Finding');
  closeModal();
  renderActiveTab();
}
