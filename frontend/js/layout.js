/**
 * SkillProof AI — Shared UI Shell (Navbar, Role Sidebar, Theme Toggle, Backend Status Banner)
 */

import { STORAGE_KEYS } from './config.js';
import { checkBackendHealth, escapeHtml, isDemoModeForced, setDemoModeForced } from './api.js';
import { getCurrentUser, logoutUser } from './auth.js';

export function initTheme() {
  const saved = localStorage.getItem(STORAGE_KEYS.THEME);
  if (saved === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

export function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = isDark ? 'Light' : 'Dark';
  });
}

const ROLE_NAVS = {
  learner: [
    { href: 'dashboard.html', label: 'Dashboard', icon: 'layout-grid' },
    { href: 'assessments.html', label: 'Assessment Center', icon: 'code-2' },
    { href: 'skill-analysis.html', label: 'Skill Analysis', icon: 'bar-chart-3' },
    { href: 'roadmap.html', label: 'Learning Roadmap', icon: 'map' },
    { href: 'portfolio.html', label: 'Skill Portfolio', icon: 'briefcase' },
    { href: 'credentials.html', label: 'Digital Credentials', icon: 'award' },
    { href: 'jobs.html', label: 'Job Explorer', icon: 'compass' },
    { href: 'settings.html', label: 'Settings', icon: 'settings' },
  ],
  recruiter: [
    { href: 'recruiter-dashboard.html', label: 'Candidate Discovery', icon: 'users' },
    { href: 'verify.html', label: 'Verify Credential', icon: 'shield-check' },
    { href: 'settings.html', label: 'Settings', icon: 'settings' },
  ],
  admin: [
    { href: 'admin-dashboard.html', label: 'Admin Console', icon: 'shield' },
    { href: 'verify.html', label: 'Verify Credential', icon: 'shield-check' },
    { href: 'settings.html', label: 'Settings', icon: 'settings' },
  ],
};

function iconSvg(name) {
  const icons = {
    'layout-grid': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    'code-2': '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
    'bar-chart-3': '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'shield-check': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  };
  return `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
}

export async function renderAppShell({ activePage = '', pageTitle = '' } = {}) {
  initTheme();
  const user = getCurrentUser();
  const navItems = ROLE_NAVS[user?.role || 'learner'] || ROLE_NAVS.learner;
  const headerMount = document.getElementById('sp-shell-header');
  const sidebarMount = document.getElementById('sp-shell-sidebar');

  const isDark = document.documentElement.classList.contains('dark');

  if (headerMount) {
    headerMount.innerHTML = `
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 h-16 flex items-center justify-between no-print">
        <div class="flex items-center gap-3">
          <button id="sp-mobile-menu-btn" class="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100" aria-label="Toggle Menu">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <a href="index.html" class="flex items-center gap-2.5 font-bold text-slate-900 tracking-tight">
            <span class="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-sm font-extrabold shadow-sm">SP</span>
            <span>SkillProof <span class="text-indigo-600">AI</span></span>
          </a>
          ${pageTitle ? `<span class="hidden sm:inline-block text-slate-300">/</span><span class="hidden sm:inline-block text-sm font-medium text-slate-600">${escapeHtml(pageTitle)}</span>` : ''}
        </div>
        <div class="flex items-center gap-2.5">
          <span id="sp-mode-pill" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-amber-200 bg-amber-50 text-amber-800">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> Checking API...
          </span>
          <button id="sp-theme-toggle" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-100" title="Toggle Dark Mode">
            <span data-theme-label>${isDark ? 'Light' : 'Dark'}</span>
          </button>
          ${
            user
              ? `<div class="hidden md:flex items-center gap-2 pl-2 border-l border-slate-200">
                  <div class="text-right">
                    <div class="text-xs font-semibold text-slate-800 leading-tight">${escapeHtml(user.display_name || user.full_name)}</div>
                    <div class="text-[11px] uppercase tracking-wider text-indigo-600 font-semibold">${escapeHtml(user.role)}</div>
                  </div>
                  <button id="sp-logout-btn" class="ml-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200">Logout</button>
                </div>`
              : `<a href="login.html" class="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Login</a>`
          }
        </div>
      </header>
      <div id="sp-demo-banner" class="hidden border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
        <div>
          <strong>Demo Mode Active:</strong> Django REST backend was not detected at the configured API URL. Using local rule-based evaluators and browser persistence. No unverified scores are marked as externally verified.
        </div>
        <button id="sp-retry-backend" class="px-2.5 py-1 rounded bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100">Retry Live API</button>
      </div>
    `;
  }

  if (sidebarMount && user) {
    const linksHtml = navItems
      .map((item) => {
        const isActive = activePage === item.href;
        return `
          <a href="${item.href}" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
            isActive
              ? 'bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }">
            ${iconSvg(item.icon)}
            <span>${escapeHtml(item.label)}</span>
          </a>
        `;
      })
      .join('');

    sidebarMount.innerHTML = `
      <aside id="sp-sidebar-drawer" class="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-slate-200 bg-white min-h-[calc(100vh-4rem)] p-4 justify-between no-print">
        <nav class="space-y-1">${linksHtml}</nav>
        <div class="pt-4 mt-6 border-t border-slate-200 space-y-2">
          <div class="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600">
            <div class="font-semibold text-slate-800 mb-0.5">Fairness First</div>
            Scores reflect verified coding, reasoning, voice & project evidence — never college name or marks.
          </div>
          <button id="sp-mobile-logout-btn" class="w-full lg:hidden px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50">Logout</button>
        </div>
      </aside>
    `;
  }

  document.getElementById('sp-theme-toggle')?.addEventListener('click', toggleTheme);
  document.getElementById('sp-logout-btn')?.addEventListener('click', logoutUser);
  document.getElementById('sp-mobile-logout-btn')?.addEventListener('click', logoutUser);
  document.getElementById('sp-mobile-menu-btn')?.addEventListener('click', () => {
    const drawer = document.getElementById('sp-sidebar-drawer');
    if (drawer) {
      drawer.classList.toggle('hidden');
      drawer.classList.toggle('fixed');
      drawer.classList.toggle('inset-y-16');
      drawer.classList.toggle('left-0');
      drawer.classList.toggle('z-40');
      drawer.classList.toggle('shadow-xl');
    }
  });

  document.getElementById('sp-retry-backend')?.addEventListener('click', async () => {
    setDemoModeForced(false);
    await refreshConnectionBadge();
  });

  await refreshConnectionBadge();
}

export async function refreshConnectionBadge() {
  const pill = document.getElementById('sp-mode-pill');
  const banner = document.getElementById('sp-demo-banner');
  if (!pill) return;

  const health = await checkBackendHealth();
  if (health.reachable) {
    const aiTag = health.ai_mode === 'live' ? 'AI Live' : 'Rule-Based AI';
    pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-emerald-200 bg-emerald-50 text-emerald-800';
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Live Django API · ${aiTag}`;
    banner?.classList.add('hidden');
  } else {
    pill.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-amber-200 bg-amber-50 text-amber-800';
    pill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span> ${isDemoModeForced() ? 'Demo Mode (Manual)' : 'Demo Mode (Offline Fallback)'}`;
    banner?.classList.remove('hidden');
  }
}
