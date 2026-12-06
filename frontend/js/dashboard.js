/**
 * Dashboard Screen Controller.
 * Computes live metrics purely from user's real LocalStorage projects (zero fake stats).
 */

document.addEventListener('DOMContentLoaded', () => {
  window.AloneFoxUI.initShell('dashboard');

  const projects = window.AloneFoxStorage.getAllProjects();
  const activities = window.AloneFoxStorage.getActivities();

  const totalProjects = projects.length;
  const completedReviews = projects.filter((p) => {
    const status = (p.review_status || p.brief?.review_status || '').toLowerCase();
    return status.includes('ready') || status.includes('completed') || Boolean(p.brief);
  }).length;

  let totalQuestions = 0;
  let validatedItems = 0;

  for (const p of projects) {
    const a = p.analysis || {};
    totalQuestions += (a.clarification_questions || []).length;
    const allItems = [
      ...(a.confirmed || []),
      ...(a.unclear || []),
      ...(a.missing || []),
      ...(a.conflicts || []),
    ];
    validatedItems += allItems.filter(
      (i) => i.validation_status === 'confirmed' || i.validation_status === 'rejected' || i.edited
    ).length;
  }

  window.AloneFoxUI.animateCountUp(document.getElementById('kpi-total-projects'), totalProjects);
  window.AloneFoxUI.animateCountUp(document.getElementById('kpi-completed-reviews'), completedReviews);
  window.AloneFoxUI.animateCountUp(document.getElementById('kpi-total-questions'), totalQuestions);
  window.AloneFoxUI.animateCountUp(document.getElementById('kpi-validated-items'), validatedItems);

  const resumeBtn = document.getElementById('btn-resume-latest');
  if (projects.length === 0 && resumeBtn) {
    resumeBtn.style.display = 'none';
  }

  renderRecentProjects(projects);
  renderRecentActivity(activities);
});

function renderRecentProjects(projects) {
  const el = document.getElementById('recent-projects-list');
  if (!el) return;

  if (projects.length === 0) {
    el.innerHTML = `
      <div class="notice notice-info">
        No saved brief reviews yet. Click <strong>Start New Brief Review</strong> to analyze your first client request.
      </div>
    `;
    return;
  }

  el.innerHTML = projects
    .slice(0, 4)
    .map((p) => {
      const a = p.analysis || {};
      const cCount = (a.confirmed || []).length;
      const uCount = (a.unclear || []).length;
      const mCount = (a.missing || []).length;
      const kCount = (a.conflicts || []).length;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-bottom:1px solid var(--light-border);flex-wrap:wrap;">
          <div>
            <div style="font-weight:700;font-size:15px;">${window.AloneFoxUI.escapeHtml(p.project_name)}</div>
            <div style="font-size:12px;color:var(--light-muted);margin-top:3px;">
              Updated ${window.AloneFoxUI.formatDate(p.updated_at)} &bull; Provider: ${window.AloneFoxUI.escapeHtml(a.provider_label || a.provider || '—')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
              <span class="badge badge-confirmed">${cCount} Confirmed</span>
              <span class="badge badge-unclear">${uCount} Unclear</span>
              <span class="badge badge-missing">${mCount} Missing</span>
              <span class="badge badge-conflict">${kCount} Conflicts</span>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-secondary btn-sm" data-open-id="${window.AloneFoxUI.escapeHtml(p.id)}">Open Analysis</button>
          </div>
        </div>
      `;
    })
    .join('');

  el.querySelectorAll('[data-open-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      window.AloneFoxStorage.setActiveProjectId(btn.getAttribute('data-open-id'));
      window.location.href = 'analysis.html';
    });
  });
}

function renderRecentActivity(activities) {
  const el = document.getElementById('recent-activity-list');
  if (!el) return;

  if (!activities || activities.length === 0) {
    el.innerHTML = `<p style="font-size:13.5px;color:var(--light-muted);">No recorded activity yet. Actions such as running an analysis, validating findings, or exporting a brief will appear here.</p>`;
    return;
  }

  el.innerHTML = activities
    .slice(0, 6)
    .map(
      (act) => `
      <div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">
        <div>
          <strong>${window.AloneFoxUI.escapeHtml(act.action)}</strong>
          <div style="color:var(--light-muted);font-size:12px;">${window.AloneFoxUI.escapeHtml(act.detail)}</div>
        </div>
        <div style="color:var(--light-muted);font-size:11.5px;white-space:nowrap;">${window.AloneFoxUI.formatDate(act.timestamp)}</div>
      </div>`
    )
    .join('');
}
