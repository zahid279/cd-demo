# SkillProof AI — Frontend API Contract

This backend is a **headless Django REST API** built for a separate SPA frontend (React, Vite, Next.js, etc.).

- **Base URL (dev):** `http://127.0.0.1:8000`
- **Interactive Swagger UI:** `http://127.0.0.1:8000/api/docs/`
- **ReDoc:** `http://127.0.0.1:8000/api/redoc/`
- **OpenAPI 3 JSON/YAML Schema:** `http://127.0.0.1:8000/api/schema/`

---

## 1. Authentication (HTTP-Only JWT Cookies + CSRF)

Tokens are **never** returned in JSON bodies and must **never** be stored in `localStorage`.
Instead, the server sets two `HttpOnly` cookies:
- `skillproof_access` (short-lived access JWT, default 30m)
- `skillproof_refresh` (rotating refresh JWT, default 7d, server-revoked on logout)

### Required Fetch Setup (SPA)

1. Always send cookies: `credentials: "include"` (Axios: `withCredentials: true`).
2. Call `GET /api/auth/csrf/` on app bootstrap to receive the `csrftoken` cookie (and `{ csrfToken }`).
3. Include `X-CSRFToken: <csrftoken>` on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
4. CORS pre-allows `http://localhost:3000`, `http://127.0.0.1:3000`, `http://localhost:5173`, `http://127.0.0.1:5173`. Add more origins in `.env` via `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS`.

```js
// Minimal helper for frontend API calls
let csrfToken = "";

export async function ensureCsrf() {
  const res = await fetch("http://127.0.0.1:8000/api/auth/csrf/", {
    credentials: "include",
  });
  const data = await res.json();
  csrfToken = data.csrfToken;
  return csrfToken;
}

export async function apiFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    if (!csrfToken) await ensureCsrf();
    headers["X-CSRFToken"] = csrfToken;
  }
  const res = await fetch(`http://127.0.0.1:8000${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request Error", detail: res.statusText, fields: {} }));
    throw { status: res.status, ...err };
  }
  return res.status === 204 ? null : res.json();
}
```

### Session Refresh Flow
If any authenticated call returns `401`:
1. Call `POST /api/auth/refresh/` (with `credentials: "include"` and `X-CSRFToken`).
2. If `200`, retry the original request once.
3. If `401`, redirect to `/login`.

---

## 2. Response & Error Formats

### Standard Error Shape
Every non-2xx response returns:
```json
{
  "error": "Validation Error",
  "detail": "Please review the highlighted fields.",
  "fields": {
    "email": ["An account with this email already exists."]
  }
}
```

### Standard Pagination Shape
List endpoints return:
```json
{
  "count": 15,
  "next": "http://127.0.0.1:8000/api/assessments/?page=2",
  "previous": null,
  "results": [ ... ]
}
```
Query parameters: `?page=1&page_size=20` (max `100`).

---

## 3. Low-Connectivity & Offline Sync Contract

- Store **only non-sensitive assessment draft text/code** in `localStorage` or IndexedDB (never tokens/passwords).
- Sync drafts to the backend via `POST /api/submissions/draft/`.
- Fetch incomplete drafts on reconnect via `GET /api/submissions/drafts/`.
- Generate a unique `client_request_id` (e.g. `crypto.randomUUID()`) per submission attempt. If a request times out and retries, the server deduplicates safely and returns `200` with `"duplicate_sync": true` instead of double-scoring!

---

## 4. Multilingual (`en` / `kn`) & Transparency Badges

- Supported languages: `"en"` (English) and `"kn"` (Kannada).
- Assessments include `instructions` / `instructions_kn` and `question_text` / `question_text_kn`.
- Results include `feedback` / `feedback_kn`.
- Roadmaps include `summary` / `summary_kn` and `description` / `description_kn`.
- Always display a transparent badge when:
  - `evaluation_mode === "demo_rule_based"` (rule-based fallback used because no live AI API key is configured)
  - `is_demo === true` (fictional demo account/credential)
- Clearly note that `Beginner (0-39)`, `Working (40-74)`, and `Strong (75-100)` are MVP rubric baselines, not industry-certified standards.

---

## 5. Endpoint Index

### Public & System
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health/` | None | API readiness, active `ai_mode`, supported languages |
| GET | `/api/skill-catalog/` | None | All platform skills (`?category=&q=`) |
| GET | `/api/jobs/` | None | All job roles with required skill levels & weights |
| GET | `/api/jobs/{id}/` | None | Single job role detail |
| GET | `/api/resources/` | None | Free learning resources (`?skill=&level=&language=`) |
| GET | `/api/verify/{credential_id}/` | None | Public Ed25519 verification (`valid`, `tampered`, `revoked`, `not_found`) |
| GET | `/api/credentials/public-key/` | None | Export public Ed25519 PEM key (never private key) |
| GET | `/api/portfolio/{user_id}/` | Conditional | Shared portfolio (respects `profile_visibility`) |

### Authentication
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/auth/csrf/` | None | Set `csrftoken` cookie & return `{csrfToken}` |
| POST | `/api/auth/register/` | None | Register learner/recruiter (`role: "admin"` rejected with `400`) |
| POST | `/api/auth/login/` | None | Login & set HTTP-only JWT cookies |
| POST | `/api/auth/refresh/` | Refresh cookie | Rotate JWT access & refresh cookies |
| POST | `/api/auth/logout/` | Cookie | Revoke refresh JWT & clear cookies |
| GET | `/api/auth/me/` | Auth | Current user summary |

### Learner & Portfolio
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET / PUT / PATCH | `/api/profile/` | Learner | View/update profile, language, career goal, visibility, accommodations |
| GET | `/api/dashboard/` | Learner | Live DB stats, skills, recent results, gap preview, roadmap progress |
| GET | `/api/skills/` | Learner | Demonstrated skills with full historical growth arrays |
| GET | `/api/skill-gap/?job_role_id={id}` | Auth | Matching, missing, improve skills + prioritized resources |
| GET / POST | `/api/projects/` | Learner | List/create portfolio projects (`multipart/form-data` if uploading `evidence_file`) |
| GET / PUT / PATCH / DELETE | `/api/projects/{id}/` | Learner | Manage own portfolio project |

### Assessments, Fairness & Appeals
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/assessments/?skill=&difficulty=&type=` | Auth | List active assessments |
| POST | `/api/assessments/start/` | Learner | Adaptive difficulty + randomized equivalent challenge + extra-time accommodations |
| GET | `/api/assessments/{id}/` | Auth | Assessment detail (hidden tests & expected answers stripped!) |
| POST | `/api/submissions/draft/` | Learner | Save incomplete draft |
| GET | `/api/submissions/drafts/` | Learner | List incomplete drafts |
| POST | `/api/submissions/` | Learner | Idempotent submit + deterministic tests + rubric eval |
| GET | `/api/submissions/{id}/result/` | Owner / Recruiter* / Admin | Explainable rubric breakdown & feedback |
| GET | `/api/assessment-history/` | Learner | Paginated immutable attempt history |
| GET / POST | `/api/appeals/` | Learner | Submit or track fairness appeals |

*Recruiters can view results only when learner's `profile_visibility` is `public` or `recruiters`.

### Roadmaps
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| POST | `/api/roadmap/generate/` | Learner | Generate weekly roadmap from skill-gap analysis |
| GET | `/api/roadmap/?history=true` | Auth | Latest roadmap (or all history) + progress stats |
| PATCH | `/api/roadmap/tasks/{id}/` | Learner | Body: `{"completed": true}` |

### Credentials
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/credentials/` | Auth | List own credentials (all for admin) |
| POST | `/api/credentials/issue/` | Learner | Issue signed credential from evidence (`{"skill_id": 1}`) |
| GET | `/api/credentials/{id}/` | Owner / Recruiter / Admin | Credential metadata, payload, signature (DB id or `SP-...`) |
| POST | `/api/credentials/{id}/revoke/` | Owner / Admin | Revoke credential (`{"reason": "..."}`) |

### Recruiter
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET / PUT / PATCH | `/api/recruiter/profile/` | Recruiter | Manage company profile |
| GET | `/api/recruiter/candidates/?q=&skill=&min_level=&min_score=&language=` | Recruiter / Admin | Search discoverable candidates (private profiles & emails excluded!) |
| GET | `/api/recruiter/candidates/{learner_id}/` | Recruiter / Admin | Detailed candidate evidence, projects, credentials |
| GET / POST | `/api/recruiter/saved-candidates/` | Recruiter | List or bookmark suitable candidates |
| DELETE | `/api/recruiter/saved-candidates/{learner_id}/` | Recruiter | Remove bookmark |

### Admin
| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/admin/overview/` | Admin | Platform metrics & level distribution |
| GET / PATCH | `/api/admin/users/` & `/{id}/` | Admin | Manage user roles/active status |
| CRUD | `/api/admin/skills/` & `/{id}/` | Admin | Manage skills |
| CRUD | `/api/admin/job-roles/` & `/{id}/` | Admin | Manage job roles & requirements |
| CRUD | `/api/admin/assessments/` & `/{id}/` | Admin | Manage assessments & rubrics |
| CRUD | `/api/admin/questions/` & `/{id}/` | Admin | Manage questions, expected answers & hidden tests |
| GET | `/api/admin/flagged-submissions/` | Admin | Queue of similarity-flagged submissions |
| PATCH | `/api/admin/flagged-submissions/{id}/review/` | Admin | `decision`: `approve` / `under_review` / `require_reassessment` |
| GET | `/api/admin/appeals/` | Admin | All learner appeals |
| PATCH | `/api/admin/appeals/{id}/resolve/` | Admin | Resolve appeal with audit log |
| GET | `/api/admin/audit-logs/` | Admin | Immutable audit trail |
