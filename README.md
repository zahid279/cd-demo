# SkillProof AI — Headless Backend (Django REST API)

SkillProof AI is a skill-verification, explainable assessment, skill-gap analysis, learning roadmap, verifiable credential, and recruiter discovery backend built with **Django 6 + Django REST Framework**.

> **Frontend separation:** This repository implements the complete headless REST backend, cryptographic verification engine, AI evaluation layer, OpenAPI/Swagger documentation, and Django Admin. A separate SPA frontend (React/Vite/Next.js) connects over HTTP/JSON using HTTP-only JWT cookies and CSRF protection — see [`API_CONTRACT.md`](API_CONTRACT.md).

---

## Core Journey Supported

`PRACTICAL ABILITY -> ASSESSMENT -> EVIDENCE -> SKILL GAP -> LEARNING ROADMAP -> IMPROVEMENT -> VERIFIED CREDENTIAL -> RECRUITER DISCOVERY`

---

## Technology Stack

- **Python 3.14+** / **Django 6.1** / **Django REST Framework 3.18**
- **Authentication:** HTTP-only JWT cookies (`PyJWT`) + server-side refresh token revocation + Django CSRF protection
- **CORS & OpenAPI:** `django-cors-headers` + `drf-spectacular` (Swagger UI & ReDoc)
- **Cryptography:** Ed25519 asymmetric signing & tamper detection via `cryptography`
- **Database:** SQLite for local MVP (PostgreSQL-ready via `.env`)
- **AI Engine:** Pluggable Gemini REST API / OpenAI-compatible REST API with automatic deterministic rule-based fallback (`demo_rule_based`)

---

## Architecture (10 Django Applications)

```
.
├── manage.py
├── requirements.txt
├── .env.example
├── API_CONTRACT.md          # Frontend integration guide
├── config/                  # Settings, root URLs, exception handler, pagination
├── accounts/                # Custom email User, RefreshTokenRecord, AuditLog, JWT cookie auth
├── skills/                  # Skill catalog, append-only SkillResult history, growth analytics
├── jobs/                    # JobRole, JobRequiredSkill, prioritized skill-gap analysis
├── learners/                # LearnerProfile, Project portfolio, dashboard & shared portfolio
├── recruiters/              # RecruiterProfile, SavedCandidate, privacy-safe candidate search
├── ai_engine/               # Rubric eval, adaptive difficulty, roadmap plan, EN/KN feedback
├── assessments/             # Assessment, Question, Submission, AssessmentResult, Appeal, code runner, similarity
├── roadmaps/                # LearningResource, Roadmap, RoadmapTask, progress tracking
├── credentials/             # Ed25519 Credential generation, signing, verification, revocation
└── analytics/               # Admin overview, CRUD endpoints, flagged review, audit logs, test suite
```

---

## Local Setup & Installation

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Configure environment variables
cp .env.example .env
# Edit DJANGO_SECRET_KEY (and optional AI/signing keys)

# 3. Apply database migrations
python manage.py migrate

# 4. Seed realistic fictional demo data (safe to run multiple times)
python manage.py seed_demo_data

# 5. Start the API server
python manage.py runserver
```

Once running:
- **Health Check:** http://127.0.0.1:8000/api/health/
- **Swagger UI:** http://127.0.0.1:8000/api/docs/
- **ReDoc:** http://127.0.0.1:8000/api/redoc/
- **OpenAPI Schema:** http://127.0.0.1:8000/api/schema/
- **Django Admin:** http://127.0.0.1:8000/admin/

---

## Environment Variables

See [`.env.example`](.env.example) for all options:
- `DJANGO_SECRET_KEY`: Secret key for Django & JWT signing.
- `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS`: Comma-separated SPA origins (default pre-allows `localhost:3000` and `localhost:5173`).
- `JWT_COOKIE_SECURE`: Set `True` in HTTPS production.
- `DB_ENGINE`: `sqlite` (default) or `postgresql` (with `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`).
- `AI_PROVIDER`: `fallback` (default), `gemini`, or `openai_compatible`.
- `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`: Live AI credentials (optional).
- `CREDENTIAL_SIGNING_PRIVATE_KEY`: Base64-encoded Ed25519 PKCS8 PEM private key. Never expose to frontend! If blank in local dev, a persistent dev key is generated in `.keys/` (gitignored, outside static/media roots).
- `CODE_EXEC_TIMEOUT_SECONDS`: Timeout for deterministic Python coding evaluation subprocess (default `3`).

---

## Demo Accounts (Fictional Data)

All seeded demo accounts use password: **`DemoPassword123!`**

| Role | Email | Notes |
|---|---|---|
| Admin | `admin@skillproof.demo` | Full platform & moderation access |
| Recruiter | `recruiter1@skillproof.demo` | Deccan Cloud Labs (Demo) — has 1 saved candidate |
| Recruiter | `recruiter2@skillproof.demo` | Kaveri Digital Systems (Demo) |
| Learner | `aarav@skillproof.demo` | Public portfolio, Python Developer, growth 62→86, credential |
| Learner | `divya@skillproof.demo` | Public portfolio, Kannada (`kn`), extra-time accommodation, credential |
| Learner | `rohan@skillproof.demo` | Recruiters-only visibility, Full-Stack Developer, credential |
| Learner | `meera@skillproof.demo` | Recruiters-only visibility, Data Analyst, credential |
| Learner | `karthik@skillproof.demo` | **Private** profile (excluded from recruiter search & public portfolio) |

Seeded dataset includes **10 skills**, **5 job roles**, **10 coding challenges** (with visible + hidden test cases), **5 case studies**, configurable rubrics, **15 free learning resources**, historical multi-attempt growth data, roadmaps, portfolio projects, and **4 Ed25519-signed demo credentials**.

---

## AI Configuration & Fallback Transparency

- When `AI_PROVIDER=fallback` (or `AI_API_KEY` is blank), evaluations and roadmaps run deterministically via the rule-based engine and explicitly label responses with `evaluation_mode: "demo_rule_based"`.
- For coding challenges, **correctness is always scored deterministically** against hidden and visible test cases — never guessed by an LLM.
- The evaluator explicitly **never penalizes accent, grammar, fluency, or typing speed** when those are not the assessed skill.
- To enable live Gemini grading:
  ```env
  AI_PROVIDER=gemini
  AI_API_KEY=your-gemini-api-key
  AI_MODEL=gemini-2.5-flash
  ```
- To enable an OpenAI-compatible provider:
  ```env
  AI_PROVIDER=openai_compatible
  AI_API_KEY=your-api-key
  AI_MODEL=gpt-4o-mini
  AI_BASE_URL=https://api.openai.com/v1
  ```

---

## Security, Fairness & Anti-Cheating

- **No tokens in browser storage:** HTTP-only JWT cookies + CSRF protection + refresh token rotation & server-side revocation.
- **Role safety:** Self-registration rejects `role: "admin"` with `400 Validation Error`; strict DRF role permissions protect learner, recruiter, and admin routes.
- **Privacy enforcement:** Private profiles (`profile_visibility="private"`) never appear in recruiter search and return `403` on detail/portfolio endpoints. Candidate emails are excluded from recruiter search/detail payloads.
- **Hidden test protection:** `expected_answer`, `expected_concepts`, and hidden `test_cases` are never serialized to learners.
- **Non-punitive similarity detection:** High textual similarity sets `similarity_flag=true` and queues the submission for human review — never auto-accusing or disqualifying learners.
- **Appeals & accommodations:** Learners can file appeals and configure extra-time accessibility accommodations honored automatically when starting assessments.
- **Transactions:** Registration, assessment submission/scoring/SkillResult snapshot, credential issuance, credential revocation, and roadmap generation run inside `transaction.atomic()`.

---

## Running Tests

```bash
python manage.py check
python manage.py test --verbosity=2
```

Test coverage includes: registration/login/refresh/logout, duplicate emails, invalid credentials, role escalation protection, permission restrictions, hidden test secrecy, sandbox import blocking, offline draft & idempotent sync, multi-attempt history preservation, similarity flagging + human review + appeal resolution, skill-gap analysis, roadmap generation & task progress, Ed25519 signing/valid/tampered/revoked verification, recruiter search/filters/privacy, and the full end-to-end learner journey.

---

## Limitations & Production Roadmap

1. **Code Execution Sandbox:** Local MVP uses static AST validation + isolated `python -I -S` subprocess with timeout. For untrusted multi-tenant internet deployments, migrate `assessments/code_runner.py` to ephemeral container sandboxing (Docker / gVisor / Firecracker) with strict memory/CPU cgroups and zero network access.
2. **Scoring Thresholds:** `Beginner (0–39)`, `Working (40–74)`, `Strong (75–100)` are initial MVP baselines for learning guidance — not industry-certified standards.
3. **Database & Caching:** Switch to PostgreSQL (`DB_ENGINE=postgresql`), Redis caching/throttling, and managed secret storage (Vault/KMS/HSM) for `CREDENTIAL_SIGNING_PRIVATE_KEY` in production.
4. **Rule-Based Fallback:** Demo mode provides explainable deterministic feedback when no live AI key is attached; enable Gemini or OpenAI-compatible evaluation for nuanced semantic grading of open-ended case studies.
5. **Multilingual Depth:** Core instructions, feedback, and roadmap summaries support English (`en`) and Kannada (`kn`). Additional regional languages and human-translated resource catalogs can be added iteratively.
