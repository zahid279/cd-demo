/**
 * SkillProof AI — Seeded Demo State & Local Persistence
 * Used transparently whenever the Django backend is offline or running in Demo Mode.
 * Never claims unverified scores are externally verified.
 */

import { DEFAULT_THRESHOLDS, STORAGE_KEYS } from './config.js';

export const DEMO_USERS = {
  learner: {
    id: 'usr-learner-01',
    full_name: 'Aarav Kulkarni',
    display_name: 'Aarav Kulkarni',
    email: 'aarav.demo@skillproof.ai',
    role: 'learner',
    onboarding_completed: true,
    education_level: 'Polytechnic / B.E. Final Year (Optional)',
    preferred_language: 'en',
    interested_role: 'Python Backend Developer',
    known_languages: ['Python', 'SQL', 'JavaScript'],
    learning_goals: 'Master Django REST APIs, clean algorithms, and ship production mini-projects.',
    self_declared_skills: ['HTML/CSS', 'Git', 'Docker Basics', 'JavaScript'],
    privacy: {
      is_public: true,
      share_with_recruiters: true,
      show_projects: true,
      show_assessments: true,
      show_credentials: true,
    },
    notifications: {
      assessment_results: true,
      roadmap_reminders: true,
      recruiter_views: true,
    },
  },
  recruiter: {
    id: 'usr-recruiter-01',
    full_name: 'Meera Nair',
    display_name: 'Meera Nair',
    email: 'meera.recruiter@skillproof.ai',
    role: 'recruiter',
    onboarding_completed: true,
    preferred_language: 'en',
    company_name: 'Kaveri Cloud Labs',
    company_role: 'Lead Technical Talent Partner',
    company_website: 'https://example.org/kaveri-cloud',
    company_location: 'Bengaluru, India',
  },
  admin: {
    id: 'usr-admin-01',
    full_name: 'Vikram Rao',
    display_name: 'Vikram Rao',
    email: 'admin@skillproof.ai',
    role: 'admin',
    onboarding_completed: true,
    preferred_language: 'en',
  },
};

export const INITIAL_DEMO_STATE = {
  thresholds: structuredClone(DEFAULT_THRESHOLDS),
  skillsCatalog: [
    { id: 'sk-py', name: 'Python Fundamentals', category: 'Programming', active: true },
    { id: 'sk-dsa', name: 'Arrays & Data Structures', category: 'Algorithms', active: true },
    { id: 'sk-dj', name: 'Django REST APIs', category: 'Backend', active: true },
    { id: 'sk-sql', name: 'SQL & Schema Design', category: 'Database', active: true },
    { id: 'sk-sys', name: 'Debugging & Root Cause Analysis', category: 'Engineering', active: true },
    { id: 'sk-comm', name: 'Technical Communication', category: 'Communication', active: true },
  ],
  jobRoles: [
    {
      id: 'role-py-dev',
      title: 'Python Backend Developer',
      description: 'Build reliable REST APIs, database models, and automated tests using Python and Django.',
      required_skills: [
        { name: 'Python Fundamentals', min_level: 'Working', min_score: 60 },
        { name: 'Arrays & Data Structures', min_level: 'Working', min_score: 55 },
        { name: 'Django REST APIs', min_level: 'Working', min_score: 65 },
        { name: 'SQL & Schema Design', min_level: 'Working', min_score: 60 },
        { name: 'Debugging & Root Cause Analysis', min_level: 'Working', min_score: 60 },
      ],
      source_type: 'sample_reference',
    },
    {
      id: 'role-fs-intern',
      title: 'Full-Stack Engineering Intern',
      description: 'Assist product teams with API endpoints, UI integration, and debugging workflows.',
      required_skills: [
        { name: 'Python Fundamentals', min_level: 'Working', min_score: 50 },
        { name: 'Arrays & Data Structures', min_level: 'Beginner', min_score: 35 },
        { name: 'Django REST APIs', min_level: 'Working', min_score: 50 },
        { name: 'Technical Communication', min_level: 'Working', min_score: 55 },
      ],
      source_type: 'sample_reference',
    },
    {
      id: 'role-qa-auto',
      title: 'Backend QA & Reliability Engineer',
      description: 'Diagnose latency bottlenecks, write reproducible test suites, and validate API contracts.',
      required_skills: [
        { name: 'Python Fundamentals', min_level: 'Working', min_score: 55 },
        { name: 'Debugging & Root Cause Analysis', min_level: 'Strong', min_score: 75 },
        { name: 'SQL & Schema Design', min_level: 'Working', min_score: 55 },
      ],
      source_type: 'sample_reference',
    },
  ],
  assessments: [
    {
      id: 'asm-py-101',
      category: 'coding',
      title: 'Deduplicate & Group API Log Events',
      skill_name: 'Python Fundamentals',
      difficulty: 'Working',
      time_estimate: '20 mins',
      instructions:
        'Write a Python function `summarize_errors(events)` that takes a list of `(service, status_code)` tuples and returns a dictionary mapping each service to the count of server errors (`status_code >= 500`). Omit services with zero 5xx errors.',
      instructions_kn:
        '`summarize_errors(events)` ಎಂಬ ಪೈಥಾನ್ ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ. ಇದು `(service, status_code)` ಟ್ಯೂಪಲ್‌ಗಳ ಪಟ್ಟಿಯನ್ನು ತೆಗೆದುಕೊಂಡು, ಪ್ರತಿ ಸೇವೆಗೆ 5xx ದೋಷಗಳ (`status_code >= 500`) ಎಣಿಕೆಯನ್ನು ನಿಘಂಟಿನ (dict) ರೂಪದಲ್ಲಿ ಹಿಂತಿರುಗಿಸಬೇಕು.',
      evaluation_criteria: [
        'Correctness on edge cases (empty list, non-5xx codes)',
        'Time & space efficiency O(n)',
        'Clean, readable Pythonic code',
      ],
      examples: [
        {
          input: "[('auth', 502), ('billing', 200), ('auth', 500), ('search', 404)]",
          output: "{'auth': 2}",
        },
        {
          input: "[('auth', 200), ('billing', 201)]",
          output: '{}',
        },
      ],
      constraints: [
        '0 <= len(events) <= 10,000',
        'Do not use external libraries; standard library only',
        'Executed in isolated sandbox (or Demo Rule Evaluator when sandbox is offline)',
      ],
      starter_code: `def summarize_errors(events):\n    """Return dict of {service: count} for status_code >= 500."""\n    counts = {}\n    for service, code in events:\n        if code >= 500:\n            counts[service] = counts.get(service, 0) + 1\n    return counts\n`,
      test_cases: [
        { name: 'Basic mixed statuses', input: "[('auth',502),('billing',200),('auth',500)]", expected: "{'auth': 2}" },
        { name: 'No 5xx errors', input: "[('auth',200),('api',404)]", expected: '{}' },
        { name: 'Empty input', input: '[]', expected: '{}' },
        { name: 'Multiple failing services', input: "[('db',503),('api',500),('db',504)]", expected: "{'db': 2, 'api': 1}" },
      ],
    },
    {
      id: 'asm-dsa-201',
      category: 'coding',
      title: 'Sliding Window Rate Limiter Check',
      skill_name: 'Arrays & Data Structures',
      difficulty: 'Strong',
      time_estimate: '30 mins',
      instructions:
        'Implement `allow_requests(timestamps, limit, window)` that returns a list of booleans indicating whether each sorted request timestamp (in seconds) should be allowed when at most `limit` requests are permitted in `[t - window + 1, t]`.',
      instructions_kn:
        'ನಿಗದಿತ `window` ಸಮಯದಲ್ಲಿ ಗರಿಷ್ಠ `limit` ವಿನಂತಿಗಳನ್ನು ಮಾತ್ರ ಅನುಮತಿಸುವ `allow_requests(timestamps, limit, window)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ.',
      evaluation_criteria: [
        'Accurate sliding window boundary handling',
        'Uses deque or two-pointer O(n) approach',
        'Handles burst timestamps accurately',
      ],
      examples: [
        { input: 'timestamps=[1, 2, 3, 4], limit=2, window=3', output: '[True, True, False, True]' },
      ],
      constraints: ['1 <= limit <= 1000', 'timestamps is non-decreasing'],
      starter_code: `from collections import deque\n\ndef allow_requests(timestamps, limit, window):\n    q = deque()\n    result = []\n    for t in timestamps:\n        while q and q[0] <= t - window:\n            q.popleft()\n        if len(q) < limit:\n            q.append(t)\n            result.append(True)\n        else:\n            result.append(False)\n    return result\n`,
      test_cases: [
        { name: 'Burst above limit', input: '[1,2,3,4], limit=2, window=3', expected: '[True, True, False, True]' },
        { name: 'All allowed', input: '[1,10,20], limit=1, window=5', expected: '[True, True, True]' },
      ],
    },
    {
      id: 'asm-case-101',
      category: 'case_study',
      title: 'Diagnose Slow Checkout API Under Peak Traffic',
      skill_name: 'Debugging & Root Cause Analysis',
      difficulty: 'Working',
      time_estimate: '25 mins',
      instructions:
        'An e-commerce Django endpoint `/api/orders/` jumped from 120ms to 4.8s p95 latency after adding order-item seller badges. Database CPU is at 94%, while web workers have spare RAM. Each order has ~15 items and renders `item.product.seller.name`.',
      instructions_kn:
        'ಆರ್ಡರ್ ಐಟಂ ಸೆಲ್ಲರ್ ಬ್ಯಾಡ್ಜ್‌ಗಳನ್ನು ಸೇರಿಸಿದ ನಂತರ Django `/api/orders/` API ವಿಳಂಬವು 120ms ನಿಂದ 4.8s ಗೆ ಏರಿದೆ. ಡೇಟಾಬೇಸ್ CPU 94% ತಲುಪಿದೆ. ಮೂಲ ಕಾರಣ ಮತ್ತು ಪರಿಹಾರವನ್ನು ವಿವರಿಸಿ.',
      evaluation_criteria: [
        'Identifies N+1 query root cause',
        'Proposes select_related / prefetch_related + indexing',
        'Considers caching / pagination trade-offs',
        'Clear verification plan using query profiling',
      ],
      rubric_keywords: ['n+1', 'select_related', 'prefetch_related', 'query', 'index', 'cache', 'pagination', 'explain'],
    },
    {
      id: 'asm-voice-101',
      category: 'voice',
      title: 'Explain REST Idempotency & Safe Retries',
      skill_name: 'Technical Communication',
      difficulty: 'Working',
      time_estimate: '5 mins',
      instructions:
        'In 60–120 seconds, explain to a junior teammate why `PUT` and `DELETE` are idempotent while `POST` is not, and how an idempotency key prevents duplicate payment charges during mobile network retries.',
      instructions_kn:
        '60–120 ಸೆಕೆಂಡುಗಳಲ್ಲಿ `PUT` ಮತ್ತು `DELETE` ಏಕೆ idempotent ಆಗಿವೆ ಮತ್ತು `POST` ಏಕೆ ಅಲ್ಲ, ಹಾಗೂ idempotency key ಹೇಗೆ ಡಬಲ್ ಪಾವತಿಯನ್ನು ತಡೆಯುತ್ತದೆ ಎಂಬುದನ್ನು ವಿವರಿಸಿ.',
      evaluation_criteria: [
        'Accurate definition of HTTP idempotency',
        'Practical example of duplicate POST payment risk',
        'Explains idempotency-key storage & replay behavior',
      ],
      rubric_keywords: ['idempotent', 'post', 'put', 'delete', 'retry', 'key', 'duplicate', 'payment'],
    },
    {
      id: 'asm-proj-101',
      category: 'mini_project',
      title: 'Build a Token-Authenticated Task & Webhook Tracker',
      skill_name: 'Django REST APIs',
      difficulty: 'Working',
      time_estimate: '2–3 hours',
      instructions:
        'Submit a working mini-project demonstrating REST API design, schema validation, and error handling. Include your architecture explanation, personal contribution, repository URL, and screenshots/supporting artifacts.',
      instructions_kn:
        'REST API ವಿನ್ಯಾಸ, ಸ್ಕೀಮಾ ಮೌಲ್ಯೀಕರಣ ಮತ್ತು ದೋಷ ನಿರ್ವಹಣೆಯನ್ನು ತೋರಿಸುವ ಮಿನಿ-ಪ್ರಾಜೆಕ್ಟ್ ಅನ್ನು ಸಲ್ಲಿಸಿ. ರೆಪೊಸಿಟರಿ ಲಿಂಕ್ ಮತ್ತು ಸ್ಕ್ರೀನ್‌ಶಾಟ್‌ಗಳನ್ನು ಸೇರಿಸಿ.',
      evaluation_criteria: [
        'Clear problem statement & personal engineering contribution',
        'Evidence of working code (public repo + screenshots/files)',
        'Security hygiene & API validation details',
      ],
    },
  ],
  attempts: [
    {
      id: 'att-1001',
      learner_id: 'usr-learner-01',
      assessment_id: 'asm-py-101',
      assessment_title: 'Deduplicate & Group API Log Events',
      category: 'coding',
      skill_name: 'Python Fundamentals',
      submitted_at: '2026-12-10T10:15:00Z',
      overall_score: 82,
      skill_level: 'Strong',
      evaluation_mode: 'rule_based_demo',
      verification_status: 'Demo Evaluator (Local Rubric)',
      flagged: false,
      criteria: {
        correctness: 88,
        logical_reasoning: 80,
        problem_solving: 82,
        code_quality: 80,
        explanation_quality: 78,
      },
      rubric_breakdown: [
        { criterion: 'Test Case Pass Rate', score: '4/4 passed', weight: '50%', notes: 'All public & edge-case tests passed.' },
        { criterion: 'Algorithmic Efficiency', score: '18/20', weight: '25%', notes: 'Single O(n) pass using dict.get().' },
        { criterion: 'Code Clarity & Docstring', score: '16/20', weight: '25%', notes: 'Readable naming and docstring present.' },
      ],
      strengths: ['Clean O(n) dictionary aggregation', 'Handled empty event lists gracefully'],
      weaknesses: ['Could validate unexpected tuple shapes or non-integer status codes'],
      next_steps: ['Attempt the Sliding Window Rate Limiter (Strong) challenge', 'Build Django REST serializer validation'],
    },
    {
      id: 'att-1002',
      learner_id: 'usr-learner-01',
      assessment_id: 'asm-case-101',
      assessment_title: 'Diagnose Slow Checkout API Under Peak Traffic',
      category: 'case_study',
      skill_name: 'Debugging & Root Cause Analysis',
      submitted_at: '2026-12-14T14:40:00Z',
      overall_score: 68,
      skill_level: 'Working',
      evaluation_mode: 'rule_based_demo',
      verification_status: 'Demo Rubric Evaluator',
      flagged: false,
      criteria: {
        correctness: 70,
        logical_reasoning: 72,
        problem_solving: 68,
        code_quality: null,
        explanation_quality: 64,
      },
      rubric_breakdown: [
        { criterion: 'Root Cause Identification', score: '22/25', weight: '30%', notes: 'Correctly spotted N+1 ORM queries.' },
        { criterion: 'Proposed Fix & Justification', score: '24/35', weight: '40%', notes: 'Mentioned select_related, missed composite DB index.' },
        { criterion: 'Verification Strategy', score: '22/40', weight: '30%', notes: 'Suggested timing logs; add EXPLAIN ANALYZE / django-debug-toolbar.' },
      ],
      strengths: ['Identified ORM N+1 query pattern from DB CPU symptom'],
      weaknesses: ['Missing pagination & SQL EXPLAIN verification metrics'],
      next_steps: ['Complete Week 5 SQL Indexing & Query Plans task'],
    },
    {
      id: 'att-1003',
      learner_id: 'usr-learner-01',
      assessment_id: 'asm-proj-101',
      assessment_title: 'Build a Token-Authenticated Task & Webhook Tracker',
      category: 'mini_project',
      skill_name: 'Django REST APIs',
      submitted_at: '2026-12-18T09:20:00Z',
      overall_score: 58,
      skill_level: 'Working',
      evaluation_mode: 'rule_based_demo',
      verification_status: 'Evidence Submitted (Pending Peer/Admin Verification)',
      flagged: false,
      criteria: {
        correctness: 60,
        logical_reasoning: 60,
        problem_solving: 58,
        code_quality: 56,
        explanation_quality: 56,
      },
      rubric_breakdown: [
        { criterion: 'Repository & Code Evidence', score: '20/35', weight: '35%', notes: 'Public repo link provided; add automated pytest suite.' },
        { criterion: 'Architecture & Contribution', score: '20/35', weight: '35%', notes: 'Clear endpoint breakdown and auth flow.' },
        { criterion: 'Security & Validation', score: '18/30', weight: '30%', notes: 'Uses token auth; add rate limiting & webhook HMAC verification.' },
      ],
      strengths: ['Clear REST resource structure and README setup'],
      weaknesses: ['Missing automated integration tests and webhook signature check'],
      next_steps: ['Add pytest API tests to project repository', 'Complete Week 4 Django DRF permissions module'],
    },
  ],
  scoreHistory: [
    { date: '2026-11-28', skill: 'Python Fundamentals', score: 42 },
    { date: '2026-12-03', skill: 'Arrays & Data Structures', score: 48 },
    { date: '2026-12-10', skill: 'Python Fundamentals', score: 82 },
    { date: '2026-12-14', skill: 'Debugging & Root Cause Analysis', score: 68 },
    { date: '2026-12-18', skill: 'Django REST APIs', score: 58 },
  ],
  roadmap: {
    target_role: 'Python Backend Developer',
    weeks: [
      {
        id: 'wk-1',
        week_number: 1,
        title: 'Python Fundamentals & Idiomatic Patterns',
        tasks: [
          {
            id: 'tsk-101',
            topic: 'Dictionaries, Sets, and Compositional Functions',
            objective: 'Write O(n) aggregation helpers without nested loops.',
            resources: [
              { label: 'Official Python Tutorial: Data Structures', url: 'https://docs.python.org/3/tutorial/datastructures.html' },
            ],
            practice_assignment: 'Complete "Deduplicate & Group API Log Events" coding challenge.',
            estimated_time: '2.5 hrs',
            expected_improvement: '+15 pts in Python Fundamentals',
            completed: true,
          },
          {
            id: 'tsk-102',
            topic: 'Exception Handling & Input Validation',
            objective: 'Guard functions against malformed inputs cleanly.',
            resources: [
              { label: 'Python Errors & Exceptions Docs', url: 'https://docs.python.org/3/tutorial/errors.html' },
            ],
            practice_assignment: 'Add custom ValueError checks to 3 helper scripts.',
            estimated_time: '1.5 hrs',
            expected_improvement: '+8 pts in Code Quality',
            completed: true,
          },
        ],
      },
      {
        id: 'wk-2',
        week_number: 2,
        title: 'Arrays, Strings & Sliding Window Algorithms',
        tasks: [
          {
            id: 'tsk-201',
            topic: 'Two-Pointer & Sliding Window Patterns',
            objective: 'Solve rate-limiting and substring problems in linear time.',
            resources: [
              { label: 'Collections.deque Reference', url: 'https://docs.python.org/3/library/collections.html#collections.deque' },
            ],
            practice_assignment: 'Solve "Sliding Window Rate Limiter Check" in Assessment Center.',
            estimated_time: '3 hrs',
            expected_improvement: '+18 pts in Arrays & Data Structures',
            completed: false,
          },
        ],
      },
      {
        id: 'wk-3',
        week_number: 3,
        title: 'Data Structures & Complexity Analysis',
        tasks: [
          {
            id: 'tsk-301',
            topic: 'Hash Maps, Heaps & Stacks in Backend Workflows',
            objective: 'Choose optimal structures for caching and priority queues.',
            resources: [
              { label: 'Python heapq Documentation', url: 'https://docs.python.org/3/library/heapq.html' },
            ],
            practice_assignment: 'Implement an LRU cache wrapper and benchmark 10k lookups.',
            estimated_time: '3.5 hrs',
            expected_improvement: '+12 pts in Problem Solving',
            completed: false,
          },
        ],
      },
      {
        id: 'wk-4',
        week_number: 4,
        title: 'Django Fundamentals & DRF Permissions',
        tasks: [
          {
            id: 'tsk-401',
            topic: 'DRF Serializers, ViewSets & Role Permissions',
            objective: 'Enforce strict object-level RBAC and validation.',
            resources: [
              { label: 'Django REST Framework Official Docs', url: 'https://www.django-rest-framework.org/' },
            ],
            practice_assignment: 'Refactor mini-project endpoints with custom BasePermission classes.',
            estimated_time: '4 hrs',
            expected_improvement: '+16 pts in Django REST APIs',
            completed: false,
          },
        ],
      },
      {
        id: 'wk-5',
        week_number: 5,
        title: 'SQL, Indexing & Query Profiling',
        tasks: [
          {
            id: 'tsk-501',
            topic: 'Eliminating N+1 Queries & Using EXPLAIN ANALYZE',
            objective: 'Optimize relational joins and composite indexes.',
            resources: [
              { label: 'Django QuerySet Optimization Guide', url: 'https://docs.djangoproject.com/en/stable/topics/db/optimization/' },
            ],
            practice_assignment: 'Profile a 3-table join and reduce query count from 40+ to 2.',
            estimated_time: '3 hrs',
            expected_improvement: '+14 pts in SQL & Debugging',
            completed: false,
          },
        ],
      },
      {
        id: 'wk-6',
        week_number: 6,
        title: 'Practical Capstone Mini-Project',
        tasks: [
          {
            id: 'tsk-601',
            topic: 'Ship Tested API + Documentation + Evidence',
            objective: 'Deploy or run a documented project with >=80% test pass rate.',
            resources: [
              { label: 'Pytest Getting Started', url: 'https://docs.pytest.org/en/stable/' },
            ],
            practice_assignment: 'Update and resubmit your Mini-Project with automated tests.',
            estimated_time: '5 hrs',
            expected_improvement: 'Qualify for Strong Django REST Credential',
            completed: false,
          },
        ],
      },
    ],
  },
  projects: [
    {
      id: 'prj-01',
      title: 'Token-Authenticated Task & Webhook Tracker',
      description: 'Django REST service for scheduling webhook deliveries with exponential retry tracking and API token auth.',
      contribution: 'Designed PostgreSQL/SQLite schema, implemented DRF serializers, and built retry worker logic.',
      repo_url: 'https://github.com/aarav-demo/webhook-tracker',
      evidence_files: ['architecture-diagram.png', 'pytest-report.txt'],
      submitted_at: '2026-12-18',
    },
  ],
  credentials: [
    {
      id: 'SP-2026-PY-8F3A1C',
      learner_id: 'usr-learner-01',
      learner_identifier: 'Aarav Kulkarni (usr-learner-01)',
      skill_name: 'Python Fundamentals',
      skill_level: 'Strong',
      score: 82,
      assessment_reference: 'att-1001 • Deduplicate & Group API Log Events',
      issue_date: '2026-12-10',
      expires_at: '2027-12-10',
      status: 'valid',
      algorithm: 'HMAC-SHA256 (Demo Signing Key)',
      signature: 'pending-init',
    },
    {
      id: 'SP-2026-DBG-4B92E0',
      learner_id: 'usr-learner-01',
      learner_identifier: 'Aarav Kulkarni (usr-learner-01)',
      skill_name: 'Debugging & Root Cause Analysis',
      skill_level: 'Working',
      score: 68,
      assessment_reference: 'att-1002 • Diagnose Slow Checkout API',
      issue_date: '2026-12-14',
      expires_at: '2027-12-14',
      status: 'valid',
      algorithm: 'HMAC-SHA256 (Demo Signing Key)',
      signature: 'pending-init',
    },
  ],
  // Sample external shared candidates for Recruiter Discovery (no college/caste/gender ranking fields!)
  candidates: [
    {
      id: 'usr-learner-01',
      display_name: 'Aarav Kulkarni',
      target_role: 'Python Backend Developer',
      overall_score: 71,
      skills: [
        { name: 'Python Fundamentals', score: 82, level: 'Strong' },
        { name: 'Debugging & Root Cause Analysis', score: 68, level: 'Working' },
        { name: 'Django REST APIs', score: 58, level: 'Working' },
      ],
      credentials_count: 2,
      projects_count: 1,
      github_url: 'https://github.com/aarav-demo',
      evidence_summary: '4/4 Python log-aggregation tests passed; N+1 root-cause writeup; DRF webhook tracker repo.',
      shared_with_recruiters: true,
    },
    {
      id: 'usr-cand-02',
      display_name: 'Divya Shetty',
      target_role: 'Python Backend Developer',
      overall_score: 86,
      skills: [
        { name: 'Python Fundamentals', score: 90, level: 'Strong' },
        { name: 'Arrays & Data Structures', score: 84, level: 'Strong' },
        { name: 'SQL & Schema Design', score: 85, level: 'Strong' },
        { name: 'Django REST APIs', score: 83, level: 'Strong' },
      ],
      credentials_count: 4,
      projects_count: 3,
      github_url: 'https://github.com/divya-shetty-demo',
      evidence_summary: 'Sliding-window rate limiter O(n) verified; SQL composite index benchmark; 3 tested DRF services.',
      shared_with_recruiters: true,
    },
    {
      id: 'usr-cand-03',
      display_name: 'Rohan Deshmukh',
      target_role: 'Backend QA & Reliability Engineer',
      overall_score: 78,
      skills: [
        { name: 'Debugging & Root Cause Analysis', score: 88, level: 'Strong' },
        { name: 'Python Fundamentals', score: 74, level: 'Working' },
        { name: 'Technical Communication', score: 79, level: 'Strong' },
      ],
      credentials_count: 2,
      projects_count: 2,
      github_url: 'https://github.com/rohan-d-demo',
      evidence_summary: 'Detailed latency RCA case study with EXPLAIN ANALYZE; voice explanation scored 79/100.',
      shared_with_recruiters: true,
    },
    {
      id: 'usr-cand-04',
      display_name: 'Ananya Gowda',
      target_role: 'Full-Stack Engineering Intern',
      overall_score: 64,
      skills: [
        { name: 'Python Fundamentals', score: 66, level: 'Working' },
        { name: 'Django REST APIs', score: 62, level: 'Working' },
        { name: 'Technical Communication', score: 65, level: 'Working' },
      ],
      credentials_count: 1,
      projects_count: 1,
      github_url: 'https://github.com/ananya-g-demo',
      evidence_summary: 'Completed Python deduplication challenge and REST idempotency voice walkthrough.',
      shared_with_recruiters: true,
    },
  ],
  savedCandidateIds: ['usr-cand-02'],
  adminUsers: [
    { id: 'usr-learner-01', name: 'Aarav Kulkarni', email: 'aarav.demo@skillproof.ai', role: 'learner', status: 'active', assessments: 3 },
    { id: 'usr-cand-02', name: 'Divya Shetty', email: 'divya.demo@skillproof.ai', role: 'learner', status: 'active', assessments: 6 },
    { id: 'usr-recruiter-01', name: 'Meera Nair', email: 'meera.recruiter@skillproof.ai', role: 'recruiter', status: 'active', company: 'Kaveri Cloud Labs' },
    { id: 'usr-recruiter-02', name: 'Karthik Menon', email: 'karthik@malnadtech.example', role: 'recruiter', status: 'pending', company: 'Malnad Systems' },
  ],
  flaggedSubmissions: [
    {
      id: 'flg-501',
      attempt_id: 'att-9902',
      learner_name: 'Demo Candidate #19',
      assessment_title: 'Sliding Window Rate Limiter Check',
      reason: 'Identical AST structure pasted in 6 seconds without intermediate runs',
      score: 92,
      status: 'pending_review',
    },
  ],
};

export function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_STATE);
    if (!raw) {
      const cloned = structuredClone(INITIAL_DEMO_STATE);
      saveDemoState(cloned);
      return cloned;
    }
    return JSON.parse(raw);
  } catch {
    const cloned = structuredClone(INITIAL_DEMO_STATE);
    saveDemoState(cloned);
    return cloned;
  }
}

export function saveDemoState(state) {
  localStorage.setItem(STORAGE_KEYS.DEMO_STATE, JSON.stringify(state));
}

export function resetDemoState() {
  const cloned = structuredClone(INITIAL_DEMO_STATE);
  saveDemoState(cloned);
  return cloned;
}
