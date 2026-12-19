/**
 * SkillProof AI — Global Frontend Configuration
 * Aligned with the Django REST headless backend API contract (API_CONTRACT.md).
 */

export const STORAGE_KEYS = {
  API_BASE: 'skillproof_api_base',
  USER: 'skillproof_current_user',
  DEMO_STATE: 'skillproof_demo_state_v1',
  THEME: 'skillproof_theme',
  LANG: 'skillproof_lang',
  DEMO_MODE_FORCED: 'skillproof_demo_forced',
  ASSESSMENT_DRAFTS: 'skillproof_assessment_drafts',
};

export function getApiBaseUrl() {
  const stored = localStorage.getItem(STORAGE_KEYS.API_BASE);
  if (stored && stored.trim()) {
    return stored.trim().replace(/\/+$/, '');
  }
  // Match localhost vs 127.0.0.1 so SameSite=Lax HTTP-only cookies are sent reliably
  const host = typeof window !== 'undefined' && window.location?.hostname === 'localhost'
    ? 'localhost'
    : '127.0.0.1';
  return `http://${host}:8000/api`;
}

export function setApiBaseUrl(url) {
  if (!url) {
    localStorage.removeItem(STORAGE_KEYS.API_BASE);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.API_BASE, url.trim().replace(/\/+$/, ''));
}

export function getBackendOrigin() {
  return getApiBaseUrl().replace(/\/api$/, '');
}

export const ENDPOINTS = {
  // System & public
  health: '/health/',
  skillCatalog: '/skill-catalog/',
  jobs: '/jobs/',
  jobDetail: (id) => `/jobs/${id}/`,
  resources: '/resources/',
  verifyCredential: (id) => `/verify/${encodeURIComponent(id)}/`,
  credentialPublicKey: '/credentials/public-key/',
  publicPortfolio: (userId) => `/portfolio/${encodeURIComponent(userId)}/`,

  // Auth (HTTP-only JWT cookies + CSRF)
  csrf: '/auth/csrf/',
  register: '/auth/register/',
  login: '/auth/login/',
  refresh: '/auth/refresh/',
  logout: '/auth/logout/',
  me: '/auth/me/',
  changePassword: '/auth/change-password/',

  // Learner & portfolio
  profile: '/profile/',
  learnerDashboard: '/dashboard/',
  learnerSkills: '/skills/',
  skillGap: (jobRoleId) =>
    jobRoleId ? `/skill-gap/?job_role_id=${encodeURIComponent(jobRoleId)}` : '/skill-gap/',
  projects: '/projects/',
  projectDetail: (id) => `/projects/${id}/`,

  // Assessments, submissions & appeals
  assessments: '/assessments/',
  assessmentStart: '/assessments/start/',
  assessmentDetail: (id) => `/assessments/${id}/`,
  assessmentRun: (id) => `/assessments/${id}/run/`,
  submissionDraft: '/submissions/draft/',
  submissionDrafts: '/submissions/drafts/',
  submissions: '/submissions/',
  submissionResult: (id) => `/submissions/${id}/result/`,
  assessmentHistory: '/assessment-history/',
  appeals: '/appeals/',

  // Roadmaps
  roadmap: '/roadmap/',
  roadmapHistory: '/roadmap/?history=true',
  roadmapGenerate: '/roadmap/generate/',
  roadmapTask: (id) => `/roadmap/tasks/${id}/`,

  // Credentials
  credentials: '/credentials/',
  credentialIssue: '/credentials/issue/',
  credentialDetail: (id) => `/credentials/${encodeURIComponent(id)}/`,
  credentialRevoke: (id) => `/credentials/${encodeURIComponent(id)}/revoke/`,

  // Recruiter
  recruiterProfile: '/recruiter/profile/',
  recruiterCandidates: '/recruiter/candidates/',
  recruiterCandidateDetail: (id) => `/recruiter/candidates/${encodeURIComponent(id)}/`,
  recruiterSavedCandidates: '/recruiter/saved-candidates/',
  recruiterSaveCandidate: (id) => `/recruiter/saved-candidates/${encodeURIComponent(id)}/`,

  // Admin
  adminOverview: '/admin/overview/',
  adminUsers: '/admin/users/',
  adminUserDetail: (id) => `/admin/users/${encodeURIComponent(id)}/`,
  adminSkills: '/admin/skills/',
  adminSkillDetail: (id) => `/admin/skills/${id}/`,
  adminJobRoles: '/admin/job-roles/',
  adminJobRoleDetail: (id) => `/admin/job-roles/${id}/`,
  adminAssessments: '/admin/assessments/',
  adminAssessmentDetail: (id) => `/admin/assessments/${id}/`,
  adminQuestions: '/admin/questions/',
  adminFlagged: '/admin/flagged-submissions/',
  adminFlaggedReview: (id) => `/admin/flagged-submissions/${id}/review/`,
  adminAppeals: '/admin/appeals/',
  adminAppealResolve: (id) => `/admin/appeals/${id}/resolve/`,
  adminAuditLogs: '/admin/audit-logs/',
};

export const DEFAULT_THRESHOLDS = {
  beginner: { min: 0, max: 39, label: 'Beginner', color: 'amber' },
  working: { min: 40, max: 74, label: 'Working', color: 'indigo' },
  strong: { min: 75, max: 100, label: 'Strong', color: 'emerald' },
};
