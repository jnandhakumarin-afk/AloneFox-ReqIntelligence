/**
 * Project History & JSON Import/Export Controller.
 */

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('projects');

  const searchInput = document.getElementById('search-projects');
  searchInput.addEventListener('input', () => renderProjects(searchInput.value));

  document.getElementById('import-json-input').addEventListener('change', handleImportFile);
  renderProjects('');
});

function renderProjects(filterQuery) {
  const esc = window.AloneFoxUI.escapeHtml;
  const all = window.AloneFoxStorage.getAllProjects();
  const query = (filterQuery || '').trim().toLowerCase();
  const filtered = query
    ? all.filter((p) => (p.project_name || '').toLowerCase().includes(query) || (p.original_request || '').toLowerCase().includes(query))
    : all;

  document.getElementById('projects-count-label').textContent = `${filtered.length} of ${all.length} projects`;
  const container = document.getElementById('projects-list-container');

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="card reveal" style="text-align:center;padding:42px;">
        <div class="empty-emblem" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
        </div>
        <h3>No Matching Projects Found</h3>
        <p class="text-secondary" style="max-width:44ch;margin:10px auto 20px;">Create a new brief review or import an exported ALONE FOX JSON file.</p>
        <a href="review.html" class="btn btn-primary">Create New Review</a>
      </div>`;
    return;
  }

  container.innerHTML = filtered
    .map((p, idx) => {
      const a = p.analysis || {};
      const snippet = (p.original_request || a.original_request || '').slice(0, 220);
      const comp = a.completeness?.score ?? null;
      return `
      <article class="card card-elevate mb-16 stagger-item" style="--stagger-index:${idx};" data-proj-card="${esc(p.id)}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
          <div>
            <h2 style="font-size:17px;">${esc(p.project_name)}</h2>
            <div class="text-secondary" style="font-size:12.5px;margin-top:4px;">
              Created: ${window.AloneFoxUI.formatDate(p.created_at)} &bull; Updated: ${window.AloneFoxUI.formatDate(p.updated_at)}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
              <span class="badge badge-neutral">${esc(p.review_status || 'In Review')}</span>
              <span class="badge badge-confirmed">${(a.confirmed || []).length} Confirmed</span>
              <span class="badge badge-unclear">${(a.unclear || []).length} Unclear</span>
              <span class="badge badge-missing">${(a.missing || []).length} Missing</span>
              <span class="badge badge-conflict">${(a.conflicts || []).length} Conflicts</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-open="${esc(p.id)}">Open Analysis</button>
            <button type="button" class="btn btn-secondary btn-sm" data-brief="${esc(p.id)}">Open Brief</button>
            <button type="button" class="btn btn-secondary btn-sm" data-expand="${esc(p.id)}">Details</button>
            <button type="button" class="btn btn-secondary btn-sm" data-dup="${esc(p.id)}">Duplicate</button>
            <button type="button" class="btn btn-danger btn-sm" data-del="${esc(p.id)}">Delete</button>
          </div>
        </div>
        <div class="project-details-drawer" id="drawer-${esc(p.id)}">
          <div class="evidence-box" style="margin-bottom:0;">
            <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:6px;">
              <strong>Original Request Preview</strong>
              ${comp !== null ? `<span class="badge badge-neutral">Completeness Heuristic: ${comp}%</span>` : ''}
            </div>
            <div class="text-secondary">${esc(snippet)}${snippet.length >= 220 ? '...' : ''}</div>
          </div>
        </div>
      </article>`;
    })
    .join('');

  container.querySelectorAll('[data-open]').forEach((b) =>
    b.addEventListener('click', () => {
      window.AloneFoxStorage.setActiveProjectId(b.getAttribute('data-open'));
      window.location.href = 'analysis.html';
    })
  );
  container.querySelectorAll('[data-brief]').forEach((b) =>
    b.addEventListener('click', () => {
      window.AloneFoxStorage.setActiveProjectId(b.getAttribute('data-brief'));
      window.location.href = 'brief.html';
    })
  );
  container.querySelectorAll('[data-expand]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-expand');
      const drawer = document.getElementById(`drawer-${id}`);
      if (!drawer) return;
      const open = drawer.classList.toggle('open');
      b.textContent = open ? 'Hide Details' : 'Details';
    })
  );
  container.querySelectorAll('[data-dup]').forEach((b) =>
    b.addEventListener('click', () => {
      const dup = window.AloneFoxStorage.duplicateProject(b.getAttribute('data-dup'));
      if (!dup) {
        window.AloneFoxUI.showToast(window.AloneFoxStorage.getLastStorageError() || 'Unable to duplicate project.', 'error');
        return;
      }
      window.AloneFoxUI.showToast(`Duplicated "${dup.project_name}"`, 'success');
      renderProjects(document.getElementById('search-projects').value);
    })
  );
  container.querySelectorAll('[data-del]').forEach((b) =>
    b.addEventListener('click', () => {
      const id = b.getAttribute('data-del');
      if (confirm('Delete this saved project from browser storage?')) {
        const card = container.querySelector(`[data-proj-card="${CSS.escape(id)}"]`);
        const runDelete = () => {
          const res = window.AloneFoxStorage.deleteProject(id);
          if (res === null) {
            window.AloneFoxUI.showToast(window.AloneFoxStorage.getLastStorageError() || 'Unable to delete project.', 'error');
            return;
          }
          window.AloneFoxUI.showToast('Project deleted.', 'warn');
          renderProjects(document.getElementById('search-projects').value);
        };
        if (card && !document.body.classList.contains('reduced-motion')) {
          card.classList.add('card-removing');
          setTimeout(runDelete, 210);
        } else {
          runDelete();
        }
      }
    })
  );
}

async function handleImportFile(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const alertBox = document.getElementById('projects-alert');

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);

    const resp = await fetch('/api/projects/validate-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    });
    const check = await resp.json();
    if (!resp.ok) {
      throw new Error(check.message || 'Invalid project JSON.');
    }

    const normalizedImport = {
      ...parsed,
      id: window.AloneFoxStorage.generateId('proj'),
      original_request: parsed.original_request || parsed.analysis?.original_request || '',
    };
    const imported = window.AloneFoxStorage.upsertProject(normalizedImport);
    if (!imported) {
      throw new Error(window.AloneFoxStorage.getLastStorageError() || 'Browser LocalStorage write failed.');
    }
    window.AloneFoxStorage.logActivity('Imported Project JSON', imported.project_name);
    alertBox.className = 'notice notice-ok mb-16';
    alertBox.textContent = `Imported "${imported.project_name}" successfully.`;
    alertBox.style.display = 'block';
    window.AloneFoxUI.showToast(`Imported "${imported.project_name}"`, 'success');
    renderProjects('');
  } catch (err) {
    alertBox.className = 'notice notice-error mb-16';
    alertBox.textContent = `Import failed: ${err.message}`;
    alertBox.style.display = 'block';
    window.AloneFoxUI.showToast(`Import failed: ${err.message}`, 'error');
  } finally {
    e.target.value = '';
  }
}
