/**
 * ProofCraft — Native SQLite Database Layer (Node 24 `node:sqlite`)
 * PostgreSQL-compatible relational schema with automatic idempotent demo seeding.
 */

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KEY_ID,
  canonicalize,
  hashPassword,
  signCredentialPayload,
} from './security.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
export const UPLOADS_DIR = path.resolve(__dirname, '..', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(path.join(DATA_DIR, 'proofcraft.db'));
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('learner', 'recruiter', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      education_level TEXT DEFAULT '',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      interested_role_id INTEGER,
      known_languages_json TEXT NOT NULL DEFAULT '[]',
      self_declared_skills_json TEXT NOT NULL DEFAULT '[]',
      learning_goals TEXT DEFAULT '',
      github_url TEXT DEFAULT '',
      profile_visibility TEXT NOT NULL DEFAULT 'public' CHECK(profile_visibility IN ('public', 'recruiters', 'private')),
      privacy_json TEXT NOT NULL DEFAULT '{"show_assessments":true,"show_projects":true,"show_credentials":true}',
      notifications_json TEXT NOT NULL DEFAULT '{"assessment_results":true,"roadmap_reminders":true}',
      extra_time_percent INTEGER NOT NULL DEFAULT 0,
      company_name TEXT DEFAULT '',
      company_role TEXT DEFAULT '',
      company_location TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS job_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'sample_reference'
    );

    CREATE TABLE IF NOT EXISTS job_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_role_id INTEGER NOT NULL REFERENCES job_roles(id) ON DELETE CASCADE,
      skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      min_level TEXT NOT NULL,
      min_score INTEGER NOT NULL,
      weight INTEGER NOT NULL DEFAULT 25
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL CHECK(category IN ('coding', 'case_study', 'voice', 'mini_project')),
      title TEXT NOT NULL,
      skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Working', 'Strong')),
      time_estimate TEXT NOT NULL,
      instructions TEXT NOT NULL,
      instructions_kn TEXT DEFAULT '',
      criteria_json TEXT NOT NULL DEFAULT '[]',
      examples_json TEXT NOT NULL DEFAULT '[]',
      constraints_json TEXT NOT NULL DEFAULT '[]',
      starter_code TEXT DEFAULT '',
      test_cases_json TEXT NOT NULL DEFAULT '[]',
      rubric_keywords_json TEXT NOT NULL DEFAULT '[]',
      rubric_weights_json TEXT NOT NULL DEFAULT '{"correctness":40,"reasoning":25,"efficiency":20,"explanation":15}',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
      attempt_number INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'evaluated',
      submitted_code TEXT DEFAULT '',
      submitted_answer TEXT DEFAULT '',
      audio_url TEXT DEFAULT '',
      language_used TEXT NOT NULL DEFAULT 'en',
      overall_score INTEGER NOT NULL,
      skill_level TEXT NOT NULL,
      criteria_json TEXT NOT NULL,
      rubric_breakdown_json TEXT NOT NULL,
      strengths_json TEXT NOT NULL,
      weaknesses_json TEXT NOT NULL,
      next_steps_json TEXT NOT NULL,
      evaluation_mode TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      feedback TEXT DEFAULT '',
      feedback_kn TEXT DEFAULT '',
      flagged INTEGER NOT NULL DEFAULT 0,
      flag_reason TEXT DEFAULT '',
      similarity_score REAL NOT NULL DEFAULT 0,
      reviewer_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      score INTEGER NOT NULL,
      level TEXT NOT NULL,
      submission_id INTEGER,
      evidence_ref TEXT NOT NULL,
      recorded_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      contribution TEXT DEFAULT '',
      repository_url TEXT DEFAULT '',
      evidence_file_url TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roadmaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      job_role_id INTEGER REFERENCES job_roles(id),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      summary_kn TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roadmap_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      roadmap_id INTEGER NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
      week_number INTEGER NOT NULL,
      skill_name TEXT NOT NULL,
      topic TEXT NOT NULL,
      objective TEXT NOT NULL,
      resource_label TEXT NOT NULL,
      resource_url TEXT NOT NULL,
      practice_assignment TEXT NOT NULL,
      estimated_time TEXT NOT NULL,
      expected_improvement TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS credentials (
      credential_id TEXT PRIMARY KEY,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
      skill_level TEXT NOT NULL,
      score INTEGER NOT NULL,
      assessment_reference TEXT NOT NULL,
      issue_date TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      signing_key_id TEXT NOT NULL,
      signed_payload_json TEXT NOT NULL,
      canonical_payload TEXT NOT NULL,
      signature TEXT NOT NULL,
      is_revoked INTEGER NOT NULL DEFAULT 0,
      revocation_reason TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS saved_candidates (
      recruiter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (recruiter_id, learner_id)
    );

    CREATE TABLE IF NOT EXISTS appeals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
      learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      resolution_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_email TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const subCols = db.prepare('PRAGMA table_info(submissions)').all().map((c) => c.name);
  if (!subCols.includes('similarity_score')) {
    db.exec('ALTER TABLE submissions ADD COLUMN similarity_score REAL NOT NULL DEFAULT 0;');
  }
}

export function getThresholds() {
  const row = db.prepare('SELECT value_json FROM app_config WHERE key = ?').get('thresholds');
  if (row) return JSON.parse(row.value_json);
  return {
    beginner: { min: 0, max: 39, label: 'Beginner' },
    working: { min: 40, max: 74, label: 'Working' },
    strong: { min: 75, max: 100, label: 'Strong' },
  };
}

export function computeLevel(score, thresholds = null) {
  const t = thresholds || getThresholds();
  const s = Number(score) || 0;
  if (s >= (t.strong?.min ?? 75)) return 'Strong';
  if (s >= (t.working?.min ?? 40)) return 'Working';
  return 'Beginner';
}

export function logAudit(userEmail, action, target) {
  db.prepare('INSERT INTO audit_logs (user_email, action, target, created_at) VALUES (?, ?, ?, ?)').run(
    userEmail || 'system',
    action,
    target,
    new Date().toISOString()
  );
}

export function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) AS cnt FROM users').get().cnt;
  if (userCount > 0) return;

  db.prepare('INSERT OR REPLACE INTO app_config (key, value_json) VALUES (?, ?)').run(
    'thresholds',
    JSON.stringify({
      beginner: { min: 0, max: 39, label: 'Beginner' },
      working: { min: 40, max: 74, label: 'Working' },
      strong: { min: 75, max: 100, label: 'Strong' },
    })
  );

  // Skills
  const insSkill = db.prepare('INSERT INTO skills (name, category, description) VALUES (?, ?, ?)');
  const skillData = [
    ['Python Fundamentals', 'Programming', 'Core Python syntax, collections, error handling, and O(n) aggregation.'],
    ['Arrays & Data Structures', 'Algorithms', 'Sliding window, deque, hash maps, and complexity analysis.'],
    ['Django & REST APIs', 'Backend', 'REST architecture, idempotency, authentication, and validation.'],
    ['SQL & Schema Design', 'Database', 'Relational queries, composite indexing, and EXPLAIN plans.'],
    ['Debugging & Root Cause Analysis', 'Engineering', 'Latency diagnostics, N+1 query fixes, and unit testing.'],
    ['Technical Communication', 'Communication', 'Explaining system trade-offs and architecture clearly.'],
  ];
  for (const s of skillData) insSkill.run(...s);

  // Job Roles + Requirements
  const insRole = db.prepare('INSERT INTO job_roles (title, description) VALUES (?, ?)');
  insRole.run('Python Backend Developer', 'Build reliable REST APIs, relational schemas, and automated test suites.');
  insRole.run('Full-Stack Engineering Intern', 'Collaborate on modern web UIs, REST endpoints, and bug fixes.');
  insRole.run('Backend QA & Reliability Engineer', 'Diagnose latency bottlenecks, optimize SQL, and verify API contracts.');

  const insReq = db.prepare('INSERT INTO job_requirements (job_role_id, skill_id, min_level, min_score, weight) VALUES (?, ?, ?, ?, ?)');
  // Role 1
  insReq.run(1, 1, 'Strong', 75, 25);
  insReq.run(1, 2, 'Working', 55, 20);
  insReq.run(1, 3, 'Working', 65, 25);
  insReq.run(1, 4, 'Working', 60, 15);
  insReq.run(1, 5, 'Working', 60, 15);
  // Role 2
  insReq.run(2, 1, 'Working', 50, 35);
  insReq.run(2, 3, 'Working', 50, 35);
  insReq.run(2, 6, 'Working', 55, 30);
  // Role 3
  insReq.run(3, 5, 'Strong', 75, 40);
  insReq.run(3, 4, 'Working', 60, 35);
  insReq.run(3, 1, 'Working', 55, 25);

  // Users (password: DemoPassword123!)
  const pw = hashPassword('DemoPassword123!');
  const insUser = db.prepare(`
    INSERT INTO users (
      email, password_hash, full_name, display_name, role, onboarding_completed,
      education_level, preferred_language, interested_role_id, known_languages_json,
      self_declared_skills_json, learning_goals, github_url, profile_visibility,
      company_name, company_role, company_location, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insUser.run(
    'aarav@proofcraft.demo', pw, 'Aarav Kulkarni', 'Aarav Kulkarni', 'learner', 1,
    'Polytechnic / Diploma', 'en', 1, JSON.stringify(['Python', 'SQL', 'JavaScript']),
    JSON.stringify(['Git', 'HTML/CSS', 'Docker Basics']),
    'Master backend REST APIs, database indexing, and ship verified engineering projects.',
    'https://github.com/aarav-demo', 'public', '', '', '', 1, '2026-11-20T08:00:00Z'
  );
  insUser.run(
    'divya@proofcraft.demo', pw, 'Divya Shetty', 'Divya Shetty', 'learner', 1,
    'B.E. Computer Science', 'kn', 1, JSON.stringify(['Python', 'SQL']),
    JSON.stringify(['Linux', 'Nginx']),
    'Build scalable APIs and sliding-window rate limiters.',
    'https://github.com/divya-demo', 'public', '', '', '', 1, '2026-11-22T09:00:00Z'
  );
  insUser.run(
    'rohan@proofcraft.demo', pw, 'Rohan Deshmukh', 'Rohan Deshmukh', 'learner', 1,
    'Self-Taught Developer', 'en', 3, JSON.stringify(['Python', 'SQL']),
    JSON.stringify(['Pytest', 'Postman']),
    'Specialize in backend reliability, query tuning, and diagnostics.',
    'https://github.com/rohan-demo', 'recruiters', '', '', '', 1, '2026-11-25T10:00:00Z'
  );
  insUser.run(
    'karthik@proofcraft.demo', pw, 'Karthik Rao', 'Karthik Rao', 'learner', 1,
    'Career Switcher', 'en', 2, JSON.stringify(['JavaScript']),
    JSON.stringify(['HTML']),
    'Practicing foundational challenges privately.',
    '', 'private', '', '', '', 1, '2026-11-28T11:00:00Z'
  );
  insUser.run(
    'recruiter1@proofcraft.demo', pw, 'Meera Nair', 'Meera Nair', 'recruiter', 1,
    '', 'en', null, '[]', '[]', '', '', 'public',
    'Deccan Cloud Labs (Demo)', 'Lead Technical Talent Partner', 'Bengaluru, India', 1, '2026-11-18T08:00:00Z'
  );
  insUser.run(
    'admin@proofcraft.demo', pw, 'Vikram Rao', 'Vikram Rao', 'admin', 1,
    '', 'en', null, '[]', '[]', '', '', 'public',
    '', '', '', 1, '2026-11-15T08:00:00Z'
  );

  // Assessments (all 4 categories + all 3 difficulty levels for adaptive engine)
  const insAsm = db.prepare(`
    INSERT INTO assessments (
      category, title, skill_id, difficulty, time_estimate, instructions, instructions_kn,
      criteria_json, examples_json, constraints_json, starter_code, test_cases_json, rubric_keywords_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insAsm.run(
    'coding', 'Sum & Filter Positive API Metrics', 1, 'Beginner', '15 mins',
    'Write a Python function `sum_valid_latencies(values)` that sums all integers >= 0 in `values` and ignores negative sentinel errors.',
    '`values` ಪಟ್ಟಿಯಲ್ಲಿರುವ 0 ಅಥವಾ ಅದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಪೂರ್ಣಾಂಕಗಳನ್ನು ಮಾತ್ರ ಕೂಡಿಸುವ `sum_valid_latencies(values)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ.',
    JSON.stringify(['Handles empty lists and negative values', 'Clean single-pass Python loop', 'Readable code']),
    JSON.stringify([{ input: '[120, -1, 80, 0]', output: '200' }, { input: '[-5, -2]', output: '0' }]),
    JSON.stringify(['0 <= len(values) <= 10,000', 'Standard library only']),
    'def sum_valid_latencies(values):\n    """Return sum of non-negative integers in values."""\n    return sum(v for v in values if v >= 0)\n',
    JSON.stringify([
      { name: 'Mixed positives & sentinels', fn: 'sum_valid_latencies', args: [[120, -1, 80, 0]], expected: 200, hidden: false },
      { name: 'All negative values', fn: 'sum_valid_latencies', args: [[-5, -2]], expected: 0, hidden: false },
      { name: 'Empty input', fn: 'sum_valid_latencies', args: [[]], expected: 0, hidden: true },
    ]),
    '[]'
  );

  insAsm.run(
    'coding', 'Deduplicate & Group API Log Events', 1, 'Working', '20 mins',
    'Write a Python function `summarize_errors(events)` taking a list of `[service, status_code]` pairs and returning `{service: count}` for server errors (`status_code >= 500`). Omit services with zero 5xx errors.',
    '`summarize_errors(events)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ. `status_code >= 500` ಇರುವ ಸೇವೆಗಳ ದೋಷಗಳ ಎಣಿಕೆಯನ್ನು ಡಿಕ್ಷನರಿಯಾಗಿ ಹಿಂತಿರುಗಿಸಿ.',
    JSON.stringify(['Edge case correctness (empty list, non-5xx)', 'O(n) single-pass efficiency', 'Clean Pythonic code']),
    JSON.stringify([{ input: "[['auth', 502], ['billing', 200], ['auth', 500]]", output: "{'auth': 2}" }, { input: "[['auth', 200]]", output: '{}' }]),
    JSON.stringify(['0 <= len(events) <= 10,000', 'Executed in isolated Python sandbox']),
    'def summarize_errors(events):\n    """Return {service: count} for status_code >= 500."""\n    counts = {}\n    for service, code in events:\n        if code >= 500:\n            counts[service] = counts.get(service, 0) + 1\n    return counts\n',
    JSON.stringify([
      { name: 'Mixed status codes', fn: 'summarize_errors', args: [[['auth', 502], ['billing', 200], ['auth', 500]]], expected: { auth: 2 }, hidden: false },
      { name: 'No 5xx errors', fn: 'summarize_errors', args: [[['auth', 200], ['api', 404]]], expected: {}, hidden: false },
      { name: 'Empty input', fn: 'summarize_errors', args: [[]], expected: {}, hidden: true },
      { name: 'Multiple failing services', fn: 'summarize_errors', args: [[['db', 503], ['api', 500], ['db', 504]]], expected: { db: 2, api: 1 }, hidden: true },
    ]),
    '[]'
  );

  insAsm.run(
    'coding', 'Sliding Window Rate Limiter Check', 2, 'Strong', '30 mins',
    'Implement `allow_requests(timestamps, limit, window)` returning booleans indicating whether each sorted request timestamp (seconds) is allowed when at most `limit` requests fit in `[t - window + 1, t]`.',
    'ನಿಗದಿತ `window` ಸಮಯದಲ್ಲಿ ಗರಿಷ್ಠ `limit` ವಿನಂತಿಗಳನ್ನು ಮಾತ್ರ ಅನುಮತಿಸುವ `allow_requests(timestamps, limit, window)` ಬರೆಯಿರಿ.',
    JSON.stringify(['Accurate sliding window boundary check', 'O(n) using collections.deque', 'Handles burst traffic']),
    JSON.stringify([{ input: 'timestamps=[1, 2, 3, 4], limit=2, window=3', output: '[True, True, False, True]' }]),
    JSON.stringify(['1 <= limit <= 1000', 'timestamps is non-decreasing']),
    'from collections import deque\n\ndef allow_requests(timestamps, limit, window):\n    q = deque()\n    out = []\n    for t in timestamps:\n        while q and q[0] <= t - window:\n            q.popleft()\n        if len(q) < limit:\n            q.append(t)\n            out.append(True)\n        else:\n            out.append(False)\n    return out\n',
    JSON.stringify([
      { name: 'Burst above limit', fn: 'allow_requests', args: [[1, 2, 3, 4], 2, 3], expected: [true, true, false, true], hidden: false },
      { name: 'All requests allowed', fn: 'allow_requests', args: [[1, 10, 20], 1, 5], expected: [true, true, true], hidden: false },
      { name: 'Same-second burst', fn: 'allow_requests', args: [[1, 1, 1, 1], 2, 2], expected: [true, true, false, false], hidden: true },
    ]),
    '[]'
  );

  insAsm.run(
    'case_study', 'Diagnose Slow Checkout API Under Peak Traffic', 5, 'Working', '25 mins',
    'An orders endpoint `/api/orders/` jumped from 120ms to 4.8s p95 latency after adding `item.product.seller.name` (~15 items/order). DB CPU hit 94% while web workers have spare RAM. Identify root cause, diagnostics, fix, and verification.',
    'ಸೆಲ್ಲರ್ ಹೆಸರು ಸೇರಿಸಿದ ನಂತರ `/api/orders/` API ವಿಳಂಬ 4.8s ಗೆ ಏರಿದೆ ಮತ್ತು DB CPU 94% ಇದೆ. ಮೂಲ ಕಾರಣ ಮತ್ತು ಪರಿಹಾರ ವಿವರಿಸಿ.',
    JSON.stringify(['Identifies N+1 query root cause', 'Proposes eager loading / JOIN + indexing', 'Discusses pagination / cache trade-offs', 'Includes verification plan via EXPLAIN']),
    '[]', '[]', '', '[]',
    JSON.stringify(['n+1', 'select_related', 'prefetch_related', 'join', 'query', 'index', 'explain', 'cache', 'pagination'])
  );

  insAsm.run(
    'case_study', 'Design Composite B-Tree Index for Analytics Table', 4, 'Beginner', '20 mins',
    'A 5M-row `submissions` table executes `WHERE learner_id = ? AND status = "evaluated" ORDER BY created_at DESC LIMIT 20` using full table scans. Design the optimal composite index and justify column ordering.',
    '5M ಸಾಲುಗಳಿರುವ `submissions` ಟೇಬಲ್‌ನಲ್ಲಿ `WHERE learner_id = ? AND status = ? ORDER BY created_at DESC` ವೇಗಗೊಳಿಸಲು ಸೂಕ್ತ index ವಿವರಿಸಿ.',
    JSON.stringify(['Correct column order (learner_id, status, created_at)', 'Explains equality vs sort columns', 'Uses EXPLAIN verification']),
    '[]', '[]', '', '[]',
    JSON.stringify(['index', 'composite', 'learner_id', 'status', 'created_at', 'explain', 'scan', 'b-tree'])
  );

  insAsm.run(
    'voice', 'Explain REST Idempotency & Safe Payment Retries', 6, 'Working', '5 mins',
    'In 60–120 seconds, explain why `PUT` and `DELETE` are idempotent while `POST` is not, and how an `Idempotency-Key` prevents duplicate charges on unstable mobile networks. Accent and fluency are never penalized.',
    '60–120 ಸೆಕೆಂಡುಗಳಲ್ಲಿ `PUT` ಮತ್ತು `DELETE` ಏಕೆ idempotent ಆಗಿವೆ ಮತ್ತು `Idempotency-Key` ಹೇಗೆ ಡಬಲ್ ಪಾವತಿಯನ್ನು ತಡೆಯುತ್ತದೆ ಎಂದು ವಿವರಿಸಿ.',
    JSON.stringify(['Accurate HTTP idempotency definition', 'Concrete duplicate POST risk example', 'Atomic key storage & replay behavior']),
    '[]', '[]', '', '[]',
    JSON.stringify(['idempotent', 'post', 'put', 'delete', 'retry', 'key', 'duplicate', 'payment', 'atomic'])
  );

  insAsm.run(
    'mini_project', 'Submit Token-Authenticated Service Mini-Project', 3, 'Working', '2–3 hours',
    'Submit practical evidence of a working API or engineering mini-project: architecture description, your personal contribution, repository link, and screenshots/test logs. Note: an uploaded certificate alone is never proof of practical ability.',
    'ರೆಪೊಸಿಟರಿ ಲಿಂಕ್, ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಕೊಡುಗೆ, ಆರ್ಕಿಟೆಕ್ಚರ್ ವಿವರಣೆ ಮತ್ತು ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳೊಂದಿಗೆ ಮಿನಿ-ಪ್ರಾಜೆಕ್ಟ್ ಸಲ್ಲಿಸಿ.',
    JSON.stringify(['Clear problem & personal engineering contribution', 'Verifiable public repository URL', 'Testing, validation & security evidence']),
    '[]', '[]', '', '[]',
    JSON.stringify(['api', 'auth', 'database', 'test', 'validation', 'error', 'endpoint', 'schema'])
  );

  // Seed Submissions + History for Aarav (id=1) & Flagged for Rohan (id=3)
  const insSub = db.prepare(`
    INSERT INTO submissions (
      learner_id, assessment_id, attempt_number, status, submitted_code, submitted_answer,
      overall_score, skill_level, criteria_json, rubric_breakdown_json, strengths_json,
      weaknesses_json, next_steps_json, evaluation_mode, verification_status, feedback,
      feedback_kn, flagged, flag_reason, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insSub.run(
    1, 2, 1, 'evaluated',
    'def summarize_errors(events):\n    counts = {}\n    for service, code in events:\n        if code >= 500:\n            counts[service] = counts.get(service, 0) + 1\n    return counts\n',
    'Single-pass O(n) dictionary count.',
    84, 'Strong',
    JSON.stringify({ correctness: 100, logical_reasoning: 80, problem_solving: 82, code_quality: 80, explanation_quality: 74 }),
    JSON.stringify([
      { criterion: 'Test Case Pass Rate', score: '4/4 passed', weight: '40%', notes: 'All public & hidden Python test cases passed.' },
      { criterion: 'Reasoning & Complexity', score: '80/100', weight: '25%', notes: 'O(n) linear dictionary pass.' },
      { criterion: 'Code Quality', score: '80/100', weight: '20%', notes: 'Clean naming and docstring.' },
      { criterion: 'Explanation', score: '74/100', weight: '15%', notes: 'Concise complexity summary.' },
    ]),
    JSON.stringify(['Passed 4/4 isolated Python test cases', 'Single-pass O(n) aggregation']),
    JSON.stringify(['Add explicit type/tuple validation if untrusted event shapes arrive']),
    JSON.stringify(['Attempt Sliding Window Rate Limiter (Strong)', 'Check SQL & Debugging roadmap tasks']),
    'rule_based_demo', 'Isolated Python Runner + Deterministic Rubric',
    'Strong O(n) implementation passing all public and hidden test cases.',
    'ಎಲ್ಲಾ 4 ಪರೀಕ್ಷಾ ಪ್ರಕರಣಗಳು ಉತ್ತೀರ್ಣವಾಗಿವೆ.',
    0, '', '2026-12-10T10:15:00Z'
  );

  insSub.run(
    1, 4, 1, 'evaluated', '',
    'Root cause is N+1 ORM queries when fetching item.product.seller.name. Use eager loading / JOINs and verify with EXPLAIN.',
    68, 'Working',
    JSON.stringify({ correctness: 70, logical_reasoning: 72, problem_solving: 68, code_quality: null, explanation_quality: 64 }),
    JSON.stringify([
      { criterion: 'Root Cause Identification', score: '72/100', weight: '40%', notes: 'Correctly spotted N+1 query pattern.' },
      { criterion: 'Diagnostic & Fix Depth', score: '68/100', weight: '30%', notes: 'Suggested eager loading and EXPLAIN.' },
      { criterion: 'Trade-offs & Explanation', score: '64/100', weight: '30%', notes: 'Add pagination & caching trade-offs for Strong (75+).' },
    ]),
    JSON.stringify(['Identified ORM N+1 bottleneck from 94% DB CPU symptom']),
    JSON.stringify(['Include pagination and composite index verification metrics']),
    JSON.stringify(['Complete Week 2 SQL Indexing & Profiling task']),
    'rule_based_demo', 'Rule-Based Rubric Evaluator (No Paid API Key Needed)',
    'Solid root-cause analysis. Add pagination and cache invalidation trade-offs to reach Strong.',
    'ಉತ್ತಮ ಮೂಲ ಕಾರಣ ಗುರುತಿಸುವಿಕೆ; pagination ವಿವರ ಸೇರಿಸಿ.',
    0, '', '2026-12-14T14:30:00Z'
  );

  insSub.run(
    3, 4, 1, 'flagged', '',
    'N+1 query bottleneck solved with select_related and composite index.',
    72, 'Working',
    JSON.stringify({ correctness: 74, logical_reasoning: 72, problem_solving: 70, code_quality: null, explanation_quality: 70 }),
    JSON.stringify([{ criterion: 'Rubric Match', score: '72/100', weight: '100%', notes: 'Queued for non-punitive similarity review.' }]),
    JSON.stringify(['Identified N+1 and indexing']),
    JSON.stringify(['Pending human review']),
    JSON.stringify(['Await reviewer confirmation']),
    'rule_based_demo', 'Flagged for Human Review (Non-Punitive)',
    'High textual overlap detected with another cohort submission; pending routine human review.',
    'ಮಾನವ ಪರಿಶೀಲನೆಗೆ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.',
    1, '87% textual overlap with cohort submission (non-punitive review)', '2026-12-16T09:10:00Z'
  );

  // Skill History
  const insHist = db.prepare('INSERT INTO skill_history (learner_id, skill_id, score, level, submission_id, evidence_ref, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insHist.run(1, 1, 56, 'Working', null, 'Initial Baseline', '2026-11-28T09:00:00Z');
  insHist.run(1, 1, 84, 'Strong', 1, 'Attempt #1 • Deduplicate & Group API Log Events', '2026-12-10T10:15:00Z');
  insHist.run(1, 5, 68, 'Working', 2, 'Attempt #2 • Diagnose Slow Checkout API', '2026-12-14T14:30:00Z');
  insHist.run(1, 3, 76, 'Strong', null, 'Verified REST Idempotency Walkthrough', '2026-12-15T11:20:00Z');
  // Divya (id=2)
  insHist.run(2, 1, 90, 'Strong', null, 'Python Rate Limiter Challenge', '2026-12-11T09:00:00Z');
  insHist.run(2, 2, 86, 'Strong', null, 'Sliding Window Deque Solution', '2026-12-12T09:00:00Z');
  insHist.run(2, 4, 84, 'Strong', null, 'Composite B-Tree Index Design', '2026-12-13T09:00:00Z');
  // Rohan (id=3)
  insHist.run(3, 5, 88, 'Strong', null, 'Latency RCA Case Study', '2026-12-13T09:00:00Z');
  insHist.run(3, 4, 78, 'Strong', null, 'Query Plan Tuning', '2026-12-14T09:00:00Z');

  // Seed Project
  db.prepare('INSERT INTO projects (learner_id, title, description, contribution, repository_url, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    1,
    'Token-Authenticated Webhook & Task Tracker',
    'REST service for scheduling webhook deliveries with exponential retry tracking and SQLite persistence.',
    'Designed relational schema, implemented auth cookies, and wrote automated integration tests.',
    'https://github.com/aarav-demo/webhook-tracker',
    '2026-12-14T16:00:00Z'
  );

  // Seed Roadmap
  db.prepare('INSERT INTO roadmaps (learner_id, job_role_id, title, summary, summary_kn, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
    1, 1, 'Python Backend Developer Roadmap',
    'Personalized 6-week roadmap closing gaps in Data Structures, SQL Indexing, and Debugging.',
    'Data Structures, SQL ಮತ್ತು Debugging ಕೌಶಲ್ಯ ಅಂತರಗಳನ್ನು ತುಂಬಲು 6-ವಾರಗಳ ಕಲಿಕಾ ಮಾರ್ಗಸೂಚಿ.',
    '2026-12-15T12:00:00Z'
  );
  const insTask = db.prepare(`
    INSERT INTO roadmap_tasks (
      roadmap_id, week_number, skill_name, topic, objective, resource_label,
      resource_url, practice_assignment, estimated_time, expected_improvement, completed
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insTask.run(1, 1, 'Python Fundamentals', 'Dictionaries, Sets & O(n) Aggregation', 'Eliminate nested loops using hash maps.', 'Official Python Data Structures Docs', 'https://docs.python.org/3/tutorial/datastructures.html', 'Complete Deduplicate API Log Events challenge.', '2 hrs', '+15 pts in Python', 1);
  insTask.run(1, 2, 'Arrays & Data Structures', 'Two-Pointer & Sliding Window Patterns', 'Implement linear-time rate limiters with deque.', 'Python collections.deque Docs', 'https://docs.python.org/3/library/collections.html#collections.deque', 'Solve Sliding Window Rate Limiter Check.', '3 hrs', '+18 pts in Data Structures', 0);
  insTask.run(1, 3, 'Debugging & Root Cause Analysis', 'Eliminating N+1 Queries & Query Profiling', 'Diagnose ORM bottlenecks using EXPLAIN.', 'SQL EXPLAIN Optimization Guide', 'https://www.postgresql.org/docs/current/using-explain.html', 'Profile a 3-table join and reduce query count.', '2.5 hrs', '+12 pts in Debugging', 0);
  insTask.run(1, 4, 'Django & REST APIs', 'Idempotency Keys & Safe Retries', 'Prevent duplicate charges on network retries.', 'MDN Idempotent HTTP Methods', 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent', 'Record REST Idempotency voice walkthrough.', '2 hrs', '+10 pts in REST APIs', 0);
  insTask.run(1, 5, 'SQL & Schema Design', 'Composite B-Tree Indexes & Sort Columns', 'Order equality and ORDER BY columns properly.', 'Use The Index, Luke', 'https://use-the-index-luke.com/', 'Optimize 5M-row submissions query case study.', '2.5 hrs', '+14 pts in SQL', 0);
  insTask.run(1, 6, 'Django & REST APIs', 'Practical Capstone Mini-Project', 'Ship tested API with repository & evidence.', 'Pytest Getting Started', 'https://docs.pytest.org/en/stable/', 'Submit Mini-Project with test logs.', '4 hrs', 'Qualify for Strong Backend Credential', 0);

  // Seed Ed25519 Signed Credentials
  const insCred = db.prepare(`
    INSERT INTO credentials (
      credential_id, learner_id, skill_id, skill_level, score, assessment_reference,
      issue_date, expires_at, algorithm, signing_key_id, signed_payload_json,
      canonical_payload, signature, is_revoked, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const seedCred = (cid, learnerId, learnerName, skillId, skillName, score, ref, issueDate) => {
    const level = computeLevel(score);
    const expiresAt = '2027-12-31';
    const payload = {
      credential_id: cid,
      issuer: 'ProofCraft',
      key_id: KEY_ID,
      algorithm: 'Ed25519',
      learner_identifier: `${learnerName} (ID-${learnerId})`,
      skill_name: skillName,
      skill_level: level,
      score,
      assessment_reference: ref,
      issue_date: issueDate,
      expires_at: expiresAt,
      verification_url: `/verify.html?id=${cid}`,
    };
    const canon = canonicalize(payload);
    const sig = signCredentialPayload(canon);
    insCred.run(cid, learnerId, skillId, level, score, ref, issueDate, expiresAt, 'Ed25519', KEY_ID, JSON.stringify(payload), canon, sig, 0, 1);
  };

  seedCred('PC-2026-PY-8F3A1C', 1, 'Aarav Kulkarni', 1, 'Python Fundamentals', 84, 'Submission #1 • Deduplicate & Group API Log Events', '2026-12-10');
  seedCred('PC-2026-API-4B92E0', 1, 'Aarav Kulkarni', 3, 'Django & REST APIs', 76, 'REST Idempotency Walkthrough', '2026-12-15');
  seedCred('PC-2026-DBG-7C11D9', 1, 'Aarav Kulkarni', 5, 'Debugging & Root Cause Analysis', 68, 'Submission #2 • Slow Checkout API RCA', '2026-12-14');

  db.prepare('INSERT INTO saved_candidates (recruiter_id, learner_id, created_at) VALUES (?, ?, ?)').run(5, 2, '2026-12-16T10:00:00Z');
  logAudit('system', 'system.seeded', 'SQLite Demo Dataset');
}

initSchema();
seedIfEmpty();
