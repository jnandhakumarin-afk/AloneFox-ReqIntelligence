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

  const ambientBtn = document.getElementById('btn-toggle-ambient');
  if (ambientBtn) {
    const syncAmbientLabel = () => {
      const paused = document.body.classList.contains('ambient-paused');
      ambientBtn.textContent = paused ? 'Resume Motion' : 'Pause Motion';
      ambientBtn.setAttribute('aria-pressed', String(paused));
    };
    syncAmbientLabel();
    ambientBtn.addEventListener('click', () => {
      const paused = document.body.classList.toggle('ambient-paused');
      try {
        localStorage.setItem('alone_fox_ambient_paused', String(paused));
      } catch {}
      syncAmbientLabel();
    });
  }

  renderRecentProjects(projects);
  renderRecentActivity(activities);
});

function renderRecentProjects(projects) {
  const el = document.getElementById('recent-projects-list');
  if (!el) return;

  if (projects.length === 0) {
    el.innerHTML = `
      <div style="text-align:center;padding:24px 12px;">
        <div class="empty-emblem" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        </div>
        <div class="notice notice-info" style="text-align:left;">
          No saved brief reviews yet. Click <strong>Start New Brief Review</strong> to analyze your first client request.
        </div>
      </div>
    `;
    return;
  }

  el.innerHTML = projects
    .slice(0, 4)
    .map((p, idx) => {
      const a = p.analysis || {};
      const cCount = (a.confirmed || []).length;
      const uCount = (a.unclear || []).length;
      const mCount = (a.missing || []).length;
      const kCount = (a.conflicts || []).length;
      const compScore = Number(a.completeness?.score ?? 0);
      return `
        <div class="project-row stagger-item" style="--stagger-index:${idx};">
          <div style="flex:1;min-width:220px;">
            <div style="font-weight:700;font-size:15px;">${window.AloneFoxUI.escapeHtml(p.project_name)}</div>
            <div class="text-secondary" style="font-size:12px;margin-top:3px;">
              Updated ${window.AloneFoxUI.formatDate(p.updated_at)} &bull; ${window.AloneFoxUI.escapeHtml(a.mode_label || 'ALONE FOX Review')}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
              <span class="badge badge-confirmed">${cCount} Confirmed</span>
              <span class="badge badge-unclear">${uCount} Unclear</span>
              <span class="badge badge-missing">${mCount} Missing</span>
              <span class="badge badge-conflict">${kCount} Conflicts</span>
            </div>
            <div style="margin-top:10px;max-width:320px;">
              <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;" class="text-secondary">
                <span>Indicative Completeness</span>
                <span>${compScore}%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" data-progress-width="${compScore}%"></div>
              </div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-secondary btn-sm" data-open-id="${window.AloneFoxUI.escapeHtml(p.id)}">Open Analysis</button>
          </div>
        </div>
      `;
    })
    .join('');

  requestAnimationFrame(() => {
    el.querySelectorAll('[data-progress-width]').forEach((bar) => {
      bar.style.width = bar.getAttribute('data-progress-width');
    });
  });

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
      <div class="activity-row">
        <div>
          <strong>${window.AloneFoxUI.escapeHtml(act.action)}</strong>
          <div class="text-secondary" style="font-size:12px;">${window.AloneFoxUI.escapeHtml(act.detail)}</div>
        </div>
        <div class="text-muted" style="font-size:11.5px;white-space:nowrap;">${window.AloneFoxUI.formatDate(act.timestamp)}</div>
      </div>`
    )
    .join('');
}
