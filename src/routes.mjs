/**
 * ProofCraft — Clean REST API Router
 * Backed by native Node 24 SQLite + Ed25519 + isolated Python code runner.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  UPLOADS_DIR,
  computeLevel,
  db,
  getThresholds,
  logAudit,
} from './db.mjs';
import {
  checkAntiCheatingSignals,
  evaluateAssessmentSubmission,
  maybeIssueCredential,
  runPythonCodeIsolated,
  selectAdaptiveRecommendation,
} from './evaluator.mjs';
import {
  KEY_ID,
  PUBLIC_KEY_PEM,
  canonicalize,
  clearSessionCookies,
  hashPassword,
  issueSessionCookies,
  parseCookies,
  verifyCredentialSignature,
  verifyJwt,
  verifyPassword,
} from './security.mjs';

export function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(status === 204 ? '' : JSON.stringify(data));
}

function errJson(res, status, detail) {
  return sendJson(res, status, { error: detail, detail });
}

async function readRaw(req, limit = 10 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) throw new Error('Upload too large (max 10 MB).');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readBody(req) {
  const ct = req.headers['content-type'] || '';
  const raw = await readRaw(req);
  if (!raw.length) return { fields: {}, files: [] };
  if (ct.includes('multipart/form-data')) {
    const m = ct.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    if (!m) return { fields: {}, files: [] };
    const boundary = m[1] || m[2];
    const parts = raw.toString('latin1').split(`--${boundary}`);
    const fields = {};
    const files = [];
    for (const part of parts) {
      if (!part || part === '--\r\n' || part === '--') continue;
      const idx = part.indexOf('\r\n\r\n');
      if (idx === -1) continue;
      const head = part.slice(0, idx);
      let body = part.slice(idx + 4);
      if (body.endsWith('\r\n')) body = body.slice(0, -2);
      const nameM = head.match(/name="([^"]+)"/i);
      if (!nameM) continue;
      const fileM = head.match(/filename="([^"]*)"/i);
      if (fileM && fileM[1]) {
        const ext = path.extname(fileM[1]).toLowerCase();
        const allowed = new Set(['.png', '.jpg', '.jpeg', '.pdf', '.txt', '.md', '.webm', '.wav', '.mp3', '.ogg']);
        if (!allowed.has(ext)) continue;
        const safe = `${Date.now()}_${path.basename(fileM[1]).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, safe), Buffer.from(body, 'latin1'));
        files.push({ field: nameM[1], name: fileM[1], url: `/uploads/${safe}` });
      } else {
        fields[nameM[1]] = Buffer.from(body, 'latin1').toString('utf8');
      }
    }
    return { fields, files };
  }
  return { fields: JSON.parse(raw.toString('utf8')), files: [] };
}

function sanitizeUser(u) {
  if (!u) return null;
  const roleRow = u.interested_role_id
    ? db.prepare('SELECT title FROM job_roles WHERE id = ?').get(u.interested_role_id)
    : null;
  return {
    id: u.id,
    email: u.email,
    full_name: u.full_name,
    display_name: u.display_name,
    role: u.role,
    onboarding_completed: !!u.onboarding_completed,
    education_level: u.education_level || '',
    preferred_language: u.preferred_language || 'en',
    interested_role_id: u.interested_role_id,
    interested_role: roleRow?.title || 'Python Backend Developer',
    known_languages: JSON.parse(u.known_languages_json || '[]'),
    self_declared_skills: JSON.parse(u.self_declared_skills_json || '[]'),
    learning_goals: u.learning_goals || '',
    github_url: u.github_url || '',
    profile_visibility: u.profile_visibility || 'public',
    privacy: JSON.parse(u.privacy_json || '{}'),
    notifications: JSON.parse(u.notifications_json || '{}'),
    extra_time_percent: u.extra_time_percent || 0,
    company_name: u.company_name || '',
    company_role: u.company_role || '',
    company_location: u.company_location || '',
    is_demo: !!u.is_demo,
  };
}

function getLatestSkills(learnerId) {
  const rows = db.prepare(`
    SELECT sh.*, s.name AS skill_name, s.category
    FROM skill_history sh
    JOIN skills s ON s.id = sh.skill_id
    WHERE sh.learner_id = ?
    ORDER BY sh.recorded_at ASC, sh.id ASC
  `).all(learnerId);

  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.skill_id)) {
      map.set(r.skill_id, {
        skill_id: r.skill_id,
        skill_name: r.skill_name,
        category: r.category,
        history: [],
        best_score: r.score,
        latest_score: r.score,
        latest_level: r.level,
        last_assessed_at: r.recorded_at,
        evidence_ref: r.evidence_ref,
        submission_id: r.submission_id,
      });
    }
    const e = map.get(r.skill_id);
    e.history.push({ score: r.score, level: r.level, date: r.recorded_at, evidence_ref: r.evidence_ref });
    if (r.score > e.best_score) e.best_score = r.score;
    e.latest_score = r.score;
    e.latest_level = r.level;
    e.last_assessed_at = r.recorded_at;
    e.evidence_ref = r.evidence_ref;
    if (r.submission_id) e.submission_id = r.submission_id;
  }
  return Array.from(map.values()).map((e) => ({
    ...e,
    attempts_count: e.history.length,
    growth_delta: e.latest_score - (e.history[0]?.score ?? e.latest_score),
  }));
}

function computeRoleGaps(learnerId) {
  const latest = getLatestSkills(learnerId);
  const bySkill = new Map(latest.map((s) => [s.skill_id, s]));
  const roles = db.prepare('SELECT * FROM job_roles ORDER BY id ASC').all();

  return roles.map((role) => {
    const reqs = db.prepare(`
      SELECT jr.*, s.name AS skill_name
      FROM job_requirements jr JOIN skills s ON s.id = jr.skill_id
      WHERE jr.job_role_id = ?
    `).all(role.id);

    const matching = [];
    const missing = [];
    let earnedWeight = 0;
    let totalWeight = 0;
    for (const r of reqs) {
      totalWeight += r.weight;
      const cur = bySkill.get(r.skill_id);
      const myScore = cur ? cur.latest_score : 0;
      if (myScore >= r.min_score) {
        earnedWeight += r.weight;
        matching.push({ skill_id: r.skill_id, skill_name: r.skill_name, my_score: myScore, min_score: r.min_score, min_level: r.min_level });
      } else {
        earnedWeight += r.weight * (myScore / (r.min_score || 1));
        missing.push({ skill_id: r.skill_id, skill_name: r.skill_name, my_score: myScore, min_score: r.min_score, min_level: r.min_level });
      }
    }
    return {
      id: role.id,
      title: role.title,
      description: role.description,
      source_type: role.source_type,
      readiness_pct: totalWeight ? Math.round((earnedWeight / totalWeight) * 100) : 0,
      matching_skills: matching,
      missing_skills: missing,
      recommended_tasks: missing.map((m) => `Raise ${m.skill_name} from ${m.my_score} to ${m.min_score}+ (${m.min_level})`),
    };
  });
}

function buildRoadmapForRole(learnerId, jobRoleId) {
  const gaps = computeRoleGaps(learnerId);
  const roleGap = gaps.find((g) => g.id === Number(jobRoleId)) || gaps[0];
  if (!roleGap) return null;

  db.prepare('DELETE FROM roadmaps WHERE learner_id = ?').run(learnerId);
  const info = db.prepare('INSERT INTO roadmaps (learner_id, job_role_id, title, summary, summary_kn, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    learnerId,
    roleGap.id,
    `${roleGap.title} Roadmap`,
    `Generated from your skill-gap analysis for ${roleGap.title} (${roleGap.readiness_pct}% current readiness).`,
    `${roleGap.title} ಪಾತ್ರಕ್ಕಾಗಿ ಕೌಶಲ್ಯ ಅಂತರ ವಿಶ್ಲೇಷಣೆಯ ಆಧಾರದಲ್ಲಿ ರೂಪಿಸಲಾಗಿದೆ.`,
    new Date().toISOString()
  );
  const roadmapId = Number(info.lastInsertRowid);
  const insTask = db.prepare(`
    INSERT INTO roadmap_tasks (
      roadmap_id, week_number, skill_name, topic, objective, resource_label,
      resource_url, practice_assignment, estimated_time, expected_improvement, completed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
  `);

  const resourceMap = {
    'Python Fundamentals': ['Official Python Data Structures Docs', 'https://docs.python.org/3/tutorial/datastructures.html'],
    'Arrays & Data Structures': ['Python collections.deque Guide', 'https://docs.python.org/3/library/collections.html#collections.deque'],
    'Django & REST APIs': ['MDN HTTP Idempotency & REST Guide', 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent'],
    'SQL & Schema Design': ['Use The Index, Luke', 'https://use-the-index-luke.com/'],
    'Debugging & Root Cause Analysis': ['Query Profiling & EXPLAIN Docs', 'https://www.postgresql.org/docs/current/using-explain.html'],
    'Technical Communication': ['Engineering RFC & RCA Guide', 'https://roadmap.sh/software-design-architecture'],
  };

  let wk = 1;
  for (const m of roleGap.missing_skills) {
    const [rLabel, rUrl] = resourceMap[m.skill_name] || ['Official MDN / Python Docs', 'https://docs.python.org/3/'];
    insTask.run(
      roadmapId, wk++, m.skill_name,
      `Strengthen ${m.skill_name}`,
      `Close gap from ${m.my_score}/100 to ${m.min_score}+ (${m.min_level}).`,
      rLabel, rUrl,
      `Complete a ${m.skill_name} assessment in the Assessment Center.`,
      '2.5 hrs', `+${Math.max(10, m.min_score - m.my_score)} pts in ${m.skill_name}`
    );
  }
  if (wk === 1) {
    insTask.run(
      roadmapId, 1, 'Capstone Mini-Project',
      'Ship Tested Mini-Project & Issue Strong Credentials',
      'All required skill benchmarks are met — document a production-grade repo.',
      'Pytest Documentation', 'https://docs.pytest.org/en/stable/',
      'Submit a Mini-Project with automated tests.', '3 hrs', 'Strong Portfolio Proof'
    );
  }
  return roadmapId;
}

export async function routeApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = (req.method || 'GET').toUpperCase();
  const cookies = parseCookies(req);
  const claims = verifyJwt(cookies.sp_access);
  const currentUser = claims ? db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(claims.uid) : null;

  // CSRF validation for cookie-authenticated state-changing requests
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !['/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/auth/password-reset'].includes(pathname)) {
    const headerCsrf = req.headers['x-csrftoken'];
    if (cookies.sp_csrf && headerCsrf && cookies.sp_csrf !== headerCsrf) {
      return errJson(res, 403, 'CSRF validation failed.');
    }
  }

  const requireRole = (roles = null) => {
    if (!currentUser) {
      errJson(res, 401, 'Please sign in to continue.');
      return false;
    }
    if (roles && !roles.includes(currentUser.role)) {
      errJson(res, 403, 'Permission denied for your account role.');
      return false;
    }
    return true;
  };

  try {
    // Health & CSRF
    if (pathname === '/api/health' && method === 'GET') {
      const aiLive = Boolean(process.env.AI_API_KEY && process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'fallback');
      return sendJson(res, 200, { status: 'ok', service: 'ProofCraft (Node.js + SQLite)', ai_mode: aiLive ? 'live' : 'rule_based_demo', languages: ['en', 'kn'] });
    }

    if (pathname === '/api/auth/csrf' && method === 'GET') {
      const tok = cookies.sp_csrf || crypto.randomBytes(24).toString('hex');
      res.setHeader('Set-Cookie', `sp_csrf=${encodeURIComponent(tok)}; Path=/; SameSite=Lax; Max-Age=604800`);
      return sendJson(res, 200, { csrfToken: tok });
    }

    // Auth
    if (pathname === '/api/auth/register' && method === 'POST') {
      const { fields } = await readBody(req);
      const full_name = String(fields.full_name || '').trim();
      const email = String(fields.email || '').trim().toLowerCase();
      const password = String(fields.password || '');
      const confirm_password = String(fields.confirm_password || '');
      const role = fields.role === 'recruiter' ? 'recruiter' : fields.role === 'learner' ? 'learner' : null;
      if (full_name.length < 2) return errJson(res, 400, 'Please enter your full name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return errJson(res, 400, 'Please enter a valid email address.');
      if (password.length < 8) return errJson(res, 400, 'Password must be at least 8 characters.');
      if (confirm_password && password !== confirm_password) return errJson(res, 400, 'Passwords do not match.');
      if (!role) return errJson(res, 400, 'Account type must be Learner or Recruiter.');
      if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
        return errJson(res, 400, 'An account with this email already exists.');
      }

      const info = db.prepare(`
        INSERT INTO users (email, password_hash, full_name, display_name, role, onboarding_completed, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(email, hashPassword(password), full_name, full_name, role, role === 'recruiter' ? 1 : 0, new Date().toISOString());

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
      logAudit(email, 'auth.register', `User:${user.id} (${role})`);
      const tok = cookies.sp_csrf || crypto.randomBytes(24).toString('hex');
      issueSessionCookies(res, user, tok);
      return sendJson(res, 201, { user: sanitizeUser(user), csrfToken: tok });
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const { fields } = await readBody(req);
      const email = String(fields.email || '').trim().toLowerCase();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!user || !verifyPassword(String(fields.password || ''), user.password_hash)) {
        return errJson(res, 401, 'Invalid email or password.');
      }
      if (!user.is_active) return errJson(res, 403, 'Account is currently suspended.');
      logAudit(email, 'auth.login', `User:${user.id}`);
      const tok = cookies.sp_csrf || crypto.randomBytes(24).toString('hex');
      issueSessionCookies(res, user, tok);
      return sendJson(res, 200, { user: sanitizeUser(user), csrfToken: tok });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      clearSessionCookies(res);
      return sendJson(res, 200, { detail: 'Logged out.' });
    }

    if (pathname === '/api/auth/password-reset' && method === 'POST') {
      return sendJson(res, 200, { detail: 'If an account matches that email, password reset instructions have been queued.' });
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      if (!requireRole()) return;
      return sendJson(res, 200, { user: sanitizeUser(currentUser) });
    }

    if (pathname === '/api/auth/change-password' && method === 'POST') {
      if (!requireRole()) return;
      const { fields } = await readBody(req);
      if (!verifyPassword(String(fields.current_password || ''), currentUser.password_hash)) {
        return errJson(res, 400, 'Current password is incorrect.');
      }
      if (String(fields.new_password || '').length < 8) {
        return errJson(res, 400, 'New password must be at least 8 characters.');
      }
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(fields.new_password)), currentUser.id);
      return sendJson(res, 200, { detail: 'Password updated successfully.' });
    }

    // Profile / Onboarding / Settings
    if ((pathname === '/api/learner/profile' || pathname === '/api/settings') && (method === 'GET' || method === 'PATCH')) {
      if (!requireRole()) return;
      if (method === 'GET') {
        return sendJson(res, 200, { user: sanitizeUser(currentUser), roles: db.prepare('SELECT * FROM job_roles').all() });
      }
      const { fields } = await readBody(req);
      const displayName = fields.display_name !== undefined ? String(fields.display_name).trim() || currentUser.display_name : currentUser.display_name;
      const educationLevel = fields.education_level !== undefined ? String(fields.education_level) : currentUser.education_level;
      const prefLang = fields.preferred_language !== undefined ? (fields.preferred_language === 'kn' ? 'kn' : 'en') : currentUser.preferred_language;
      const roleId = fields.interested_role_id !== undefined ? (fields.interested_role_id ? Number(fields.interested_role_id) : null) : currentUser.interested_role_id;
      const knownLangs = fields.known_languages !== undefined ? JSON.stringify(fields.known_languages) : currentUser.known_languages_json;
      const selfSkills = fields.self_declared_skills !== undefined ? JSON.stringify(fields.self_declared_skills) : currentUser.self_declared_skills_json;
      const goals = fields.learning_goals !== undefined ? String(fields.learning_goals) : currentUser.learning_goals;
      const github = fields.github_url !== undefined ? String(fields.github_url) : currentUser.github_url;
      const vis = fields.profile_visibility !== undefined ? String(fields.profile_visibility) : currentUser.profile_visibility;
      const priv = fields.privacy !== undefined ? JSON.stringify(fields.privacy) : currentUser.privacy_json;
      const notif = fields.notifications !== undefined ? JSON.stringify(fields.notifications) : currentUser.notifications_json;
      const extraTime = fields.extra_time_percent !== undefined ? Math.max(0, Math.min(100, Number(fields.extra_time_percent) || 0)) : currentUser.extra_time_percent;
      const compName = fields.company_name !== undefined ? String(fields.company_name) : currentUser.company_name;
      const compRole = fields.company_role !== undefined ? String(fields.company_role) : currentUser.company_role;
      const compLoc = fields.company_location !== undefined ? String(fields.company_location) : currentUser.company_location;
      const onboarded = fields.onboarding_completed !== undefined ? (fields.onboarding_completed ? 1 : 0) : 1;

      db.prepare(`
        UPDATE users SET
          display_name = ?, education_level = ?, preferred_language = ?, interested_role_id = ?,
          known_languages_json = ?, self_declared_skills_json = ?, learning_goals = ?, github_url = ?,
          profile_visibility = ?, privacy_json = ?, notifications_json = ?, extra_time_percent = ?,
          company_name = ?, company_role = ?, company_location = ?, onboarding_completed = ?
        WHERE id = ?
      `).run(
        displayName, educationLevel, prefLang, roleId, knownLangs, selfSkills, goals, github,
        vis, priv, notif, extraTime, compName, compRole, compLoc, onboarded, currentUser.id
      );
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(currentUser.id);
      if (roleId && currentUser.role === 'learner' && !db.prepare('SELECT id FROM roadmaps WHERE learner_id = ?').get(currentUser.id)) {
        buildRoadmapForRole(currentUser.id, roleId);
      }
      return sendJson(res, 200, { user: sanitizeUser(updated) });
    }

    // Learner Dashboard
    if (pathname === '/api/learner/dashboard' && method === 'GET') {
      if (!requireRole(['learner'])) return;
      const skills = getLatestSkills(currentUser.id);
      const avgScore = skills.length ? Math.round(skills.reduce((s, x) => s + x.latest_score, 0) / skills.length) : 0;
      const attempts = db.prepare(`
        SELECT sub.id, sub.overall_score, sub.skill_level, sub.created_at, a.title AS assessment_title, s.name AS skill_name
        FROM submissions sub
        JOIN assessments a ON a.id = sub.assessment_id
        JOIN skills s ON s.id = a.skill_id
        WHERE sub.learner_id = ?
        ORDER BY sub.id DESC
      `).all(currentUser.id);

      const creds = db.prepare('SELECT COUNT(*) AS cnt FROM credentials WHERE learner_id = ? AND is_revoked = 0').get(currentUser.id).cnt;
      const rm = db.prepare('SELECT * FROM roadmaps WHERE learner_id = ? ORDER BY id DESC LIMIT 1').get(currentUser.id);
      const rmTasks = rm ? db.prepare('SELECT * FROM roadmap_tasks WHERE roadmap_id = ? ORDER BY week_number ASC').all(rm.id) : [];
      const rmDone = rmTasks.filter((t) => t.completed).length;
      const rmPct = rmTasks.length ? Math.round((rmDone / rmTasks.length) * 100) : 0;

      const weekMap = new Map();
      for (const t of rmTasks) {
        if (!weekMap.has(t.week_number)) weekMap.set(t.week_number, { done: 0, total: 0 });
        const e = weekMap.get(t.week_number);
        e.total += 1;
        if (t.completed) e.done += 1;
      }

      const histAll = db.prepare(`
        SELECT sh.score, sh.recorded_at, s.name AS skill_name
        FROM skill_history sh JOIN skills s ON s.id = sh.skill_id
        WHERE sh.learner_id = ?
        ORDER BY sh.recorded_at ASC, sh.id ASC
      `).all(currentUser.id);

      const adaptive = selectAdaptiveRecommendation(currentUser.id);
      const roles = computeRoleGaps(currentUser.id);

      return sendJson(res, 200, {
        user: sanitizeUser(currentUser),
        overall_score: avgScore,
        overall_level: computeLevel(avgScore),
        assessments_completed: attempts.length,
        skills_demonstrated_count: skills.length,
        roadmap_progress_pct: rmPct,
        credentials_count: creds,
        recommended_challenge: adaptive?.assessment || null,
        adaptive_reason: adaptive?.reason || '',
        recommended_roles: roles,
        recent_activity: attempts.slice(0, 6),
        charts: {
          skill_progress: {
            labels: histAll.map((h) => h.recorded_at.slice(0, 10)),
            values: histAll.map((h) => h.score),
          },
          skill_distribution: {
            labels: skills.map((s) => s.skill_name),
            values: skills.map((s) => s.latest_score),
          },
          learning_progress: {
            labels: Array.from(weekMap.keys()).map((w) => `Week ${w}`),
            values: Array.from(weekMap.values()).map((v) => Math.round((v.done / (v.total || 1)) * 100)),
          },
        },
      });
    }

    // Skill Analysis
    if (pathname === '/api/learner/skills' && method === 'GET') {
      if (!requireRole(['learner'])) return;
      const demonstrated = getLatestSkills(currentUser.id);
      const history = db.prepare(`
        SELECT sh.score, sh.level, sh.recorded_at, sh.evidence_ref, s.name AS skill_name
        FROM skill_history sh JOIN skills s ON s.id = sh.skill_id
        WHERE sh.learner_id = ?
        ORDER BY sh.recorded_at ASC, sh.id ASC
      `).all(currentUser.id);
      return sendJson(res, 200, {
        thresholds: getThresholds(),
        demonstrated_skills: demonstrated,
        self_declared_skills: JSON.parse(currentUser.self_declared_skills_json || '[]'),
        score_history: history,
        strengths: demonstrated.filter((d) => d.latest_score >= 75).map((d) => `${d.skill_name} (${d.latest_score}/100 — Strong)`),
        improvement_areas: demonstrated.filter((d) => d.latest_score < 75).map((d) => `${d.skill_name} (${d.latest_score}/100 — target 75+)`),
      });
    }

    // Assessments Center & Runner
    if (pathname === '/api/assessments' && method === 'GET') {
      if (!requireRole()) return;
      const list = db.prepare(`
        SELECT a.*, s.name AS skill_name
        FROM assessments a JOIN skills s ON s.id = a.skill_id
        WHERE a.is_active = 1
        ORDER BY a.id ASC
      `).all().map((a) => ({
        id: a.id,
        category: a.category,
        title: a.title,
        skill_id: a.skill_id,
        skill_name: a.skill_name,
        difficulty: a.difficulty,
        time_estimate: a.time_estimate,
        instructions: a.instructions,
        instructions_kn: a.instructions_kn,
        criteria: JSON.parse(a.criteria_json || '[]'),
        examples: JSON.parse(a.examples_json || '[]'),
        constraints: JSON.parse(a.constraints_json || '[]'),
        starter_code: a.starter_code,
        sample_tests: JSON.parse(a.test_cases_json || '[]').filter((t) => !t.hidden),
        hidden_test_count: JSON.parse(a.test_cases_json || '[]').filter((t) => t.hidden).length,
      }));
      const adaptive = currentUser.role === 'learner' ? selectAdaptiveRecommendation(currentUser.id) : null;
      return sendJson(res, 200, { thresholds: getThresholds(), adaptive_recommendation: adaptive, assessments: list });
    }

    const asmRunMatch = pathname.match(/^\/api\/assessments\/(\d+)\/run$/);
    if (asmRunMatch && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const asm = db.prepare('SELECT * FROM assessments WHERE id = ?').get(Number(asmRunMatch[1]));
      if (!asm) return errJson(res, 404, 'Assessment not found.');
      const { fields } = await readBody(req);
      const sampleCases = JSON.parse(asm.test_cases_json || '[]').filter((t) => !t.hidden);
      const out = await runPythonCodeIsolated(String(fields.code || ''), sampleCases);
      return sendJson(res, 200, out);
    }

    const asmSubMatch = pathname.match(/^\/api\/assessments\/(\d+)\/submit$/);
    if (asmSubMatch && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const asm = db.prepare(`
        SELECT a.*, s.name AS skill_name
        FROM assessments a JOIN skills s ON s.id = a.skill_id
        WHERE a.id = ?
      `).get(Number(asmSubMatch[1]));
      if (!asm) return errJson(res, 404, 'Assessment not found.');

      const { fields, files } = await readBody(req);
      const code = String(fields.code || '');
      const answer = String(fields.answer || fields.transcript || '');
      const repoUrl = String(fields.repo_url || '');
      const audioFile = files.find((f) => f.field === 'audio');
      const evalOut = await evaluateAssessmentSubmission({
        learner: currentUser,
        assessment: asm,
        code,
        answer,
        repoUrl,
        hasFiles: files.length > 0,
      });

      const prevCount = db.prepare('SELECT COUNT(*) AS cnt FROM submissions WHERE learner_id = ? AND assessment_id = ?').get(currentUser.id, asm.id).cnt;
      let telemetry = {};
      try {
        telemetry = fields.telemetry ? (typeof fields.telemetry === 'string' ? JSON.parse(fields.telemetry) : fields.telemetry) : {};
      } catch {}
      const antiCheat = checkAntiCheatingSignals({
        assessmentId: asm.id,
        learnerId: currentUser.id,
        text: `${code} ${answer}`,
        telemetry,
      });

      const now = new Date().toISOString();
      const subInfo = db.prepare(`
        INSERT INTO submissions (
          learner_id, assessment_id, attempt_number, status, submitted_code, submitted_answer,
          audio_url, language_used, overall_score, skill_level, criteria_json,
          rubric_breakdown_json, strengths_json, weaknesses_json, next_steps_json,
          evaluation_mode, verification_status, feedback, feedback_kn,
          flagged, flag_reason, similarity_score, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        currentUser.id, asm.id, prevCount + 1, antiCheat.flagged ? 'flagged' : 'evaluated', code, answer, audioFile?.url || '',
        currentUser.preferred_language || 'en', evalOut.overallScore, evalOut.skillLevel,
        JSON.stringify(evalOut.criteria), JSON.stringify(evalOut.rubricBreakdown),
        JSON.stringify(evalOut.strengths), JSON.stringify(evalOut.weaknesses),
        JSON.stringify(evalOut.nextSteps), evalOut.evaluationMode,
        evalOut.verificationStatus, evalOut.feedback, evalOut.feedbackKn,
        antiCheat.flagged ? 1 : 0, antiCheat.flagReason, antiCheat.similarityScore, now
      );
      const subId = Number(subInfo.lastInsertRowid);

      db.prepare('INSERT INTO skill_history (learner_id, skill_id, score, level, submission_id, evidence_ref, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        currentUser.id, asm.skill_id, evalOut.overallScore, evalOut.skillLevel, subId, `Submission #${subId} • ${asm.title}`, now
      );

      if (asm.category === 'mini_project' && fields.project_title) {
        db.prepare('INSERT INTO projects (learner_id, title, description, contribution, repository_url, evidence_file_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          currentUser.id, String(fields.project_title), String(fields.description || answer), String(fields.contribution || ''), repoUrl, files[0]?.url || '', now
        );
      }

      const skillRow = db.prepare('SELECT * FROM skills WHERE id = ?').get(asm.skill_id);
      const cred = maybeIssueCredential({
        learner: currentUser,
        skill: skillRow,
        score: evalOut.overallScore,
        level: evalOut.skillLevel,
        evidenceRef: `Submission #${subId} • ${asm.title}`,
      });

      logAudit(currentUser.email, 'assessment.submitted', `Submission:${subId} (${evalOut.overallScore}/100)`);
      return sendJson(res, 201, { attempt_id: subId, credential_issued: cred?.credential_id || null });
    }

    const attemptMatch = pathname.match(/^\/api\/attempts\/([^/]+)$/);
    if (attemptMatch && method === 'GET') {
      if (!requireRole()) return;
      const rawId = attemptMatch[1];
      const sub = rawId === 'latest'
        ? db.prepare(`
            SELECT sub.*, a.title AS assessment_title, a.category, s.name AS skill_name
            FROM submissions sub
            JOIN assessments a ON a.id = sub.assessment_id
            JOIN skills s ON s.id = a.skill_id
            WHERE sub.learner_id = ?
            ORDER BY sub.id DESC LIMIT 1
          `).get(currentUser.id)
        : db.prepare(`
            SELECT sub.*, a.title AS assessment_title, a.category, s.name AS skill_name
            FROM submissions sub
            JOIN assessments a ON a.id = sub.assessment_id
            JOIN skills s ON s.id = a.skill_id
            WHERE sub.id = ?
          `).get(Number(rawId));
      if (!sub) return errJson(res, 404, 'Attempt result not found.');
      if (currentUser.role === 'learner' && sub.learner_id !== currentUser.id) {
        return errJson(res, 403, 'Permission denied.');
      }
      return sendJson(res, 200, {
        id: sub.id,
        assessment_title: sub.assessment_title,
        category: sub.category,
        skill_name: sub.skill_name,
        attempt_number: sub.attempt_number,
        status: sub.status,
        overall_score: sub.overall_score,
        skill_level: sub.skill_level,
        criteria: JSON.parse(sub.criteria_json),
        rubric_breakdown: JSON.parse(sub.rubric_breakdown_json),
        strengths: JSON.parse(sub.strengths_json),
        weaknesses: JSON.parse(sub.weaknesses_json),
        next_steps: JSON.parse(sub.next_steps_json),
        evaluation_mode: sub.evaluation_mode,
        verification_status: sub.verification_status,
        feedback: currentUser.preferred_language === 'kn' && sub.feedback_kn ? sub.feedback_kn : sub.feedback,
        flagged: !!sub.flagged,
        flag_reason: sub.flag_reason,
        reviewer_notes: sub.reviewer_notes,
        created_at: sub.created_at,
        thresholds: getThresholds(),
      });
    }

    if (pathname === '/api/appeals' && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const { fields } = await readBody(req);
      const info = db.prepare('INSERT INTO appeals (submission_id, learner_id, reason, created_at) VALUES (?, ?, ?, ?)').run(
        Number(fields.submission_id), currentUser.id, String(fields.reason || '').trim(), new Date().toISOString()
      );
      logAudit(currentUser.email, 'appeal.created', `Appeal:${info.lastInsertRowid}`);
      return sendJson(res, 201, { id: Number(info.lastInsertRowid), status: 'pending' });
    }

    // Roadmap
    if (pathname === '/api/learner/roadmap' && method === 'GET') {
      if (!requireRole(['learner'])) return;
      let rm = db.prepare('SELECT * FROM roadmaps WHERE learner_id = ? ORDER BY id DESC LIMIT 1').get(currentUser.id);
      if (!rm) {
        buildRoadmapForRole(currentUser.id, currentUser.interested_role_id || 1);
        rm = db.prepare('SELECT * FROM roadmaps WHERE learner_id = ? ORDER BY id DESC LIMIT 1').get(currentUser.id);
      }
      const tasks = rm ? db.prepare('SELECT * FROM roadmap_tasks WHERE roadmap_id = ? ORDER BY week_number ASC, id ASC').all(rm.id) : [];
      const done = tasks.filter((t) => t.completed).length;
      const roles = db.prepare('SELECT id, title FROM job_roles').all();
      const demonstrated_skills = getLatestSkills(currentUser.id);
      const job_gaps = computeRoleGaps(currentUser.id);
      const score_history = db.prepare(`
        SELECT sh.score, sh.level, sh.recorded_at, sh.evidence_ref, s.name AS skill_name
        FROM skill_history sh JOIN skills s ON s.id = sh.skill_id
        WHERE sh.learner_id = ?
        ORDER BY sh.recorded_at ASC, sh.id ASC
      `).all(currentUser.id);
      return sendJson(res, 200, {
        roadmap: rm ? { ...rm, tasks, progress_pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 } : null,
        roles,
        demonstrated_skills,
        self_declared_skills: JSON.parse(currentUser.self_declared_skills_json || '[]'),
        job_gaps,
        score_history,
        thresholds: getThresholds(),
      });
    }

    if (pathname === '/api/learner/roadmap/generate' && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const { fields } = await readBody(req);
      buildRoadmapForRole(currentUser.id, Number(fields.job_role_id) || currentUser.interested_role_id || 1);
      return sendJson(res, 201, { ok: true });
    }

    const rmTaskMatch = pathname.match(/^\/api\/learner\/roadmap\/tasks\/(\d+)$/);
    if (rmTaskMatch && method === 'PATCH') {
      if (!requireRole(['learner'])) return;
      const { fields } = await readBody(req);
      const task = db.prepare(`
        SELECT rt.* FROM roadmap_tasks rt
        JOIN roadmaps r ON r.id = rt.roadmap_id
        WHERE rt.id = ? AND r.learner_id = ?
      `).get(Number(rmTaskMatch[1]), currentUser.id);
      if (!task) return errJson(res, 404, 'Roadmap task not found.');
      db.prepare('UPDATE roadmap_tasks SET completed = ? WHERE id = ?').run(fields.completed ? 1 : 0, task.id);
      return sendJson(res, 200, { ok: true, completed: !!fields.completed });
    }

    // Portfolio & Projects
    if (pathname === '/api/learner/portfolio' && (method === 'GET' || method === 'PATCH')) {
      if (!requireRole(['learner'])) return;
      if (method === 'PATCH') {
        const { fields } = await readBody(req);
        if (fields.profile_visibility) {
          db.prepare('UPDATE users SET profile_visibility = ? WHERE id = ?').run(String(fields.profile_visibility), currentUser.id);
        }
        if (fields.privacy) {
          db.prepare('UPDATE users SET privacy_json = ? WHERE id = ?').run(JSON.stringify(fields.privacy), currentUser.id);
        }
        return sendJson(res, 200, { ok: true });
      }
      const skills = getLatestSkills(currentUser.id);
      const projects = db.prepare('SELECT * FROM projects WHERE learner_id = ? ORDER BY id DESC').all(currentUser.id);
      const attempts = db.prepare(`
        SELECT sub.id, sub.overall_score, sub.skill_level, sub.verification_status, sub.created_at, a.title AS assessment_title, s.name AS skill_name
        FROM submissions sub JOIN assessments a ON a.id = sub.assessment_id JOIN skills s ON s.id = a.skill_id
        WHERE sub.learner_id = ? ORDER BY sub.id DESC
      `).all(currentUser.id);
      const credentials = db.prepare(`
        SELECT c.*, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id
        WHERE c.learner_id = ? ORDER BY c.issue_date DESC
      `).all(currentUser.id);
      return sendJson(res, 200, { user: sanitizeUser(currentUser), skills, projects, attempts, credentials });
    }

    if (pathname === '/api/learner/projects' && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const { fields, files } = await readBody(req);
      const info = db.prepare('INSERT INTO projects (learner_id, title, description, contribution, repository_url, evidence_file_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        currentUser.id, String(fields.title || '').trim(), String(fields.description || '').trim(), String(fields.contribution || '').trim(), String(fields.repository_url || '').trim(), files[0]?.url || '', new Date().toISOString()
      );
      return sendJson(res, 201, { id: Number(info.lastInsertRowid) });
    }

    const delProjMatch = pathname.match(/^\/api\/learner\/projects\/(\d+)$/);
    if (delProjMatch && method === 'DELETE') {
      if (!requireRole(['learner'])) return;
      db.prepare('DELETE FROM projects WHERE id = ? AND learner_id = ?').run(Number(delProjMatch[1]), currentUser.id);
      return sendJson(res, 204, null);
    }

    const pubPortMatch = pathname.match(/^\/api\/portfolios\/(\d+)$/);
    if (pubPortMatch && method === 'GET') {
      const target = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(Number(pubPortMatch[1]), 'learner');
      if (!target) return errJson(res, 404, 'Learner portfolio not found.');
      const isOwnerOrAdmin = currentUser && (currentUser.id === target.id || currentUser.role === 'admin');
      const isRecruiterAllowed = currentUser && currentUser.role === 'recruiter' && ['public', 'recruiters'].includes(target.profile_visibility);
      if (!isOwnerOrAdmin && !isRecruiterAllowed && target.profile_visibility !== 'public') {
        return errJson(res, 403, 'This learner has set their portfolio to Private.');
      }
      const priv = JSON.parse(target.privacy_json || '{}');
      const skills = getLatestSkills(target.id);
      const projects = (isOwnerOrAdmin || priv.show_projects !== false) ? db.prepare('SELECT * FROM projects WHERE learner_id = ? ORDER BY id DESC').all(target.id) : [];
      const attempts = (isOwnerOrAdmin || priv.show_assessments !== false)
        ? db.prepare(`SELECT sub.id, sub.overall_score, sub.skill_level, sub.verification_status, sub.created_at, a.title AS assessment_title, s.name AS skill_name FROM submissions sub JOIN assessments a ON a.id = sub.assessment_id JOIN skills s ON s.id = a.skill_id WHERE sub.learner_id = ? ORDER BY sub.id DESC`).all(target.id)
        : [];
      const credentials = (isOwnerOrAdmin || priv.show_credentials !== false)
        ? db.prepare(`SELECT c.*, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id WHERE c.learner_id = ? AND c.is_revoked = 0 ORDER BY c.issue_date DESC`).all(target.id)
        : [];
      return sendJson(res, 200, {
        learner: {
          id: target.id,
          display_name: target.display_name,
          interested_role: sanitizeUser(target).interested_role,
          learning_goals: target.learning_goals,
          github_url: target.github_url,
          profile_visibility: target.profile_visibility,
        },
        skills,
        projects,
        attempts,
        credentials,
      });
    }

    // Credentials & Public Verification
    if (pathname === '/api/credentials' && method === 'GET') {
      if (!requireRole(['learner', 'admin'])) return;
      const rows = currentUser.role === 'admin'
        ? db.prepare('SELECT c.*, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id ORDER BY c.issue_date DESC').all()
        : db.prepare('SELECT c.*, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id WHERE c.learner_id = ? ORDER BY c.issue_date DESC').all(currentUser.id);
      return sendJson(res, 200, { credentials: rows, available_skills: currentUser.role === 'learner' ? getLatestSkills(currentUser.id) : [] });
    }

    if (pathname === '/api/credentials/issue' && method === 'POST') {
      if (!requireRole(['learner'])) return;
      const { fields } = await readBody(req);
      const sk = getLatestSkills(currentUser.id).find((s) => s.skill_id === Number(fields.skill_id));
      if (!sk) return errJson(res, 400, 'Complete an assessment for this skill first.');
      if (sk.latest_score < 60) return errJson(res, 400, 'Score 60+ on an assessment to qualify for a signed credential.');
      const skillRow = db.prepare('SELECT * FROM skills WHERE id = ?').get(sk.skill_id);
      const cred = maybeIssueCredential({
        learner: currentUser,
        skill: skillRow,
        score: sk.latest_score,
        level: sk.latest_level,
        evidenceRef: sk.evidence_ref,
      });
      return sendJson(res, 201, { credential: cred });
    }

    const revMatch = pathname.match(/^\/api\/credentials\/([^/]+)\/revoke$/);
    if (revMatch && method === 'POST') {
      if (!requireRole(['learner', 'admin'])) return;
      const cred = db.prepare('SELECT * FROM credentials WHERE credential_id = ?').get(decodeURIComponent(revMatch[1]));
      if (!cred) return errJson(res, 404, 'Credential not found.');
      if (currentUser.role !== 'admin' && cred.learner_id !== currentUser.id) return errJson(res, 403, 'Forbidden.');
      const { fields } = await readBody(req);
      db.prepare('UPDATE credentials SET is_revoked = 1, revocation_reason = ? WHERE credential_id = ?').run(String(fields.reason || 'Revoked'), cred.credential_id);
      logAudit(currentUser.email, 'credential.revoked', cred.credential_id);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/credentials/public-key' && method === 'GET') {
      return sendJson(res, 200, { key_id: KEY_ID, algorithm: 'Ed25519', public_key_pem: PUBLIC_KEY_PEM });
    }

    const verifyMatch = pathname.match(/^\/api\/verify\/([^/]+)$/);
    if (verifyMatch && method === 'GET') {
      const cid = decodeURIComponent(verifyMatch[1]);
      const tamperTest = urlObj.searchParams.get('tamper') === '1';
      const cred = db.prepare('SELECT c.*, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id WHERE LOWER(c.credential_id) = LOWER(?)').get(cid);
      if (!cred) {
        return sendJson(res, 404, { status: 'invalid', reason: 'No credential record matches this ID.', credential_id: cid });
      }
      const payload = JSON.parse(cred.signed_payload_json);
      if (tamperTest) payload.skill_name = 'Tampered Skill Claim';
      const recomputedCanonical = canonicalize(payload);
      const payloadIntact = recomputedCanonical === cred.canonical_payload;
      const signatureValid = verifyCredentialSignature(recomputedCanonical, cred.signature);
      const isExpired = cred.expires_at && new Date(cred.expires_at) < new Date();

      let status = 'valid';
      let reason = 'Ed25519 cryptographic signature verified and payload is intact.';
      if (!payloadIntact || !signatureValid) {
        status = 'invalid';
        reason = 'Cryptographic signature verification failed — payload was altered or invalid.';
      } else if (cred.is_revoked) {
        status = 'revoked';
        reason = `Revoked: ${cred.revocation_reason || 'Administrator action'}`;
      } else if (isExpired) {
        status = 'expired';
        reason = `Expired on ${cred.expires_at}.`;
      }

      return sendJson(res, 200, {
        status,
        reason,
        credential_id: cred.credential_id,
        learner_identifier: payload.learner_identifier,
        skill_name: payload.skill_name,
        skill_level: payload.skill_level,
        score: payload.score,
        assessment_reference: payload.assessment_reference,
        issue_date: cred.issue_date,
        expires_at: cred.expires_at,
        algorithm: cred.algorithm,
        signing_key_id: cred.signing_key_id,
        signature: cred.signature,
        is_demo: !!cred.is_demo,
      });
    }

    // Jobs Explorer
    if (pathname === '/api/jobs' && method === 'GET') {
      if (!requireRole()) return;
      const roles = currentUser.role === 'learner' ? computeRoleGaps(currentUser.id) : db.prepare('SELECT * FROM job_roles').all();
      return sendJson(res, 200, { roles });
    }

    // Recruiter Endpoints (strictly fair: no college/caste/gender/email exposed)
    if (pathname === '/api/recruiter/candidates' && method === 'GET') {
      if (!requireRole(['recruiter', 'admin'])) return;
      const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const level = urlObj.searchParams.get('level') || '';
      const roleFilter = urlObj.searchParams.get('role') || '';
      const blind = urlObj.searchParams.get('blind') === '1';
      const savedSet = new Set(
        db.prepare('SELECT learner_id FROM saved_candidates WHERE recruiter_id = ?').all(currentUser.id).map((r) => r.learner_id)
      );

      let list = db.prepare(`
        SELECT u.*, jr.title AS target_role
        FROM users u LEFT JOIN job_roles jr ON jr.id = u.interested_role_id
        WHERE u.role = 'learner' AND u.is_active = 1 AND u.profile_visibility IN ('public', 'recruiters')
      `).all().map((u, idx) => {
        const skills = getLatestSkills(u.id);
        const avg = skills.length ? Math.round(skills.reduce((s, x) => s + x.latest_score, 0) / skills.length) : 0;
        const creds = db.prepare('SELECT COUNT(*) AS cnt FROM credentials WHERE learner_id = ? AND is_revoked = 0').get(u.id).cnt;
        const projects = db.prepare('SELECT COUNT(*) AS cnt FROM projects WHERE learner_id = ?').get(u.id).cnt;
        const growth = db.prepare('SELECT score, recorded_at FROM skill_history WHERE learner_id = ? ORDER BY recorded_at ASC, id ASC').all(u.id);
        return {
          id: u.id,
          display_name: blind ? `Candidate #${String.fromCharCode(65 + idx)}` : u.display_name,
          is_blinded: blind,
          target_role: u.target_role || 'Software Engineering',
          preferred_language: u.preferred_language,
          overall_score: avg,
          credentials_count: creds,
          projects_count: projects,
          github_url: blind ? '' : u.github_url,
          bio: u.learning_goals,
          is_saved: savedSet.has(u.id),
          skills: skills.map((s) => ({ name: s.skill_name, score: s.latest_score, level: s.latest_level, growth_delta: s.growth_delta })),
          growth_history: growth,
        };
      });

      if (q) {
        list = list.filter((c) => c.display_name.toLowerCase().includes(q) || c.skills.some((s) => s.name.toLowerCase().includes(q)));
      }
      if (level) {
        list = list.filter((c) => c.skills.some((s) => s.level === level));
      }
      if (roleFilter) {
        list = list.filter((c) => c.target_role === roleFilter);
      }
      list.sort((a, b) => b.overall_score - a.overall_score);
      return sendJson(res, 200, { candidates: list, roles: db.prepare('SELECT title FROM job_roles').all().map((r) => r.title) });
    }

    const candMatch = pathname.match(/^\/api\/recruiter\/candidates\/(\d+)$/);
    if (candMatch && method === 'GET') {
      if (!requireRole(['recruiter', 'admin'])) return;
      const target = db.prepare('SELECT * FROM users WHERE id = ? AND role = ? AND is_active = 1').get(Number(candMatch[1]), 'learner');
      if (!target) return errJson(res, 404, 'Candidate not found.');
      if (currentUser.role === 'recruiter' && target.profile_visibility === 'private') {
        return errJson(res, 403, 'Candidate profile is private.');
      }
      const evidence = db.prepare(`
        SELECT sub.id, sub.overall_score, sub.skill_level, sub.attempt_number, sub.created_at, a.title AS assessment_title, s.name AS skill_name
        FROM submissions sub JOIN assessments a ON a.id = sub.assessment_id JOIN skills s ON s.id = a.skill_id
        WHERE sub.learner_id = ? ORDER BY sub.id DESC
      `).all(target.id);
      const credentials = db.prepare('SELECT c.credential_id, c.skill_level, c.issue_date, s.name AS skill_name FROM credentials c JOIN skills s ON s.id = c.skill_id WHERE c.learner_id = ? AND c.is_revoked = 0').all(target.id);
      const projects = db.prepare('SELECT * FROM projects WHERE learner_id = ?').all(target.id);
      return sendJson(res, 200, { candidate: { id: target.id, display_name: target.display_name, bio: target.learning_goals, github_url: target.github_url }, evidence, credentials, projects });
    }

    const saveMatch = pathname.match(/^\/api\/recruiter\/saved\/(\d+)$/);
    if (saveMatch && (method === 'POST' || method === 'DELETE')) {
      if (!requireRole(['recruiter'])) return;
      const lid = Number(saveMatch[1]);
      if (method === 'POST') {
        db.prepare('INSERT OR IGNORE INTO saved_candidates (recruiter_id, learner_id, created_at) VALUES (?, ?, ?)').run(currentUser.id, lid, new Date().toISOString());
      } else {
        db.prepare('DELETE FROM saved_candidates WHERE recruiter_id = ? AND learner_id = ?').run(currentUser.id, lid);
      }
      return sendJson(res, 200, { ok: true });
    }

    // Reviewer / Institution Moderation Queue (flagged anti-cheating, appeals & credentials)
    if (pathname === '/api/review/queue' && method === 'GET') {
      if (!requireRole(['recruiter', 'admin'])) return;
      const flagged = db.prepare(`
        SELECT sub.id, sub.overall_score, sub.skill_level, sub.status, sub.flag_reason, sub.similarity_score, sub.created_at,
               a.title AS assessment_title, u.display_name AS learner_name
        FROM submissions sub JOIN assessments a ON a.id = sub.assessment_id JOIN users u ON u.id = sub.learner_id
        WHERE sub.flagged = 1
        ORDER BY sub.id DESC
      `).all();
      const appeals = db.prepare(`
        SELECT ap.id, ap.reason, ap.status, ap.created_at, u.display_name AS learner_name, a.title AS assessment_title
        FROM appeals ap JOIN users u ON u.id = ap.learner_id JOIN submissions sub ON sub.id = ap.submission_id JOIN assessments a ON a.id = sub.assessment_id
        ORDER BY ap.id DESC
      `).all();
      const credentials = db.prepare(`
        SELECT c.credential_id, c.skill_level, c.score, c.issue_date, c.is_revoked, s.name AS skill_name, u.display_name AS learner_name
        FROM credentials c JOIN skills s ON s.id = c.skill_id JOIN users u ON u.id = c.learner_id
        ORDER BY c.issue_date DESC
      `).all();
      return sendJson(res, 200, { flagged, appeals, credentials });
    }

    const reviewFlagMatch = pathname.match(/^\/api\/review\/flagged\/(\d+)$/);
    if (reviewFlagMatch && method === 'PATCH') {
      if (!requireRole(['recruiter', 'admin'])) return;
      const { fields } = await readBody(req);
      const dec = fields.decision === 'approve' ? 'evaluated' : 'reassessment_required';
      const flagged = fields.decision === 'approve' ? 0 : 1;
      db.prepare('UPDATE submissions SET status = ?, flagged = ?, reviewer_notes = ? WHERE id = ?').run(dec, flagged, String(fields.notes || 'Reviewed'), Number(reviewFlagMatch[1]));
      logAudit(currentUser.email, `review.flagged_${fields.decision}`, `Submission:${reviewFlagMatch[1]}`);
      return sendJson(res, 200, { ok: true });
    }

    const reviewCredToggle = pathname.match(/^\/api\/review\/credentials\/([^/]+)\/toggle$/);
    if (reviewCredToggle && method === 'POST') {
      if (!requireRole(['recruiter', 'admin'])) return;
      const cred = db.prepare('SELECT * FROM credentials WHERE credential_id = ?').get(decodeURIComponent(reviewCredToggle[1]));
      if (!cred) return errJson(res, 404, 'Credential not found.');
      const nextRev = cred.is_revoked ? 0 : 1;
      db.prepare('UPDATE credentials SET is_revoked = ?, revocation_reason = ? WHERE credential_id = ?').run(
        nextRev, nextRev ? 'Revoked by reviewer' : '', cred.credential_id
      );
      logAudit(currentUser.email, nextRev ? 'credential.revoked' : 'credential.reinstated', cred.credential_id);
      return sendJson(res, 200, { ok: true });
    }

    // Admin Console
    if (pathname === '/api/admin/overview' && method === 'GET') {
      if (!requireRole(['admin'])) return;
      const users = db.prepare('SELECT id, email, full_name, role, is_active, company_name, created_at FROM users ORDER BY id ASC').all();
      const skills = db.prepare('SELECT * FROM skills ORDER BY id ASC').all();
      const roles = db.prepare('SELECT * FROM job_roles ORDER BY id ASC').all();
      const assessments = db.prepare('SELECT a.*, s.name AS skill_name FROM assessments a JOIN skills s ON s.id = a.skill_id ORDER BY a.id ASC').all();
      const submissions = db.prepare(`
        SELECT sub.id, sub.overall_score, sub.skill_level, sub.status, sub.flagged, sub.flag_reason, sub.created_at, a.title AS assessment_title, u.email AS learner_email
        FROM submissions sub JOIN assessments a ON a.id = sub.assessment_id JOIN users u ON u.id = sub.learner_id
        ORDER BY sub.id DESC
      `).all();
      const appeals = db.prepare(`
        SELECT ap.*, u.email AS learner_email, a.title AS assessment_title
        FROM appeals ap JOIN users u ON u.id = ap.learner_id JOIN submissions sub ON sub.id = ap.submission_id JOIN assessments a ON a.id = sub.assessment_id
        ORDER BY ap.id DESC
      `).all();
      const credentials = db.prepare(`
        SELECT c.*, s.name AS skill_name, u.display_name AS learner_name
        FROM credentials c JOIN skills s ON s.id = c.skill_id JOIN users u ON u.id = c.learner_id
        ORDER BY c.issue_date DESC
      `).all();
      const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all();
      return sendJson(res, 200, { thresholds: getThresholds(), users, skills, roles, assessments, submissions, appeals, credentials, auditLogs });
    }

    const adminUserMatch = pathname.match(/^\/api\/admin\/users\/(\d+)$/);
    if (adminUserMatch && method === 'PATCH') {
      if (!requireRole(['admin'])) return;
      const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(adminUserMatch[1]));
      if (!target) return errJson(res, 404, 'User not found.');
      const { fields } = await readBody(req);
      db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(fields.is_active ? 1 : 0, target.id);
      logAudit(currentUser.email, 'admin.user_status', `User:${target.id} active=${!!fields.is_active}`);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/admin/skills' && method === 'POST') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      db.prepare('INSERT INTO skills (name, category, description) VALUES (?, ?, ?)').run(String(fields.name).trim(), String(fields.category || 'General').trim(), String(fields.description || ''));
      logAudit(currentUser.email, 'admin.skill_created', String(fields.name));
      return sendJson(res, 201, { ok: true });
    }

    if (pathname === '/api/admin/roles' && method === 'POST') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      const info = db.prepare('INSERT INTO job_roles (title, description) VALUES (?, ?)').run(String(fields.title).trim(), String(fields.description || '').trim());
      if (fields.skill_id) {
        db.prepare('INSERT INTO job_requirements (job_role_id, skill_id, min_level, min_score, weight) VALUES (?, ?, ?, ?, 100)').run(Number(info.lastInsertRowid), Number(fields.skill_id), 'Working', 60);
      }
      logAudit(currentUser.email, 'admin.role_created', String(fields.title));
      return sendJson(res, 201, { ok: true });
    }

    if (pathname === '/api/admin/assessments' && method === 'POST') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      db.prepare(`
        INSERT INTO assessments (category, title, skill_id, difficulty, time_estimate, instructions, criteria_json, rubric_keywords_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        String(fields.category || 'case_study'),
        String(fields.title).trim(),
        Number(fields.skill_id),
        String(fields.difficulty || 'Working'),
        String(fields.time_estimate || '20 mins'),
        String(fields.instructions).trim(),
        JSON.stringify(['Correctness', 'Practical reasoning', 'Clear explanation']),
        JSON.stringify(['api', 'database', 'test', 'design', 'performance'])
      );
      logAudit(currentUser.email, 'admin.assessment_created', String(fields.title));
      return sendJson(res, 201, { ok: true });
    }

    if (pathname === '/api/admin/thresholds' && method === 'PATCH') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      const next = {
        beginner: { min: 0, max: Number(fields.beginner_max) || 39, label: 'Beginner' },
        working: { min: Number(fields.working_min) || 40, max: Number(fields.working_max) || 74, label: 'Working' },
        strong: { min: Number(fields.strong_min) || 75, max: 100, label: 'Strong' },
      };
      db.prepare('INSERT OR REPLACE INTO app_config (key, value_json) VALUES (?, ?)').run('thresholds', JSON.stringify(next));
      logAudit(currentUser.email, 'admin.thresholds_updated', JSON.stringify(next));
      return sendJson(res, 200, { thresholds: next });
    }

    const adminFlagMatch = pathname.match(/^\/api\/admin\/flagged\/(\d+)$/);
    if (adminFlagMatch && method === 'PATCH') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      const dec = fields.decision === 'approve' ? 'evaluated' : 'reassessment_required';
      const flagged = fields.decision === 'approve' ? 0 : 1;
      db.prepare('UPDATE submissions SET status = ?, flagged = ?, reviewer_notes = ? WHERE id = ?').run(dec, flagged, String(fields.notes || 'Reviewed by admin'), Number(adminFlagMatch[1]));
      logAudit(currentUser.email, `admin.flagged_${fields.decision}`, `Submission:${adminFlagMatch[1]}`);
      return sendJson(res, 200, { ok: true });
    }

    const adminAppealMatch = pathname.match(/^\/api\/admin\/appeals\/(\d+)$/);
    if (adminAppealMatch && method === 'PATCH') {
      if (!requireRole(['admin'])) return;
      const { fields } = await readBody(req);
      db.prepare('UPDATE appeals SET status = ?, resolution_notes = ? WHERE id = ?').run(String(fields.status || 'resolved'), String(fields.notes || ''), Number(adminAppealMatch[1]));
      logAudit(currentUser.email, 'admin.appeal_resolved', `Appeal:${adminAppealMatch[1]}`);
      return sendJson(res, 200, { ok: true });
    }

    const adminCredToggle = pathname.match(/^\/api\/admin\/credentials\/([^/]+)\/toggle$/);
    if (adminCredToggle && method === 'POST') {
      if (!requireRole(['admin'])) return;
      const cred = db.prepare('SELECT * FROM credentials WHERE credential_id = ?').get(decodeURIComponent(adminCredToggle[1]));
      if (!cred) return errJson(res, 404, 'Credential not found.');
      const nextRev = cred.is_revoked ? 0 : 1;
      db.prepare('UPDATE credentials SET is_revoked = ?, revocation_reason = ? WHERE credential_id = ?').run(
        nextRev, nextRev ? 'Revoked by administrator' : '', cred.credential_id
      );
      logAudit(currentUser.email, nextRev ? 'credential.revoked' : 'credential.reinstated', cred.credential_id);
      return sendJson(res, 200, { ok: true });
    }

    return errJson(res, 404, `Endpoint not found: ${pathname}`);
  } catch (err) {
    console.error('[API Error]', err);
    return errJson(res, 500, err.message || 'Internal server error');
  }
}
