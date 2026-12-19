/**
 * SkillProof AI — Authentication, Session & Role-Based Access Control (RBAC)
 * Backed by Django HTTP-only JWT cookies + CSRF protection (no tokens in localStorage).
 */

import { ENDPOINTS, STORAGE_KEYS } from './config.js';
import { apiRequest, clearCsrfToken, getBackendStatus, setCsrfToken } from './api.js';
import { DEMO_USERS, loadDemoState, saveDemoState } from './demo-data.js';
import { setPreferredLanguage } from './i18n.js';

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(user) {
  if (user) {
    // Never persist token fields in localStorage
    const { access, refresh, ...safeUser } = user;
    const normalized = {
      ...safeUser,
      full_name: safeUser.full_name || safeUser.display_name || safeUser.email?.split('@')[0] || 'User',
      display_name: safeUser.display_name || safeUser.full_name || safeUser.email?.split('@')[0] || 'User',
    };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(normalized));
    if (normalized.preferred_language) {
      setPreferredLanguage(normalized.preferred_language);
    }
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER);
  }
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.USER);
  clearCsrfToken();
}

export function getDashboardUrlForRole(role, onboardingCompleted = true) {
  if (role === 'recruiter') return 'recruiter-dashboard.html';
  if (role === 'admin') return 'admin-dashboard.html';
  return onboardingCompleted === false ? 'onboarding.html' : 'dashboard.html';
}

export function requireAuth(allowedRoles = null) {
  const user = getCurrentUser();
  if (!user) {
    const next = encodeURIComponent(window.location.pathname.split('/').pop() || 'dashboard.html');
    window.location.replace(`login.html?next=${next}`);
    return null;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    window.location.replace(getDashboardUrlForRole(user.role, user.onboarding_completed));
    return null;
  }
  return user;
}

export async function syncSessionUser() {
  if (getBackendStatus() === false) return getCurrentUser();
  try {
    const me = await apiRequest(ENDPOINTS.me, { method: 'GET' });
    if (me?.id) {
      const merged = { ...(getCurrentUser() || {}), ...me };
      setCurrentUser(merged);
      return merged;
    }
  } catch (err) {
    if (err.status === 401) {
      clearSession();
      return null;
    }
  }
  return getCurrentUser();
}

export async function registerUser(payload) {
  const apiBody = {
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    role: payload.role === 'recruiter' ? 'recruiter' : 'learner',
    display_name: (payload.full_name || payload.display_name || '').trim(),
    preferred_language: payload.preferred_language || 'en',
  };
  if (apiBody.role === 'recruiter' && payload.company_name) {
    apiBody.company_name = payload.company_name;
  }

  const res = await apiRequest(
    ENDPOINTS.register,
    { method: 'POST', body: apiBody, skipAuthRefresh: true },
    (state) => {
      const email = apiBody.email;
      const exists =
        Object.values(DEMO_USERS).some((u) => u.email.toLowerCase() === email) ||
        state.adminUsers.some((u) => u.email.toLowerCase() === email);
      if (exists) {
        const err = new Error('An account with this email already exists.');
        err.status = 400;
        throw err;
      }
      const newUser = {
        id: `usr-${Date.now()}`,
        full_name: apiBody.display_name,
        display_name: apiBody.display_name,
        email,
        role: apiBody.role,
        onboarding_completed: apiBody.role === 'recruiter',
        preferred_language: apiBody.preferred_language,
        interested_role: 'Python Backend Developer',
        self_declared_skills: [],
        known_languages: [],
        is_demo: true,
        profile_visibility: 'public',
      };
      state.adminUsers.push({
        id: newUser.id,
        name: newUser.full_name,
        email: newUser.email,
        role: newUser.role,
        status: 'active',
        assessments: 0,
      });
      saveDemoState(state);
      return { user: newUser, _demo: true };
    }
  );

  if (res.csrfToken) setCsrfToken(res.csrfToken);
  const userObj = {
    ...res.user,
    onboarding_completed: res.user.role === 'learner' ? false : true,
  };
  setCurrentUser(userObj);
  return { ...res, user: userObj };
}

export async function loginUser({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const res = await apiRequest(
    ENDPOINTS.login,
    { method: 'POST', body: { email: cleanEmail, password }, skipAuthRefresh: true },
    () => {
      const matched = Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === cleanEmail);
      if (matched) {
        return { user: structuredClone(matched), _demo: true };
      }
      const state = loadDemoState();
      const registered = state.adminUsers.find((u) => u.email.toLowerCase() === cleanEmail);
      if (registered) {
        return {
          user: {
            id: registered.id,
            full_name: registered.name,
            display_name: registered.name,
            email: registered.email,
            role: registered.role,
            onboarding_completed: true,
            preferred_language: 'en',
            is_demo: true,
          },
          _demo: true,
        };
      }
      const err = new Error('Invalid email or password.');
      err.status = 401;
      throw err;
    }
  );

  if (res.csrfToken) setCsrfToken(res.csrfToken);
  const userObj = { ...res.user, onboarding_completed: res.user.onboarding_completed ?? true };
  setCurrentUser(userObj);
  return { ...res, user: userObj };
}

export function loginAsDemoRole(role) {
  const user = structuredClone(DEMO_USERS[role] || DEMO_USERS.learner);
  setCurrentUser(user);
  return user;
}

export async function logoutUser() {
  try {
    await apiRequest(ENDPOINTS.logout, { method: 'POST', body: {}, skipAuthRefresh: true }, () => ({ ok: true }));
  } catch {
    // Always clear local user metadata on logout
  }
  clearSession();
  window.location.href = 'login.html';
}
