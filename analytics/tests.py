"""Comprehensive automated test suite for SkillProof AI headless REST backend."""
from django.conf import settings
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from accounts.models import AuditLog, User, UserRole
from assessments.models import (
    AppealStatus,
    Assessment,
    AssessmentType,
    DifficultyLevel,
    Question,
    QuestionType,
    Submission,
    SubmissionStatus,
)
from credentials.models import Credential
from credentials.services import get_public_key_pem
from jobs.models import JobRequiredSkill, JobRole
from learners.models import LearnerProfile, ProfileVisibility
from recruiters.models import RecruiterProfile
from roadmaps.models import LearningResource
from skills.models import Skill, SkillLevel, SkillResult


class SkillProofBaseTestCase(APITestCase):
    """Shared fixtures for API tests."""

    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.python_skill = Skill.objects.create(
            skill_name="Python", category="Programming", description="Core Python"
        )
        self.sql_skill = Skill.objects.create(
            skill_name="SQL", category="Databases", description="Relational SQL"
        )
        self.django_skill = Skill.objects.create(
            skill_name="Django", category="Backend", description="Django & DRF"
        )
        self.role = JobRole.objects.create(
            title="Python Developer", description="Backend Python engineer"
        )
        JobRequiredSkill.objects.create(
            job_role=self.role, skill=self.python_skill, required_level=SkillLevel.STRONG, importance_weight=5
        )
        JobRequiredSkill.objects.create(
            job_role=self.role, skill=self.sql_skill, required_level=SkillLevel.WORKING, importance_weight=4
        )
        JobRequiredSkill.objects.create(
            job_role=self.role, skill=self.django_skill, required_level=SkillLevel.STRONG, importance_weight=5
        )

        LearningResource.objects.create(
            skill=self.sql_skill,
            title="SQLBolt Interactive",
            provider="SQLBolt",
            resource_url="https://sqlbolt.com/",
            level=SkillLevel.BEGINNER,
            estimated_minutes=60,
            is_free=True,
        )
        LearningResource.objects.create(
            skill=self.django_skill,
            title="Django Tutorial",
            provider="Django Project",
            resource_url="https://docs.djangoproject.com/",
            level=SkillLevel.WORKING,
            estimated_minutes=90,
            is_free=True,
        )

        self.coding_assessment = Assessment.objects.create(
            title="Two Sum Test",
            assessment_type=AssessmentType.CODING,
            skill=self.python_skill,
            difficulty=DifficultyLevel.EASY,
            instructions="Write two_sum(nums, target) returning indices.",
            evaluation_rubric={"correctness": 40, "reasoning": 30, "efficiency": 20, "explanation": 10},
            duration=30,
        )
        self.coding_question = Question.objects.create(
            assessment=self.coding_assessment,
            question_text="Write two_sum(nums, target).",
            question_type=QuestionType.CODING,
            starter_code="def two_sum(nums, target):\n    pass\n",
            expected_answer="SECRET_REFERENCE_ANSWER",
            expected_concepts=["dict", "hash", "o(n)", "index"],
            test_cases=[
                {"function_name": "two_sum", "args": [[2, 7, 11, 15], 9], "expected": [0, 1], "is_hidden": False},
                {"function_name": "two_sum", "args": [[3, 3], 6], "expected": [0, 1], "is_hidden": True},
            ],
            marks=100,
        )

        self.admin_user = User.objects.create_superuser(
            email="admin@test.local", password="StrongPassword123!"
        )
        self.recruiter_user = User.objects.create_user(
            email="recruiter@test.local", password="StrongPassword123!", role=UserRole.RECRUITER
        )
        RecruiterProfile.objects.create(user=self.recruiter_user, company_name="Test Corp")

    def _get_csrf(self, client: APIClient) -> str:
        res = client.get("/api/auth/csrf/")
        self.assertEqual(res.status_code, 200)
        return res.json()["csrfToken"]

    def _csrf_headers(self, csrf_token: str) -> dict:
        return {"HTTP_X_CSRFTOKEN": csrf_token}

    def _login(self, client: APIClient, email: str, password: str) -> str:
        csrf = self._get_csrf(client)
        res = client.post(
            "/api/auth/login/",
            {"email": email, "password": password},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(res.status_code, 200, res.data)
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, res.cookies)
        self.assertIn(settings.JWT_REFRESH_COOKIE_NAME, res.cookies)
        self.assertTrue(res.cookies[settings.JWT_ACCESS_COOKIE_NAME]["httponly"])
        return res.json().get("csrfToken", csrf)


class AuthenticationAndPermissionsTests(SkillProofBaseTestCase):
    def test_register_login_me_refresh_logout_and_role_safety(self):
        csrf = self._get_csrf(self.client)

        # Register attempting privilege escalation to admin -> explicitly rejected with 400
        esc_res = self.client.post(
            "/api/auth/register/",
            {
                "email": "escalate@test.local",
                "password": "StrongPassword123!",
                "role": "admin",
                "display_name": "Escalate Attempt",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(esc_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email="escalate@test.local").exists())

        # Valid learner registration
        reg_res = self.client.post(
            "/api/auth/register/",
            {
                "email": "alice@test.local",
                "password": "StrongPassword123!",
                "role": "learner",
                "display_name": "Alice Test",
                "preferred_language": "kn",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(reg_res.json()["user"]["role"], UserRole.LEARNER)
        self.assertIn(settings.JWT_ACCESS_COOKIE_NAME, reg_res.cookies)

        # Duplicate email rejected
        dup_res = self.client.post(
            "/api/auth/register/",
            {"email": "ALICE@test.local", "password": "StrongPassword123!"},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", dup_res.json()["fields"])

        # /me works via HTTP-only cookie
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.json()["email"], "alice@test.local")

        # Learner cannot access recruiter or admin endpoints
        self.assertEqual(self.client.get("/api/recruiter/candidates/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/admin/overview/").status_code, status.HTTP_403_FORBIDDEN)

        # Refresh rotates cookies
        old_refresh = self.client.cookies[settings.JWT_REFRESH_COOKIE_NAME].value
        ref_res = self.client.post("/api/auth/refresh/", {}, format="json", **self._csrf_headers(reg_res.json()["csrfToken"]))
        self.assertEqual(ref_res.status_code, status.HTTP_200_OK)
        new_refresh = ref_res.cookies[settings.JWT_REFRESH_COOKIE_NAME].value
        self.assertNotEqual(old_refresh, new_refresh)

        # Logout clears cookies & revokes token
        out_res = self.client.post("/api/auth/logout/", {}, format="json", **self._csrf_headers(reg_res.json()["csrfToken"]))
        self.assertEqual(out_res.status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/auth/me/").status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_credentials_rejected(self):
        csrf = self._get_csrf(self.client)
        res = self.client.post(
            "/api/auth/login/",
            {"email": "recruiter@test.local", "password": "WrongPassword999!"},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.json()["error"], "Validation Error")


class AssessmentsFairnessAndSecurityTests(SkillProofBaseTestCase):
    def setUp(self):
        super().setUp()
        self.learner = User.objects.create_user(
            email="learner1@test.local", password="StrongPassword123!", role=UserRole.LEARNER
        )
        LearnerProfile.objects.create(
            user=self.learner,
            display_name="Learner One",
            preferred_language="en",
            career_interest=self.role,
            accessibility_accommodations={"extra_time_percent": 25},
        )
        self.other_learner = User.objects.create_user(
            email="learner2@test.local", password="StrongPassword123!", role=UserRole.LEARNER
        )
        LearnerProfile.objects.create(user=self.other_learner, display_name="Learner Two")

    def test_hidden_tests_and_expected_answer_never_exposed(self):
        self._login(self.client, "learner1@test.local", "StrongPassword123!")
        res = self.client.get(f"/api/assessments/{self.coding_assessment.id}/")
        self.assertEqual(res.status_code, 200)
        q = res.json()["questions"][0]
        self.assertNotIn("expected_answer", q)
        self.assertNotIn("SECRET_REFERENCE_ANSWER", str(res.json()))
        self.assertEqual(len(q["sample_test_cases"]), 1)
        self.assertEqual(q["hidden_test_cases_count"], 1)

    def test_start_accommodations_draft_idempotency_history_and_sandbox(self):
        csrf = self._login(self.client, "learner1@test.local", "StrongPassword123!")

        # Start honors accessibility extra_time_percent (30 * 1.25 = 38 mins)
        start_res = self.client.post(
            "/api/assessments/start/",
            {"assessment_id": self.coding_assessment.id},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(start_res.status_code, 200)
        self.assertEqual(start_res.json()["session"]["effective_duration_minutes"], 38)

        # Save draft for offline resume
        draft_res = self.client.post(
            "/api/submissions/draft/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": "def two_sum(nums, target):\n    return []\n",
                "submitted_answer": "Working draft",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(draft_res.status_code, 200)
        self.assertEqual(len(self.client.get("/api/submissions/drafts/").json()), 1)

        # Attempt 1: unsafe import blocked cleanly (scores 0 on tests, doesn't crash)
        unsafe_res = self.client.post(
            "/api/submissions/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": "import os\ndef two_sum(nums, target):\n    return [0, 1]\n",
                "submitted_answer": "Unsafe attempt",
                "client_request_id": "offline-req-1",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(unsafe_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(float(unsafe_res.json()["result"]["correctness_score"]), 0.0)
        self.assertIn("not allowed", unsafe_res.json()["result"]["evidence_summary"]["deterministic_code_tests"]["error"])

        # Retry with same client_request_id is idempotent
        dup_sync = self.client.post(
            "/api/submissions/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": "import os\ndef two_sum(nums, target):\n    return [0, 1]\n",
                "submitted_answer": "Unsafe attempt",
                "client_request_id": "offline-req-1",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(dup_sync.status_code, status.HTTP_200_OK)
        self.assertTrue(dup_sync.json()["duplicate_sync"])

        # Attempt 2: strong passing solution
        good_code = (
            "def two_sum(nums, target):\n"
            "    seen = {}\n"
            "    for i, num in enumerate(nums):\n"
            "        comp = target - num\n"
            "        if comp in seen:\n"
            "            return [seen[comp], i]\n"
            "        seen[num] = i\n"
            "    return []\n"
        )
        good_res = self.client.post(
            "/api/submissions/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": good_code,
                "submitted_answer": "I used a dict hash map storing value to index because lookup is O(1), giving O(n) overall time and handling edge case duplicates.",
                "language_used": "en",
                "client_request_id": "offline-req-2",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(good_res.status_code, status.HTTP_201_CREATED)
        result = good_res.json()["result"]
        self.assertEqual(float(result["correctness_score"]), 40.0)
        self.assertGreaterEqual(float(result["total_score"]), 75.0)
        self.assertEqual(result["skill_level"], SkillLevel.STRONG)
        self.assertEqual(result["evaluation_mode"], "demo_rule_based")
        self.assertTrue(result["feedback_kn"])

        # History preserves BOTH attempts
        hist_res = self.client.get("/api/assessment-history/")
        self.assertEqual(hist_res.status_code, 200)
        self.assertEqual(hist_res.json()["count"], 2)
        self.assertEqual(SkillResult.objects.filter(learner=self.learner, skill=self.python_skill).count(), 2)

        # Identical submission from another learner triggers similarity flag (never auto-disqualifies)
        other_client = APIClient(enforce_csrf_checks=True)
        other_csrf = self._login(other_client, "learner2@test.local", "StrongPassword123!")
        flagged_res = other_client.post(
            "/api/submissions/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": good_code,
                "submitted_answer": "I used a dict hash map storing value to index because lookup is O(1), giving O(n) overall time and handling edge case duplicates.",
            },
            format="json",
            **self._csrf_headers(other_csrf),
        )
        self.assertEqual(flagged_res.status_code, 201)
        self.assertEqual(flagged_res.json()["status"], SubmissionStatus.FLAGGED)
        flagged_sub_id = flagged_res.json()["id"]

        # Learner can file a fairness appeal
        appeal_res = other_client.post(
            "/api/appeals/",
            {"submission": flagged_sub_id, "reason": "Standard textbook two-sum solution."},
            format="json",
            **self._csrf_headers(other_csrf),
        )
        self.assertEqual(appeal_res.status_code, 201)
        appeal_id = appeal_res.json()["id"]

        # Admin reviews flagged submission and resolves appeal
        admin_client = APIClient(enforce_csrf_checks=True)
        admin_csrf = self._login(admin_client, "admin@test.local", "StrongPassword123!")
        self.assertEqual(len(admin_client.get("/api/admin/flagged-submissions/").json()["results"]), 1)
        rev = admin_client.patch(
            f"/api/admin/flagged-submissions/{flagged_sub_id}/review/",
            {"decision": "approve", "reviewer_notes": "Common canonical solution; verified."},
            format="json",
            **self._csrf_headers(admin_csrf),
        )
        self.assertEqual(rev.status_code, 200)
        self.assertFalse(rev.json()["similarity_flag"])

        res_appeal = admin_client.patch(
            f"/api/admin/appeals/{appeal_id}/resolve/",
            {"status": AppealStatus.UPHELD, "resolution_notes": "Cleared after human review."},
            format="json",
            **self._csrf_headers(admin_csrf),
        )
        self.assertEqual(res_appeal.status_code, 200)
        self.assertTrue(AuditLog.objects.filter(action="submission.human_reviewed").exists())


class EndToEndJourneyCredentialsAndRecruiterTests(SkillProofBaseTestCase):
    def test_full_journey_credentials_tamper_revocation_and_privacy(self):
        # 1. Register learner and configure profile + career goal
        csrf = self._get_csrf(self.client)
        self.client.post(
            "/api/auth/register/",
            {
                "email": "journey@test.local",
                "password": "StrongPassword123!",
                "role": "learner",
                "display_name": "Journey Learner",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        me_id = self.client.get("/api/auth/me/").json()["id"]

        prof_res = self.client.put(
            "/api/profile/",
            {
                "display_name": "Journey Learner",
                "education_level": "B.E. CS",
                "preferred_language": "en",
                "career_interest": self.role.id,
                "bio": "Hands-on Python developer.",
                "profile_visibility": ProfileVisibility.PUBLIC,
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(prof_res.status_code, 200)

        # 2. Submit passing Python assessment
        good_code = (
            "def two_sum(nums, target):\n"
            "    seen = {}\n"
            "    for i, x in enumerate(nums):\n"
            "        if target - x in seen:\n"
            "            return [seen[target - x], i]\n"
            "        seen[x] = i\n"
            "    return []\n"
        )
        sub_res = self.client.post(
            "/api/submissions/",
            {
                "assessment": self.coding_assessment.id,
                "question": self.coding_question.id,
                "submitted_code": good_code,
                "submitted_answer": "Using a dict hash map gives O(n) time and handles duplicate index lookup edge case clearly.",
            },
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(sub_res.status_code, 201)

        # 3. Skill gap identifies Python matched, SQL & Django missing
        gap_res = self.client.get(f"/api/skill-gap/?job_role_id={self.role.id}")
        self.assertEqual(gap_res.status_code, 200)
        self.assertEqual(len(gap_res.json()["matching_skills"]), 1)
        self.assertEqual(len(gap_res.json()["missing_skills"]), 2)

        # 4. Generate roadmap and complete first task
        rm_res = self.client.post(
            "/api/roadmap/generate/",
            {"job_role_id": self.role.id},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(rm_res.status_code, 201)
        task_id = rm_res.json()["roadmap"]["tasks"][0]["id"]
        patch_res = self.client.patch(
            f"/api/roadmap/tasks/{task_id}/",
            {"completed": True},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertTrue(patch_res.json()["task"]["completed"])
        self.assertGreater(patch_res.json()["roadmap_progress"]["completion_percentage"], 0)

        # 5. Issue verifiable Ed25519 credential & verify publicly
        cred_res = self.client.post(
            "/api/credentials/issue/",
            {"skill_id": self.python_skill.id},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(cred_res.status_code, 201)
        cred_id = cred_res.json()["credential_id"]

        pub_client = APIClient()
        key_res = pub_client.get("/api/credentials/public-key/")
        self.assertIn("BEGIN PUBLIC KEY", key_res.json()["public_key_pem"])
        self.assertNotIn("PRIVATE", get_public_key_pem())

        verify_ok = pub_client.get(f"/api/verify/{cred_id}/")
        self.assertEqual(verify_ok.status_code, 200)
        self.assertTrue(verify_ok.json()["valid"])
        self.assertEqual(verify_ok.json()["status"], "valid")

        # 6. Recruiter discovers learner, inspects evidence, saves candidate, verifies credential
        rec_client = APIClient(enforce_csrf_checks=True)
        rec_csrf = self._login(rec_client, "recruiter@test.local", "StrongPassword123!")

        # Create a private learner who must NEVER appear in recruiter results
        priv_user = User.objects.create_user(
            email="secret@test.local", password="StrongPassword123!", role=UserRole.LEARNER
        )
        LearnerProfile.objects.create(
            user=priv_user, display_name="Hidden Private", profile_visibility=ProfileVisibility.PRIVATE
        )

        search_res = rec_client.get("/api/recruiter/candidates/?skill=Python&min_level=Strong")
        self.assertEqual(search_res.status_code, 200)
        names = [c["display_name"] for c in search_res.json()["results"]]
        self.assertIn("Journey Learner", names)
        self.assertNotIn("Hidden Private", names)
        self.assertNotIn("email", search_res.json()["results"][0])

        # Private candidate detail returns 403
        self.assertEqual(rec_client.get(f"/api/recruiter/candidates/{priv_user.id}/").status_code, 403)
        self.assertEqual(pub_client.get(f"/api/portfolio/{priv_user.id}/").status_code, 403)

        # Save candidate
        save_res = rec_client.post(
            "/api/recruiter/saved-candidates/",
            {"learner": me_id, "notes": "Great Python evidence"},
            format="json",
            **self._csrf_headers(rec_csrf),
        )
        self.assertEqual(save_res.status_code, 201)

        # 7. Tampering detection
        cred_obj = Credential.objects.get(credential_id=cred_id)
        cred_obj.signed_payload["score"] = 100.0
        cred_obj.save(update_fields=["signed_payload"])
        tampered = pub_client.get(f"/api/verify/{cred_id}/")
        self.assertFalse(tampered.json()["valid"])
        self.assertEqual(tampered.json()["status"], "tampered")

        # Restore payload, then test revocation
        import json
        cred_obj.signed_payload = json.loads(cred_obj.canonical_payload)
        cred_obj.save(update_fields=["signed_payload"])
        rev_res = self.client.post(
            f"/api/credentials/{cred_id}/revoke/",
            {"reason": "Superseded by newer assessment"},
            format="json",
            **self._csrf_headers(csrf),
        )
        self.assertEqual(rev_res.status_code, 200)
        revoked_verify = pub_client.get(f"/api/verify/{cred_id}/")
        self.assertFalse(revoked_verify.json()["valid"])
        self.assertEqual(revoked_verify.json()["status"], "revoked")

        # Dashboard returns live DB stats
        dash_res = self.client.get("/api/dashboard/")
        self.assertEqual(dash_res.status_code, 200)
        self.assertEqual(dash_res.json()["stats"]["demonstrated_skills"], 1)
