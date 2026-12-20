const SESSION_KEY = 'pc_react_user_v1';
const USERS_KEY = 'pc_react_users_v1';

export const DEMO_ACCOUNTS = [
  {
    id: 'usr-aarav',
    email: 'aarav@proofcraft.demo',
    fullName: 'Aarav Kulkarni',
    displayName: 'Aarav Kulkarni',
    role: 'learner',
    preferredLanguage: 'en',
    targetRoleId: 'role-py',
    educationLevel: 'Polytechnic / Diploma',
    selfDeclaredSkills: ['Git', 'HTML/CSS', 'Docker Basics'],
    learningGoals: 'Build verified Python & REST API proof without relying on college tags.',
    githubUrl: 'https://github.com/fastapi/fastapi',
    visibility: 'public',
    onboardingCompleted: true,
    isDemo: true,
  },
  {
    id: 'usr-divya',
    email: 'divya@proofcraft.demo',
    fullName: 'Divya Shetty',
    displayName: 'Divya Shetty',
    role: 'learner',
    preferredLanguage: 'kn',
    targetRoleId: 'role-py',
    educationLevel: 'B.E. Computer Science',
    selfDeclaredSkills: ['Linux', 'Nginx'],
    learningGoals: 'Scale REST services and sliding-window rate limiters.',
    githubUrl: 'https://github.com/miguelgrinberg/microblog',
    visibility: 'public',
    onboardingCompleted: true,
    isDemo: true,
  },
  {
    id: 'usr-recruiter',
    email: 'recruiter1@proofcraft.demo',
    fullName: 'Meera Nair',
    displayName: 'Meera Nair',
    role: 'recruiter',
    preferredLanguage: 'en',
    companyName: 'Deccan Cloud Labs (Demo)',
    onboardingCompleted: true,
    isDemo: true,
  },
];

function loadLocalUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) {
      localStorage.setItem(USERS_KEY, JSON.stringify(DEMO_ACCOUNTS));
      return structuredClone(DEMO_ACCOUNTS);
    }
    return JSON.parse(raw);
  } catch {
    return structuredClone(DEMO_ACCOUNTS);
  }
}

function saveLocalUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

export function persistUserSession(user) {
  if (!user) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export async function registerAccount({ fullName, email, password, role }) {
  const cleanEmail = email.trim().toLowerCase();
  const users = loadLocalUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('An account with this email already exists.');
  }
  const profile = {
    id: `usr-${Date.now()}`,
    email: cleanEmail,
    password,
    fullName: fullName.trim(),
    displayName: fullName.trim(),
    role: role === 'recruiter' ? 'recruiter' : 'learner',
    preferredLanguage: 'en',
    targetRoleId: 'role-py',
    selfDeclaredSkills: [],
    learningGoals: '',
    visibility: 'public',
    onboardingCompleted: role === 'recruiter',
    isDemo: true,
  };
  users.push(profile);
  saveLocalUsers(users);
  const { password: _pw, ...safe } = profile;
  persistUserSession(safe);
  return safe;
}

export async function loginAccount({ email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const users = loadLocalUsers();
  const found = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!found) throw new Error('Invalid email or password.');
  if (found.password && found.password !== password) throw new Error('Invalid email or password.');
  if (!found.password && password !== 'DemoPassword123!') throw new Error('Invalid email or password.');
  const { password: _pw, ...safe } = found;
  persistUserSession(safe);
  return safe;
}

export async function loginDemoPreset(email) {
  const users = loadLocalUsers();
  const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || DEMO_ACCOUNTS[0];
  const { password: _pw, ...safe } = found;
  persistUserSession(safe);
  return safe;
}

export async function updateAccountProfile(patch) {
  const cur = getStoredUser();
  if (!cur) return null;
  const next = { ...cur, ...patch };
  const users = loadLocalUsers().map((u) => (u.id === cur.id ? { ...u, ...patch } : u));
  saveLocalUsers(users);
  persistUserSession(next);
  return next;
}

export async function logoutAccount() {
  persistUserSession(null);
}
