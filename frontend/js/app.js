/**
 * Shared UI Shell, Expandable Sidebar, Mobile Navigation Drawer,
 * Smooth Page Transitions, Toast Notifications, and Utilities.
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
  try {
    if (localStorage.getItem('alone_fox_sidebar_expanded') === 'true') {
      document.body.classList.add('sidebar-expanded');
    }
    if (localStorage.getItem('alone_fox_ambient_paused') === 'true') {
      document.body.classList.add('ambient-paused');
    }
  } catch {
    // Ignore storage read issues
  }

  const sidebar = document.getElementById('app-sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-top">
        <a href="dashboard.html" class="sidebar-brand" aria-label="ALONE FOX Home" title="ALONE FOX">
          <img src="assets/logo/alone-fox-logo.svg" alt="ALONE FOX Logo" />
          <span class="sidebar-brand-text">ALONE FOX</span>
        </a>
      </div>
      <nav class="sidebar-nav" aria-label="Primary Navigation">
        ${NAV_ITEMS.map(
          (item) => `
          <a href="${item.href}"
             class="nav-item ${item.id === activePageId ? 'active' : ''}"
             data-tooltip="${item.label}"
             aria-label="${item.label}"
             title="${item.label}">
            ${item.icon}
            <span class="nav-label">${item.label}</span>
          </a>`
        ).join('')}
      </nav>
      <div class="sidebar-footer">
        <span class="guest-pill">Guest</span>
        <button type="button" id="btn-sidebar-toggle" class="sidebar-toggle" aria-label="Toggle sidebar labels" title="Expand or collapse sidebar">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
        </button>
      </div>
    `;

    document.getElementById('btn-sidebar-toggle')?.addEventListener('click', () => {
      const expanded = document.body.classList.toggle('sidebar-expanded');
      try {
        localStorage.setItem('alone_fox_sidebar_expanded', String(expanded));
      } catch {}
    });
  }

  setupMobileDrawer(activePageId);
  setupSmoothNavigation();
  ensureToastContainer();
}

function setupMobileDrawer(activePageId) {
  const topbarBrand = document.querySelector('.topbar-brand');
  if (!topbarBrand) return;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mobile-drawer-toggle';
  btn.setAttribute('aria-label', 'Open navigation menu');
  btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
  topbarBrand.prepend(btn);

  const backdrop = document.createElement('div');
  backdrop.className = 'mobile-drawer-backdrop';

  const drawer = document.createElement('aside');
  drawer.className = 'mobile-drawer';
  drawer.setAttribute('aria-label', 'Mobile Navigation');
  drawer.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <img src="assets/logo/alone-fox-logo.svg" alt="ALONE FOX" width="32" height="32" style="border-radius:8px;" />
        <strong style="font-size:15px;">ALONE FOX</strong>
      </div>
      <button type="button" id="btn-close-mobile-drawer" class="btn btn-secondary btn-sm">Close</button>
    </div>
    ${NAV_ITEMS.map(
      (item) => `
      <a href="${item.href}"
         class="nav-item ${item.id === activePageId ? 'active' : ''}"
         style="width:100%;justify-content:flex-start;padding:0 14px;"
         aria-label="${item.label}">
        ${item.icon}
        <span class="nav-label" style="display:inline;opacity:1;">${item.label}</span>
      </a>`
    ).join('')}
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);

  const close = () => {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
  };

  btn.addEventListener('click', () => {
    drawer.classList.add('open');
    backdrop.classList.add('open');
  });
  backdrop.addEventListener('click', close);
  drawer.querySelector('#btn-close-mobile-drawer')?.addEventListener('click', close);
}

function setupSmoothNavigation() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link) return;
    if (link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:')) return;
    if (document.body.classList.contains('reduced-motion')) return;

    e.preventDefault();
    document.body.classList.add('page-leaving');
    setTimeout(() => {
      window.location.href = href;
    }, 150);
  });
}

function ensureToastContainer() {
  if (!document.getElementById('toast-container')) {
    const el = document.createElement('div');
    el.id = 'toast-container';
    el.className = 'toast-container';
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
}

function showToast(message, type = 'info') {
  ensureToastContainer();
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-hiding');
    setTimeout(() => toast.remove(), 220);
  }, 2600);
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
  const duration = 420;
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
  showToast,
  escapeHtml,
  formatDate,
  animateCountUp,
};
