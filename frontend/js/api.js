/**
 * SkillProof AI — Unified Fetch API Client, Demo Fallback Engine & Crypto Helpers
 * Supports both JWT/Token auth and Django Session + CSRF cookies.
 */

import { DEFAULT_THRESHOLDS, ENDPOINTS, STORAGE_KEYS, getApiBaseUrl } from './config.js';
import { DEMO_USERS, loadDemoState, saveDemoState } from './demo-data.js';

let backendReachable = null;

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

export function levelBadgeClass(level) {
  switch (String(level || '').toLowerCase()) {
    case 'strong':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
    case 'working':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800';
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
  }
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

export async function checkBackendHealth() {
  if (isDemoModeForced()) {
    backendReachable = false;
    return { reachable: false, mode: 'demo_forced' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${getApiBaseUrl()}${ENDPOINTS.health}`, {
      method: 'GET',
      credentials: 'include',
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      backendReachable = true;
      return { reachable: true, ...(await res.json().catch(() => ({}))) };
    }
    backendReachable = false;
    return { reachable: false };
  } catch {
    backendReachable = false;
    return { reachable: false };
  }
}

/**
 * Core Fetch wrapper supporting JWT/Token + Django Session+CSRF,
 * automatically delegating to demoHandler when backend is unreachable.
 */
export async function apiRequest(endpoint, options = {}, demoHandler = null) {
  const { method = 'GET', body = null, headers = {}, isFormData = false } = options;

  if (!isDemoModeForced()) {
    try {
      const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
      const csrf = getCookie('csrftoken');
      const reqHeaders = { ...headers };
      if (!isFormData && body !== null && !reqHeaders['Content-Type']) {
        reqHeaders['Content-Type'] = 'application/json';
      }
      if (token) {
        reqHeaders['Authorization'] = `Bearer ${token}`;
      }
      if (csrf && !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())) {
        reqHeaders['X-CSRFToken'] = csrf;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${getApiBaseUrl()}${endpoint}`, {
        method,
        headers: reqHeaders,
        credentials: 'include',
        body: body === null ? undefined : isFormData ? body : JSON.stringify(body),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.detail || data.error || `Request failed (${res.status})`;
        const err = new Error(msg);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      backendReachable = true;
      return { ...data, _source: 'backend' };
    } catch (err) {
      // Only fall back to Demo Mode on network / connection failure (not 4xx validation errors from a live backend)
      if (err.status && err.status >= 400 && err.status < 500) {
        throw err;
      }
      backendReachable = false;
    }
  }

  if (typeof demoHandler === 'function') {
    const demoResult = await demoHandler(loadDemoState(), saveDemoState);
    return { ...demoResult, _source: 'demo' };
  }
  throw new Error('Backend unreachable and no demo handler provided.');
}

// --- Web Crypto HMAC-SHA256 Demo Signature Helpers (Page 12) ---
// Note: In production, HMAC/Ed25519 signing MUST occur strictly on the Django server with a secret key.
// Here it powers transparent client-side Demo Mode tamper-detection verification.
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
    // Fallback deterministic hash if insecure context disables crypto.subtle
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
