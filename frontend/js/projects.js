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
      <div class="card" style="text-align:center;padding:38px;">
        <h3>No Matching Projects Found</h3>
        <p style="color:var(--light-muted);">Create a new brief review or import an exported ALONE FOX JSON file.</p>
        <a href="review.html" class="btn btn-primary">Create New Review</a>
      </div>`;
    return;
  }

  container.innerHTML = filtered
    .map((p) => {
      const a = p.analysis || {};
      return `
      <article class="card card-elevate mb-16">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;">
          <div>
            <h2 style="font-size:17px;">${esc(p.project_name)}</h2>
            <div style="font-size:12.5px;color:var(--light-muted);margin-top:4px;">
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
            <button type="button" class="btn btn-secondary btn-sm" data-dup="${esc(p.id)}">Duplicate</button>
            <button type="button" class="btn btn-danger btn-sm" data-del="${esc(p.id)}">Delete</button>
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
  container.querySelectorAll('[data-dup]').forEach((b) =>
    b.addEventListener('click', () => {
      const dup = window.AloneFoxStorage.duplicateProject(b.getAttribute('data-dup'));
      if (!dup) {
        alert(window.AloneFoxStorage.getLastStorageError() || 'Unable to duplicate project in browser storage.');
        return;
      }
      renderProjects(document.getElementById('search-projects').value);
    })
  );
  container.querySelectorAll('[data-del]').forEach((b) =>
    b.addEventListener('click', () => {
      if (confirm('Delete this saved project from browser storage?')) {
        const res = window.AloneFoxStorage.deleteProject(b.getAttribute('data-del'));
        if (res === null) {
          alert(window.AloneFoxStorage.getLastStorageError() || 'Unable to delete project from browser storage.');
          return;
        }
        renderProjects(document.getElementById('search-projects').value);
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
    renderProjects('');
  } catch (err) {
    alertBox.className = 'notice notice-error mb-16';
    alertBox.textContent = `Import failed: ${err.message}`;
    alertBox.style.display = 'block';
  } finally {
    e.target.value = '';
  }
}
