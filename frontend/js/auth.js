/**
 * SkillProof AI — Authentication, Session & Role-Based Access Control (RBAC)
 */

import { ENDPOINTS, STORAGE_KEYS } from './config.js';
import { apiRequest } from './api.js';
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

export function setCurrentUser(user, tokens = null) {
  if (user) {
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    if (user.preferred_language) {
      setPreferredLanguage(user.preferred_language);
    }
  } else {
    localStorage.removeItem(STORAGE_KEYS.USER);
  }
  if (tokens?.access) localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access);
  if (tokens?.refresh) localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh);
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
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

export async function registerUser(payload) {
  const res = await apiRequest(
    ENDPOINTS.register,
    { method: 'POST', body: payload },
    (state) => {
      const email = payload.email.trim().toLowerCase();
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
        full_name: payload.full_name.trim(),
        display_name: payload.full_name.trim(),
        email,
        role: payload.role === 'recruiter' ? 'recruiter' : 'learner',
        onboarding_completed: payload.role === 'recruiter',
        preferred_language: 'en',
        interested_role: 'Python Backend Developer',
        self_declared_skills: [],
        known_languages: [],
        privacy: {
          is_public: true,
          share_with_recruiters: true,
          show_projects: true,
          show_assessments: true,
          show_credentials: true,
        },
        notifications: { assessment_results: true, roadmap_reminders: true, recruiter_views: true },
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
      return { user: newUser, access: `demo-token-${newUser.role}` };
    }
  );
  setCurrentUser(res.user, res);
  return res;
}

export async function loginUser({ email, password, remember_me = true }) {
  const res = await apiRequest(
    ENDPOINTS.login,
    { method: 'POST', body: { email, password, remember_me } },
    () => {
      const cleanEmail = email.trim().toLowerCase();
      const matched = Object.values(DEMO_USERS).find((u) => u.email.toLowerCase() === cleanEmail);
      if (matched) {
        return { user: structuredClone(matched), access: `demo-token-${matched.role}` };
      }
      // Allow any email in Demo Mode if it isn't empty and password >= 6 chars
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
          },
          access: `demo-token-${registered.role}`,
        };
      }
      const err = new Error('Invalid email or password (in Demo Mode, use a Demo Preset or register a new account).');
      err.status = 401;
      throw err;
    }
  );
  setCurrentUser(res.user, res);
  return res;
}

export function loginAsDemoRole(role) {
  const user = structuredClone(DEMO_USERS[role] || DEMO_USERS.learner);
  setCurrentUser(user, { access: `demo-token-${user.role}` });
  return user;
}

export async function logoutUser() {
  const refresh = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  try {
    await apiRequest(ENDPOINTS.logout, { method: 'POST', body: { refresh } }, () => ({ ok: true }));
  } catch {
    // Always clear local session on logout
  }
  clearSession();
  window.location.href = 'login.html';
}
