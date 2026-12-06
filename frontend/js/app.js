/**
 * Shared UI Shell, Navigation Sidebar, Settings Hydration, and Utilities.
 */

const NAV_ITEMS = [
  {
    id: 'dashboard',
    href: 'dashboard.html',
    label: 'Dashboard',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/></svg>',
  },
  {
    id: 'review',
    href: 'review.html',
    label: 'New Review',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
  },
  {
    id: 'projects',
    href: 'projects.html',
    label: 'Projects',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  },
  {
    id: 'analysis',
    href: 'analysis.html',
    label: 'Analysis',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 19h16M7 15V9M12 15V5M17 15v-4"/></svg>',
  },
  {
    id: 'brief',
    href: 'brief.html',
    label: 'Project Brief',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>',
  },
  {
    id: 'settings',
    href: 'settings.html',
    label: 'Settings',
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  },
];

function initShell(activePageId) {
  const settings = window.AloneFoxStorage.loadSettings();
  if (settings.reducedMotion) {
    document.body.classList.add('reduced-motion');
  }

  const sidebar = document.getElementById('app-sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <a href="dashboard.html" class="sidebar-brand" aria-label="ALONE FOX Home" title="ALONE FOX">
        <img src="assets/logo/alone-fox-logo.svg" alt="ALONE FOX Logo" />
      </a>
      <nav class="sidebar-nav" aria-label="Primary Navigation">
        ${NAV_ITEMS.map(
          (item) => `
          <a href="${item.href}"
             class="nav-item ${item.id === activePageId ? 'active' : ''}"
             data-tooltip="${item.label}"
             aria-label="${item.label}"
             title="${item.label}">
            ${item.icon}
          </a>`
        ).join('')}
      </nav>
      <div class="sidebar-footer">
        <span class="badge badge-neutral" style="font-size:10px;padding:3px 7px;background:rgba(255,255,255,0.08);color:#cbd5e1;border-color:rgba(255,255,255,0.14)">Guest</span>
      </div>
    `;
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function animateCountUp(el, target) {
  if (!el) return;
  const end = Number(target) || 0;
  if (document.body.classList.contains('reduced-motion') || end === 0) {
    el.textContent = String(end);
    return;
  }
  const duration = 500;
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const val = Math.round(end * (1 - Math.pow(1 - t, 3)));
    el.textContent = String(val);
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

window.AloneFoxUI = {
  initShell,
  escapeHtml,
  formatDate,
  animateCountUp,
};
