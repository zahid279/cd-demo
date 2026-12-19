/**
 * SkillProof AI — Global Frontend Configuration
 * Centralizes API URLs, endpoint paths, and configurable skill-level thresholds.
 */

export const STORAGE_KEYS = {
  API_BASE: 'skillproof_api_base',
  ACCESS_TOKEN: 'skillproof_access_token',
  REFRESH_TOKEN: 'skillproof_refresh_token',
  USER: 'skillproof_current_user',
  DEMO_STATE: 'skillproof_demo_state_v1',
  THEME: 'skillproof_theme',
  LANG: 'skillproof_lang',
  DEMO_MODE_FORCED: 'skillproof_demo_forced',
};

export function getApiBaseUrl() {
  const stored = localStorage.getItem(STORAGE_KEYS.API_BASE);
  return (stored || 'http://127.0.0.1:8000/api').replace(/\/+$/, '');
}

export function setApiBaseUrl(url) {
  if (!url) {
    localStorage.removeItem(STORAGE_KEYS.API_BASE);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.API_BASE, url.trim().replace(/\/+$/, ''));
}

export const ENDPOINTS = {
  health: '/health/',
  csrf: '/auth/csrf/',
  register: '/auth/register/',
  login: '/auth/login/',
  logout: '/auth/logout/',
  passwordReset: '/auth/password-reset/',
  changePassword: '/auth/change-password/',
  onboarding: '/learner/onboarding/',
  learnerDashboard: '/learner/dashboard/',
  learnerSkills: '/learner/skills/',
  roadmap: '/learner/roadmap/',
  roadmapTask: (id) => `/learner/roadmap/tasks/${id}/`,
  assessments: '/assessments/',
  assessmentDetail: (id) => `/assessments/${id}/`,
  assessmentRun: (id) => `/assessments/${id}/run/`,
  assessmentSubmit: (id) => `/assessments/${id}/submit/`,
  attemptDetail: (id) => `/attempts/${id}/`,
  portfolio: '/learner/portfolio/',
  publicPortfolio: (id) => `/portfolios/public/${id}/`,
  credentials: '/credentials/',
  verifyCredential: (id) => `/credentials/verify/${id}/`,
  jobs: '/jobs/',
  recruiterProfile: '/recruiter/profile/',
  recruiterCandidates: '/recruiter/candidates/',
  recruiterSaveCandidate: (id) => `/recruiter/saved-candidates/${id}/`,
  adminAnalytics: '/admin/analytics/',
  adminUsers: '/admin/users/',
  adminSkills: '/admin/skills/',
  adminRoles: '/admin/roles/',
  adminAssessments: '/admin/assessments/',
  adminSubmissions: '/admin/submissions/',
  adminCredentials: '/admin/credentials/',
  settings: '/settings/',
};

export const DEFAULT_THRESHOLDS = {
  beginner: { min: 0, max: 39, label: 'Beginner', color: 'amber' },
  working: { min: 40, max: 74, label: 'Working', color: 'indigo' },
  strong: { min: 75, max: 100, label: 'Strong', color: 'emerald' },
};
