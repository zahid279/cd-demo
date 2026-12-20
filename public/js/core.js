/**
 * ProofCraft — Lightweight Core (Offline Cache, Draft Queue, Bilingual EN/KN, SVG Growth Chart)
 */

const USER_KEY = 'pc_user';
const THEME_KEY = 'pc_theme';
const LANG_KEY = 'pc_lang';
const DRAFT_KEY = 'pc_drafts_v1';
const QUEUE_KEY = 'pc_offline_queue_v1';

let csrfCache = '';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function levelBadge(level) {
  const l = String(level || '').toLowerCase();
  if (l === 'strong') return 'pill pill-strong';
  if (l === 'working') return 'pill pill-working';
  return 'pill pill-beginner';
}

export function toast(msg, type = 'info') {
  let wrap = document.getElementById('pc-toasts');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'pc-toasts';
    wrap.className = 'toast-wrap';
    document.body.appendChild(wrap);
  }
  const cls = { success: 'toast-ok', error: 'toast-err', warning: 'toast-warn', info: 'toast-info' };
  const el = document.createElement('div');
  el.className = `toast ${cls[type] || 'toast-info'}`;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function getCookie(name) {
  const m = document.cookie.match(new RegExp(`(^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[2]) : '';
}

export async function api(path, { method = 'GET', body = null, isFormData = false } = {}) {
  const upper = method.toUpperCase();
  const headers = {};
  if (!isFormData && body !== null) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD', 'OPTIONS'].includes(upper)) {
    if (!csrfCache) csrfCache = getCookie('sp_csrf');
    if (!csrfCache) {
      const c = await fetch('/api/auth/csrf', { credentials: 'include' }).then((r) => r.json()).catch(() => ({}));
      csrfCache = c.csrfToken || getCookie('sp_csrf');
    }
    if (csrfCache) headers['X-CSRFToken'] = csrfCache;
  }

  const res = await fetch(path, {
    method: upper,
    headers,
    credentials: 'include',
    body: body === null ? undefined : isFormData ? body : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (data?.csrfToken) csrfCache = data.csrfToken;
  if (!res.ok) {
    const err = new Error(data.detail || data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// --- Offline Drafts & Reconnect Sync (Patchy Connectivity Priority) ---
export function saveDraft(assessmentId, payload) {
  try {
    const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
    all[String(assessmentId)] = { ...payload, savedAt: new Date().toISOString() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  } catch {}
}

export function loadDraft(assessmentId) {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')[String(assessmentId)] || null;
  } catch {
    return null;
  }
}

export function queueOfflineSubmission(assessmentId, payload) {
  const list = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  list.push({ assessmentId, payload, queuedAt: new Date().toISOString() });
  localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
}

export async function flushOfflineQueue() {
  const list = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
  if (!list.length || !navigator.onLine) return 0;
  const remaining = [];
  let synced = 0;
  for (const item of list) {
    try {
      await api(`/api/assessments/${item.assessmentId}/submit`, { method: 'POST', body: item.payload });
      synced++;
    } catch {
      remaining.push(item);
    }
  }
  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  if (synced) toast(`Synced ${synced} offline submission(s)!`, 'success');
  return synced;
}

window.addEventListener('online', () => { flushOfflineQueue(); updateNetworkPill(); });
window.addEventListener('offline', () => updateNetworkPill());

function updateNetworkPill() {
  const el = document.getElementById('pc-net-pill');
  if (!el) return;
  if (navigator.onLine) {
    el.className = 'pill pill-strong';
    el.textContent = '● Online';
  } else {
    el.className = 'pill pill-beginner';
    el.textContent = '● Offline (Drafts Saved Locally)';
  }
}

// --- Session & RBAC ---
export function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; }
}

export function setUser(user) {
  if (!user) { localStorage.removeItem(USER_KEY); return; }
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (user.preferred_language) localStorage.setItem(LANG_KEY, user.preferred_language);
}

export function homeForRole(user) {
  if (!user) return 'login.html';
  if (user.role === 'recruiter' || user.role === 'admin') return 'recruiter.html';
  return user.onboarding_completed === false ? 'onboarding.html' : 'dashboard.html';
}

export async function requireRole(allowed = null) {
  let user = getUser();
  if (!user) {
    try {
      const me = await api('/api/auth/me');
      if (me?.user) { user = me.user; setUser(user); }
    } catch {}
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname.split('/').pop() || 'dashboard.html');
    location.replace(`login.html?next=${next}`);
    return null;
  }
  if (allowed && !allowed.includes(user.role)) {
    location.replace(homeForRole(user));
    return null;
  }
  return user;
}

export async function logout() {
  await api('/api/auth/logout', { method: 'POST', body: {} }).catch(() => {});
  setUser(null);
  location.href = 'login.html';
}

// --- Full Journey Bilingual EN / KN ---
export const I18N = {
  en: {
    nav_overview: 'Overview',
    nav_assess: 'Assess',
    nav_gap: 'Gap & Roadmap',
    nav_proof: 'Portable Proof',
    nav_settings: 'Settings',
    hero_title: 'Your Skills Deserve to Be Seen.',
    hero_sub: 'Turn practical abilities into verifiable proof. Discover skill gaps, follow a free weekly roadmap, and let recruiters find you by proven skill—never college name or marks.',
    hero_cta1: 'Start Skill Assessment',
    hero_cta2: 'How It Works',
    dash_title: 'Your Progress Overview',
    dash_next: 'Recommended Next Challenge',
    dash_growth: 'Skill Growth Over Time',
    assess_title: 'Assess Your Practical Ability',
    assess_subtitle: 'Practical challenges that reveal skill instead of testing memory.',
    assess_case_prompt: 'Identify the root cause, diagnostic steps, proposed fix, and trade-offs.',
    assess_voice_prompt: 'Record a spoken explanation and preview before submitting. Accent & fluency are never penalized.',
    assess_project_prompt: 'Submit repository & artifact evidence. Note: an uploaded certificate alone is never treated as proof.',
    gap_title: 'Skill Gap & Weekly Roadmap',
    gap_subtitle: 'Compare demonstrated skills against job requirements and follow free learning tasks.',
    proof_title: 'Portable Proof & Credentials',
    proof_subtitle: 'Share your privacy-controlled portfolio and Ed25519-signed credentials.',
    onboarding_badge: 'Step-by-Step Setup',
    onboarding_title: 'Tell us where you are starting from',
    onboarding_subtitle: 'ProofCraft never uses college name, marks, or background to score your skills.',
    onboarding_fairness: 'Fairness Guarantee: College reputation, marks, and demographic traits are excluded from all scoring.',
    onboarding_display_name: 'Display Name',
    onboarding_education: 'Education Level (Optional)',
    onboarding_role: 'Target Job Role',
    onboarding_pref_lang: 'Preferred Language',
    onboarding_langs: 'Languages Known',
    onboarding_skills: 'Self-Declared Skills (Optional)',
    onboarding_goals: 'Learning Goals (Optional)',
    onboarding_skip: 'Skip Optional',
    onboarding_save: 'Save & Continue',
  },
  kn: {
    nav_overview: 'ಅವಲೋಕನ',
    nav_assess: 'ಮೌಲ್ಯಮಾಪನ',
    nav_gap: 'ಅಂತರ & ಮಾರ್ಗಸೂಚಿ',
    nav_proof: 'ದೃಢೀಕೃತ ಪುರಾವೆ',
    nav_settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    hero_title: 'ನಿಮ್ಮ ಕೌಶಲ್ಯಗಳು ಗುರುತಿಸಲ್ಪಡಲು ಅರ್ಹವಾಗಿವೆ.',
    hero_sub: 'ನಿಮ್ಮ ಪ್ರಾಯೋಗಿಕ ಸಾಮರ್ಥ್ಯವನ್ನು ದೃಢೀಕೃತ ಪುರಾವೆಯಾಗಿ ಪರಿವರ್ತಿಸಿ. ಕೌಶಲ್ಯ ಅಂತರವನ್ನು ತಿಳಿದು, ಉಚಿತ ಸಾಪ್ತಾಹಿಕ ಮಾರ್ಗಸೂಚಿಯೊಂದಿಗೆ ಉದ್ಯೋಗಗಳಿಗೆ ಸಂಪರ್ಕ ಸಾಧಿಸಿ.',
    hero_cta1: 'ಮೌಲ್ಯಮಾಪನ ಪ್ರಾರಂಭಿಸಿ',
    hero_cta2: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    dash_title: 'ನಿಮ್ಮ ಪ್ರಗತಿ ಅವಲೋಕನ',
    dash_next: 'ಶಿಫಾರಸು ಮಾಡಿದ ಮುಂದಿನ ಸವಾಲು',
    dash_growth: 'ಸಮಯದೊಂದಿಗೆ ಕೌಶಲ್ಯ ಬೆಳವಣಿಗೆ',
    assess_title: 'ನಿಮ್ಮ ಪ್ರಾಯೋಗಿಕ ಸಾಮರ್ಥ್ಯವನ್ನು ಪರೀಕ್ಷಿಸಿ',
    assess_subtitle: 'ನೆನಪಿನ ಶಕ್ತಿಯ ಬದಲು ನಿಜವಾದ ಕೌಶಲ್ಯವನ್ನು ಅಳೆಯುವ ಪ್ರಾಯೋಗಿಕ ಸವಾಲುಗಳು.',
    assess_case_prompt: 'ಮೂಲ ಕಾರಣ, ಪರೀಕ್ಷಾ ವಿಧಾನ ಮತ್ತು ಪರಿಹಾರವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ವಿವರಿಸಿ.',
    assess_voice_prompt: 'ನಿಮ್ಮ ಧ್ವನಿ ವಿವರಣೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ ಮತ್ತು ಸಲ್ಲಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ. ಉಚ್ಚಾರಣೆಗೆ ಅಂಕ ಕಡಿತವಿಲ್ಲ.',
    assess_project_prompt: 'ಪ್ರಾಜೆಕ್ಟ್ ರೆಪೊಸಿಟರಿ ಮತ್ತು ಪುರಾವೆಗಳನ್ನು ಸಲ್ಲಿಸಿ. ಗಮನಿಸಿ: ಕೇವಲ ಪ್ರಮಾಣಪತ್ರವು ಪ್ರಾಯೋಗಿಕ ಪುರಾವೆಯಲ್ಲ.',
    gap_title: 'ಕೌಶಲ್ಯ ಅಂತರ & ಸಾಪ್ತಾಹಿಕ ಮಾರ್ಗಸೂಚಿ',
    gap_subtitle: 'ನಿಮ್ಮ ಕೌಶಲ್ಯಗಳನ್ನು ಉದ್ಯೋಗದ ಅವಶ್ಯಕತೆಗಳೊಂದಿಗೆ ಹೋಲಿಸಿ ಮತ್ತು ಉಚಿತ ಸಂಪನ್ಮೂಲಗಳಿಂದ ಕಲಿಯಿರಿ.',
    proof_title: 'ಪೋರ್ಟಬಲ್ ಪುರಾವೆ & ಪ್ರಮಾಣಪತ್ರಗಳು',
    proof_subtitle: 'ಗೌಪ್ಯತೆ ನಿಯಂತ್ರಿತ ಪೋರ್ಟ್‌ಫೋಲಿಯೊ ಮತ್ತು Ed25519 ದೃಢೀಕೃತ ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.',
    onboarding_badge: 'ಪ್ರಾರಂಭಿಕ ಸೆಟಪ್',
    onboarding_title: 'ನಿಮ್ಮ ಕಲಿಕೆಯ ಗುರಿಯನ್ನು ತಿಳಿಸಿ',
    onboarding_subtitle: 'ProofCraft ನಿಮ್ಮ ಅಂಕಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲು ಕಾಲೇಜು ಹೆಸರು ಅಥವಾ ಅಂಕಗಳನ್ನು ಬಳಸುವುದಿಲ್ಲ.',
    onboarding_fairness: 'ನ್ಯಾಯಸಮ್ಮತ ಖಾತರಿ: ಕಾಲೇಜು ಹೆಸರು ಮತ್ತು ಅಂಕಗಳನ್ನು ಮೌಲ್ಯಮಾಪನದಿಂದ ಹೊರಗಿಡಲಾಗಿದೆ.',
    onboarding_display_name: 'ಪ್ರದರ್ಶನ ಹೆಸರು',
    onboarding_education: 'ಶಿಕ್ಷಣ ಮಟ್ಟ (ಐಚ್ಛಿಕ)',
    onboarding_role: 'ಗುರಿ ಉದ್ಯೋಗ ಪಾತ್ರ',
    onboarding_pref_lang: 'ಆದ್ಯತೆಯ ಭಾಷೆ',
    onboarding_langs: 'ತಿಳಿದಿರುವ ಭಾಷೆಗಳು',
    onboarding_skills: 'ಸ್ವಯಂ-ಘೋಷಿತ ಕೌಶಲ್ಯಗಳು (ಐಚ್ಛಿಕ)',
    onboarding_goals: 'ಕಲಿಕೆಯ ಗುರಿಗಳು (ಐಚ್ಛಿಕ)',
    onboarding_skip: 'ಐಚ್ಛಿಕ ಬಿಟ್ಟುಬಿಡಿ',
    onboarding_save: 'ಉಳಿಸಿ ಮತ್ತು ಮುಂದುವರಿಯಿರಿ',
  },
};

export function getLang() {
  return localStorage.getItem(LANG_KEY) === 'kn' ? 'kn' : 'en';
}

export function applyI18n(lang = getLang(), root = document) {
  const norm = lang === 'kn' ? 'kn' : 'en';
  localStorage.setItem(LANG_KEY, norm);
  const dict = I18N[norm] || I18N.en;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (dict[k]) el.textContent = dict[k];
  });
  document.querySelectorAll('[data-lang-toggle]').forEach((b) => {
    const active = b.getAttribute('data-lang-toggle') === norm;
    b.className = active ? 'btn btn-sm btn-primary' : 'btn btn-sm';
  });
}

export function initTheme() {
  if (localStorage.getItem(THEME_KEY) === 'dark') document.documentElement.classList.add('dark');
  else document.documentElement.classList.remove('dark');
}

export function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark');
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  document.querySelectorAll('[data-theme-label]').forEach((el) => { el.textContent = dark ? 'Light' : 'Dark'; });
}

// --- Zero-CDN Inline SVG Growth Chart ---
export function renderGrowthSvg(points, height = 150) {
  if (!points || !points.length) {
    return '<div class="xs muted">Complete assessments to see your growth over time.</div>';
  }
  const w = 520;
  const pad = 26;
  const plotW = w - pad * 2;
  const plotH = height - pad * 2;
  const pts = points.map((p, i) => {
    const x = points.length === 1 ? pad + plotW / 2 : pad + (i / (points.length - 1)) * plotW;
    const y = pad + plotH - (Math.max(0, Math.min(100, Number(p.score))) / 100) * plotH;
    return { x, y, label: String(p.label || ''), score: p.score };
  });
  const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${pts[0].x.toFixed(1)},${height - pad} ${poly} ${pts[pts.length - 1].x.toFixed(1)},${height - pad}`;
  return `
    <svg viewBox="0 0 ${w} ${height}" style="width:100%;height:${height}px;display:block">
      <line x1="${pad}" y1="${pad}" x2="${w - pad}" y2="${pad}" stroke="var(--border)" stroke-dasharray="3 3"/>
      <line x1="${pad}" y1="${pad + plotH / 2}" x2="${w - pad}" y2="${pad + plotH / 2}" stroke="var(--border)" stroke-dasharray="3 3"/>
      <line x1="${pad}" y1="${height - pad}" x2="${w - pad}" y2="${height - pad}" stroke="var(--border)"/>
      <polygon points="${area}" fill="rgba(79,70,229,0.12)"/>
      <polyline points="${poly}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p) => `
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="var(--primary)"/>
        <text x="${p.x.toFixed(1)}" y="${(p.y - 8).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="currentColor">${p.score}</text>
        <text x="${p.x.toFixed(1)}" y="${height - 8}" text-anchor="middle" font-size="9" fill="var(--text-muted)">${escapeHtml(p.label)}</text>
      `).join('')}
    </svg>`;
}

const NAVS = {
  learner: [
    ['dashboard.html', 'Overview', 'nav_overview'],
    ['assessments.html', 'Assess', 'nav_assess'],
    ['roadmap.html', 'Gap & Roadmap', 'nav_gap'],
    ['portfolio.html', 'Portable Proof', 'nav_proof'],
    ['settings.html', 'Settings', 'nav_settings'],
  ],
  recruiter: [
    ['recruiter.html', 'Discover & Review', null],
    ['verify.html', 'Verify Credential', null],
    ['settings.html', 'Settings', null],
  ],
  admin: [
    ['recruiter.html', 'Discover & Review', null],
    ['verify.html', 'Verify Credential', null],
    ['settings.html', 'Settings', null],
  ],
};

export async function renderShell({ active = '', title = '', onLangChange = null } = {}) {
  initTheme();
  flushOfflineQueue();
  const user = getUser();
  const header = document.getElementById('sp-header');
  const sidebar = document.getElementById('sp-sidebar');
  const dark = document.documentElement.classList.contains('dark');
  const curLang = user?.preferred_language || getLang();

  if (header) {
    header.innerHTML = `
      <header class="topbar no-print">
        <div class="row">
          ${user ? `<button id="pc-menu-btn" class="btn btn-sm menu-toggle" aria-label="Menu">☰</button>` : ''}
          <a href="index.html" class="brand"><span class="brand-badge">PC</span><span>ProofCraft</span></a>
          ${title ? `<span class="muted xs">/ ${escapeHtml(title)}</span>` : ''}
        </div>
        <div class="row">
          <span id="pc-net-pill" class="pill pill-strong">● Online</span>
          <div class="row" style="gap:4px">
            <button type="button" data-lang-toggle="en" class="btn btn-sm">EN</button>
            <button type="button" data-lang-toggle="kn" class="btn btn-sm">ಕನ್ನಡ</button>
          </div>
          <button id="pc-theme-btn" class="btn btn-sm"><span data-theme-label>${dark ? 'Light' : 'Dark'}</span></button>
          ${user
            ? `<button id="pc-logout" class="btn btn-sm">Logout</button>`
            : `<a href="login.html" class="btn btn-sm btn-primary">Login</a>`}
        </div>
      </header>`;
  }

  if (sidebar && user) {
    const items = NAVS[user.role] || NAVS.learner;
    sidebar.innerHTML = `
      <aside id="pc-drawer" class="sidebar no-print">
        <nav>
          ${items.map(([href, label, i18nKey]) => `
            <a href="${href}" class="nav-link ${active === href ? 'active' : ''}" ${i18nKey ? `data-i18n="${i18nKey}"` : ''}>${escapeHtml(label)}</a>
          `).join('')}
        </nav>
        <div class="banner xs">
          <strong>Fairness Guard</strong><br/>
          Zero college, marks, gender, or accent bias.
        </div>
      </aside>`;
  }

  updateNetworkPill();
  applyI18n(curLang);

  document.getElementById('pc-theme-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('pc-logout')?.addEventListener('click', logout);
  document.getElementById('pc-menu-btn')?.addEventListener('click', () => {
    document.getElementById('pc-drawer')?.classList.toggle('open');
  });

  document.querySelectorAll('[data-lang-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextLang = btn.getAttribute('data-lang-toggle');
      applyI18n(nextLang);
      const u = getUser();
      if (u) {
        u.preferred_language = nextLang;
        setUser(u);
        await api('/api/learner/profile', { method: 'PATCH', body: { preferred_language: nextLang } }).catch(() => {});
      }
      if (typeof onLangChange === 'function') onLangChange(nextLang);
    });
  });
}
