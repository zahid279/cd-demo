# SkillProof AI — Frontend-to-Backend API Contract

This document defines the REST API contract expected by `frontend/js/config.js` and `frontend/js/api.js`.
The frontend defaults to `http://127.0.0.1:8000/api/` (configurable in the browser via `localStorage.getItem('skillproof_api_base')` or the Settings/Login banner) and supports **both**:
1. **JWT / Token Auth** (`Authorization: Bearer <access_token>` or `Token <token>`), and
2. **Django Session + CSRF** (`credentials: 'include'` + `X-CSRFToken` header from `csrftoken` cookie).

When the backend is unreachable or returns network errors, the frontend automatically enters a clearly labelled **Demo Mode** backed by `frontend/js/demo-data.js` and `localStorage`.

---

## 1. Authentication & Onboarding

| Method | Endpoint | Purpose | Request Body / Params | Expected Response (`200`/`201`) |
|---|---|---|---|---|
| `GET` | `/api/health/` | Connectivity check | — | `{ "status": "ok", "ai_enabled": true, "execution_sandbox": true, "stt_enabled": false }` |
| `GET` | `/api/auth/csrf/` | Set CSRF cookie (optional for session auth) | — | `{ "detail": "CSRF cookie set" }` |
| `POST` | `/api/auth/register/` | Register Learner or Recruiter | `{ "full_name", "email", "password", "confirm_password", "role": "learner" \| "recruiter", "accepted_terms": true }` | `{ "user": {...}, "access": "...", "refresh": "..." }` |
| `POST` | `/api/auth/login/` | Authenticate user | `{ "email", "password", "remember_me": true }` | `{ "user": { "id", "full_name", "email", "role", "onboarding_completed", "preferred_language" }, "access": "...", "refresh": "..." }` |
| `POST` | `/api/auth/logout/` | End session / blacklist token | `{ "refresh": "..." }` | `{ "detail": "Logged out" }` |
| `POST` | `/api/auth/password-reset/` | Request password reset | `{ "email" }` | `{ "detail": "If an account exists, reset instructions were sent." }` |
| `POST` | `/api/auth/change-password/` | Change current password | `{ "current_password", "new_password", "confirm_password" }` | `{ "detail": "Password updated" }` |
| `GET/PATCH` | `/api/learner/onboarding/` | Save/update onboarding profile | `{ "display_name", "education_level", "current_skills": [], "interested_role", "known_languages": [], "preferred_language": "en" \| "kn", "learning_goals", "skipped_optional": false }` | Updated learner profile JSON |

---

## 2. Learner Dashboard, Skill Analysis & Roadmap

| Method | Endpoint | Purpose | Expected Response |
|---|---|---|---|
| `GET` | `/api/learner/dashboard/` | Aggregated stats, charts, recent activity, recommendations | `{ "overall_score", "assessments_completed", "skills_demonstrated_count", "roadmap_progress_pct", "credentials_count", "recommended_challenge": {...}, "recommended_roles": [...], "recent_activity": [...], "charts": { "skill_progress": {...}, "skill_distribution": {...}, "learning_progress": {...} } }` |
| `GET` | `/api/learner/skills/` | Demonstrated vs self-declared skills & history | `{ "thresholds": { "beginner": [0,39], "working": [40,74], "strong": [75,100] }, "demonstrated_skills": [...], "self_declared_skills": [...], "score_history": [...], "strengths": [...], "improvement_areas": [...] }` |
| `GET` | `/api/learner/roadmap/` | Weekly personalized learning roadmap | `{ "target_role", "progress_pct", "weeks": [{ "id", "week_number", "title", "tasks": [{ "id", "topic", "objective", "resources": [{"label","url"}], "practice_assignment", "estimated_time", "expected_improvement", "completed": bool }] }] }` |
| `PATCH` | `/api/learner/roadmap/tasks/{id}/` | Toggle task completion | Request `{ "completed": true }` -> returns updated task & `progress_pct` |

---

## 3. Adaptive Assessment Engine & Submissions

| Method | Endpoint | Purpose | Request / Response |
|---|---|---|---|
| `GET` | `/api/assessments/` | List assessments (`?category=coding\|case_study\|voice\|mini_project&skill=...`) | `{ "adaptive_recommendation": {...}, "thresholds": {...}, "assessments": [...] }` |
| `GET` | `/api/assessments/{id}/` | Full assessment detail + test cases / rubric | Assessment object |
| `POST` | `/api/assessments/{id}/run/` | Run Python code against public test cases (isolated sandbox) | `{ "language": "python", "code": "..." }` -> `{ "sandbox_mode": "isolated" \| "demo", "results": [{ "name", "passed", "expected", "actual", "stderr" }] }` |
| `POST` | `/api/assessments/{id}/submit/` | Submit Coding, Case Study, Voice (`multipart/form-data`), or Mini Project (`multipart/form-data`) | Returns `{ "attempt_id", "result": { ... } }` |
| `GET` | `/api/attempts/{attempt_id}/` | Detailed Assessment Result (Page 8) | `{ "id", "assessment_title", "category", "skill_name", "overall_score", "skill_level", "criteria": { "correctness", "logical_reasoning", "problem_solving", "code_quality", "explanation_quality" }, "rubric_breakdown": [...], "strengths": [...], "weaknesses": [...], "next_steps": [...], "evaluation_mode": "ai" \| "rule_based_demo", "verification_status": "..." }` |

---

## 4. Portfolio, Credentials & Public Verification

| Method | Endpoint | Purpose |
|---|---|---|
| `GET/PATCH` | `/api/learner/portfolio/` | Learner's portfolio & privacy visibility toggles (`show_projects`, `show_assessments`, `show_credentials`, `is_public`) |
| `GET` | `/api/portfolios/public/{username_or_id}/` | Public/Recruiter-shared view respecting privacy controls |
| `GET` | `/api/credentials/` | List learner's earned digital credentials |
| `GET` | `/api/credentials/verify/{credential_id}/` | Public verification endpoint -> `{ "credential_id", "status": "valid" \| "revoked" \| "invalid" \| "expired", "learner_identifier", "skill_name", "skill_level", "assessment_reference", "issue_date", "expires_at", "verification_url", "signature", "algorithm", "payload_hash" }` |

---

## 5. Job & Internship Explorer

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/jobs/` | Sample job roles with required skills, matching skills, missing skills, readiness %, recommended tasks, and `source_type: "sample_reference"` |

---

## 6. Recruiter Portal (RBAC: `recruiter`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET/PATCH` | `/api/recruiter/profile/` | Company profile |
| `GET` | `/api/recruiter/candidates/` | Search shared candidates (`?skill=&level=&role=`) ranked strictly by demonstrated abilities/evidence |
| `POST/DELETE` | `/api/recruiter/saved-candidates/{learner_id}/` | Save / unsave candidate |

---

## 7. Admin Portal (RBAC: `admin`)

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/admin/analytics/` | Platform analytics & summary metrics |
| `GET/PATCH` | `/api/admin/users/` | Manage learners & recruiters (activate/suspend/role) |
| `GET/POST/PATCH/DELETE` | `/api/admin/skills/` | Manage skills catalog |
| `GET/POST/PATCH/DELETE` | `/api/admin/roles/` | Manage job roles & required skills |
| `GET/POST/PATCH/DELETE` | `/api/admin/assessments/` | Create/edit assessment questions & rubrics (including configurable skill-level thresholds) |
| `GET/PATCH` | `/api/admin/submissions/` | Monitor submissions & review flagged assessments |
| `GET/PATCH` | `/api/admin/credentials/` | Revoke / reinstate credentials |

---

## 8. Settings

| Method | Endpoint | Purpose |
|---|---|---|
| `GET/PATCH` | `/api/settings/` | Update profile, `preferred_language` (`en`/`kn`), privacy controls, public profile toggle, notification preferences |
