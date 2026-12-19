/**
 * SkillProof AI — Unified Fetch API Client, Cookie+CSRF Session Handler & Demo Fallback
 * Never stores JWT tokens in localStorage; uses HTTP-only cookies + X-CSRFToken.
 */

import { DEFAULT_THRESHOLDS, ENDPOINTS, STORAGE_KEYS, getApiBaseUrl } from './config.js';
import { DEMO_USERS, loadDemoState, saveDemoState } from './demo-data.js';

let backendReachable = null;
let csrfToken = '';
let refreshPromise = null;

export function setCsrfToken(token) {
  if (token) csrfToken = token;
}

export function clearCsrfToken() {
  csrfToken = '';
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
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function getSkillLevel(score, thresholds = null) {
  const t = thresholds || loadDemoState().thresholds || DEFAULT_THRESHOLDS;
  const s = Number(score) || 0;
  if (s >= (t.strong?.min ?? 75)) return 'Strong';
  if (s >= (t.working?.min ?? 40)) return 'Working';
  return 'Beginner';
}

export function difficultyLabel(diff) {
  const d = String(diff || '').toLowerCase();
  if (d === 'easy' || d === 'beginner') return 'Beginner';
  if (d === 'medium' || d === 'working') return 'Working';
  if (d === 'hard' || d === 'strong') return 'Strong';
  return diff || 'Working';
}

export function levelBadgeClass(level) {
  const l = String(level || '').toLowerCase();
  if (l === 'strong' || l === 'hard') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
  }
  if (l === 'working' || l === 'medium') {
    return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800';
  }
  return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
}

export function unwrapResults(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.results)) return payload.results;
  return [];
}

export function showToast(message, type = 'info') {
  let container = document.getElementById('sp-toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'sp-toast-container';
    container.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 pointer-events-none';
    document.body.appendChild(container);
  }
  const palette = {
    success: 'bg-emerald-600 text-white border-emerald-500',
    error: 'bg-rose-600 text-white border-rose-500',
    warning: 'bg-amber-600 text-white border-amber-500',
    info: 'bg-slate-900 text-white border-slate-700',
  };
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition-all duration-200 ${palette[type] || palette.info}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^|; )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export function isDemoModeForced() {
  return localStorage.getItem(STORAGE_KEYS.DEMO_MODE_FORCED) === 'true';
}

export function setDemoModeForced(forced) {
  localStorage.setItem(STORAGE_KEYS.DEMO_MODE_FORCED, forced ? 'true' : 'false');
}

export function getBackendStatus() {
  return backendReachable;
}

export async function ensureCsrf() {
  if (csrfToken) return csrfToken;
  const fromCookie = getCookie('csrftoken');
  if (fromCookie) {
    csrfToken = fromCookie;
    return csrfToken;
  }
  const res = await fetch(`${getApiBaseUrl()}${ENDPOINTS.csrf}`, {
    method: 'GET',
    credentials: 'include',
  });
  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    if (data.csrfToken) csrfToken = data.csrfToken;
  }
  return csrfToken || getCookie('csrftoken') || '';
}

async function tryRefreshSession() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const token = await ensureCsrf();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['X-CSRFToken'] = token;
      const res = await fetch(`${getApiBaseUrl()}${ENDPOINTS.refresh}`, {
        method: 'POST',
        headers,
        credentials: 'include',
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => ({}));
      if (data.user) {
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(data.user));
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

function formatApiError(data, status) {
  if (!data || typeof data !== 'object') return `Request failed (${status})`;
  if (data.fields && typeof data.fields === 'object') {
    const parts = Object.entries(data.fields)
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .slice(0, 3);
    if (parts.length && (!data.detail || data.detail === 'Please review the highlighted fields.')) {
      return parts.join(' • ');
    }
  }
  return data.detail || data.message || data.error || `Request failed (${status})`;
}

export async function checkBackendHealth() {
  if (isDemoModeForced()) {
    backendReachable = false;
    return { reachable: false, mode: 'demo_forced' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${getApiBaseUrl()}${ENDPOINTS.health}`, {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      backendReachable = true;
      const data = await res.json().catch(() => ({}));
      return { reachable: true, ...data };
    }
    backendReachable = false;
    return { reachable: false };
  } catch {
    backendReachable = false;
    return { reachable: false };
  }
}

/**
 * Core Fetch wrapper using HTTP-only JWT cookies + CSRF protection.
 * Automatically retries once after POST /api/auth/refresh/ on 401.
 * Only delegates to demoHandler on genuine connection/network failures.
 */
export async function apiRequest(endpoint, options = {}, demoHandler = null) {
  const {
    method = 'GET',
    body = null,
    headers = {},
    isFormData = false,
    allowStatuses = [],
    timeoutMs = 20000,
    _retried = false,
    skipAuthRefresh = false,
  } = options;

  const upperMethod = method.toUpperCase();
  const isUnsafe = !['GET', 'HEAD', 'OPTIONS'].includes(upperMethod);

  if (!isDemoModeForced()) {
    try {
      const reqHeaders = { ...headers };
      if (!isFormData && body !== null && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      if (isUnsafe) {
        const token = await ensureCsrf();
        if (token) reqHeaders['X-CSRFToken'] = token;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method: upperMethod,
        headers: reqHeaders,
        credentials: 'include',
        body: body === null ? undefined : isFormData ? body : JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);

      // Rotate expired access cookie once transparently
      if (
        res.status === 401 &&
        !_retried &&
        !skipAuthRefresh &&
        ![ENDPOINTS.login, ENDPOINTS.register, ENDPOINTS.refresh, ENDPOINTS.logout].includes(endpoint)
      ) {
        const refreshed = await tryRefreshSession();
        if (refreshed) {
          return apiRequest(endpoint, { ...options, _retried: true }, demoHandler);
        }
      }

      backendReachable = true;
      if (res.status === 204) {
        return null;
      }

      const data = await res.json().catch(() => ({}));
      if (data && typeof data === 'object' && !Array.isArray(data) && data.csrfToken) {
        setCsrfToken(data.csrfToken);
      }

      if (!res.ok && !allowStatuses.includes(res.status)) {
        const err = new Error(formatApiError(data, res.status));
        err.status = res.status;
        err.data = data;
        throw err;
      }

      return data;
    } catch (err) {
      // Never swallow HTTP responses (4xx / 5xx) from a live backend into Demo Mode
      if (err && typeof err.status === 'number') {
        throw err;
      }
      backendReachable = false;
    }
  }

  if (typeof demoHandler === 'function') {
    return demoHandler(loadDemoState(), saveDemoState);
  }
  throw new Error('Backend API is unreachable. Start the Django server at ' + getApiBaseUrl());
}

// --- Web Crypto HMAC-SHA256 Demo Signature Helpers (offline fallback only) ---
const DEMO_SIGNING_SECRET = 'skillproof-demo-hmac-key-2026';

export function canonicalCredentialPayload(cred) {
  return [
    cred.id,
    cred.learner_identifier,
    cred.skill_name,
    cred.skill_level,
    cred.assessment_reference,
    cred.issue_date,
    cred.expires_at || '',
  ].join('|');
}

export async function computeDemoHmac(payloadText) {
  if (!window.crypto?.subtle) {
    let h = 2166136261;
    for (let i = 0; i < payloadText.length; i++) {
      h ^= payloadText.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return `demo-fnv-${(h >>> 0).toString(16)}`;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(DEMO_SIGNING_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payloadText));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function ensureDemoCredentialSignatures() {
  const state = loadDemoState();
  let changed = false;
  for (const cred of state.credentials) {
    if (!cred.signature || cred.signature === 'pending-init') {
      cred.signature = await computeDemoHmac(canonicalCredentialPayload(cred));
      changed = true;
    }
  }
  if (changed) saveDemoState(state);
  return state.credentials;
}

export async function verifyDemoCredential(cred, providedSignature = null) {
  const expectedSig = await computeDemoHmac(canonicalCredentialPayload(cred));
  const sigToCheck = providedSignature ?? cred.signature;
  const signatureValid = sigToCheck === expectedSig;
  if (!signatureValid) return { status: 'invalid', reason: 'Cryptographic signature mismatch — payload or signature was tampered with.' };
  if (cred.status === 'revoked') return { status: 'revoked', reason: 'This credential was revoked by a platform administrator.' };
  if (cred.expires_at && new Date(cred.expires_at) < new Date()) {
    return { status: 'expired', reason: `Expired on ${cred.expires_at}.` };
  }
  return { status: 'valid', reason: 'Cryptographic signature verified and credential is active.' };
}

export function getStoredDemoUser(role = 'learner') {
  return DEMO_USERS[role] || DEMO_USERS.learner;
}
