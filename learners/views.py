"""Learner profile, dashboard, portfolio projects, and public portfolio views."""
from django.contrib.auth import get_user_model
from django.db.models import Avg
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserRole
from accounts.permissions import IsLearner
from assessments.models import AssessmentResult, Submission, SubmissionStatus
from credentials.models import Credential
from jobs.services import analyze_skill_gap
from roadmaps.models import Roadmap
from roadmaps.services import compute_roadmap_progress
from skills.services import get_level_thresholds_note, get_skill_growth_summary

from .models import LearnerProfile, ProfileVisibility, Project
from .serializers import LearnerProfileSerializer, ProjectSerializer

User = get_user_model()


class LearnerProfileView(APIView):
    """GET / PUT / PATCH the authenticated learner's profile."""

    permission_classes = [IsLearner]

    def _get_profile(self, user) -> LearnerProfile:
        profile, _ = LearnerProfile.objects.get_or_create(
            user=user,
            defaults={"display_name": user.email.split("@")[0].title()},
        )
        return profile

    def get(self, request):
        profile = self._get_profile(request.user)
        return Response(LearnerProfileSerializer(profile).data)

    def put(self, request):
        profile = self._get_profile(request.user)
        serializer = LearnerProfileSerializer(profile, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request):
        profile = self._get_profile(request.user)
        serializer = LearnerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class LearnerDashboardView(APIView):
    """Database-driven learner dashboard summary (never hardcoded stats)."""

    permission_classes = [IsLearner]

    def get(self, request):
        user = request.user
        profile, _ = LearnerProfile.objects.get_or_create(
            user=user,
            defaults={"display_name": user.email.split("@")[0].title()},
        )
        skills = get_skill_growth_summary(user)
        submissions_qs = Submission.objects.filter(learner=user).exclude(status=SubmissionStatus.DRAFT)
        drafts_count = Submission.objects.filter(learner=user, status=SubmissionStatus.DRAFT).count()
        avg_score = AssessmentResult.objects.filter(submission__learner=user).aggregate(a=Avg("total_score"))["a"]
        credentials_qs = Credential.objects.filter(learner=user, revoked_at__isnull=True)
        projects_count = Project.objects.filter(learner=user).count()

        latest_roadmap = Roadmap.objects.filter(learner=user).prefetch_related("tasks").first()
        roadmap_summary = None
        if latest_roadmap:
            roadmap_summary = {
                "id": latest_roadmap.id,
                "title": latest_roadmap.title,
                "job_role_id": latest_roadmap.job_role_id,
                "generation_mode": latest_roadmap.generation_mode,
                "progress": compute_roadmap_progress(latest_roadmap),
            }

        skill_gap_preview = None
        if profile.career_interest:
            gap = analyze_skill_gap(user, profile.career_interest)
            skill_gap_preview = {
                "job_role": gap["job_role"],
                "readiness_percentage": gap["readiness_percentage"],
                "matching_count": len(gap["matching_skills"]),
                "missing_count": len(gap["missing_skills"]),
                "improve_count": len(gap["skills_to_improve"]),
                "top_priorities": gap["prioritized_recommendations"][:3],
            }

        recent_results = list(
            AssessmentResult.objects.filter(submission__learner=user)
            .select_related("submission__assessment__skill")
            .order_by("-evaluated_at")[:5]
        )

        return Response(
            {
                "profile": LearnerProfileSerializer(profile).data,
                "stats": {
                    "demonstrated_skills": len(skills),
                    "total_attempts": submissions_qs.count(),
                    "draft_assessments": drafts_count,
                    "average_score": round(float(avg_score), 1) if avg_score is not None else 0.0,
                    "active_credentials": credentials_qs.count(),
                    "portfolio_projects": projects_count,
                },
                "skills": skills,
                "recent_results": [
                    {
                        "submission_id": r.submission_id,
                        "assessment_title": r.submission.assessment.title,
                        "skill_name": r.submission.assessment.skill.skill_name,
                        "total_score": float(r.total_score),
                        "skill_level": r.skill_level,
                        "evaluation_mode": r.evaluation_mode,
                        "evaluated_at": r.evaluated_at.isoformat(),
                    }
                    for r in recent_results
                ],
                "skill_gap_preview": skill_gap_preview,
                "roadmap_summary": roadmap_summary,
                "scoring_guide": get_level_thresholds_note(),
            }
        )


class ProjectListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsLearner]
    serializer_class = ProjectSerializer

    def get_queryset(self):
        return Project.objects.filter(learner=self.request.user).prefetch_related("skills")

    def perform_create(self, serializer):
        serializer.save(learner=self.request.user)


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsLearner]
    serializer_class = ProjectSerializer

    def get_queryset(self):
        return Project.objects.filter(learner=self.request.user).prefetch_related("skills")


class PublicPortfolioView(APIView):
    """Shared learner portfolio enforcing profile_visibility rules.

    Never exposes private email, passwords, or internal moderation flags.
    """

    permission_classes = [AllowAny]

    def get(self, request, user_id):
        learner = User.objects.filter(id=user_id, role=UserRole.LEARNER, is_active=True).first()
        if not learner:
            return Response(
                {"error": "Not Found", "detail": "Portfolio not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        profile = getattr(learner, "learner_profile", None)
        if not profile:
            return Response(
                {"error": "Not Found", "detail": "Portfolio not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        requester = request.user if request.user.is_authenticated else None
        is_owner = requester and requester.id == learner.id
        is_admin = requester and (requester.role == UserRole.ADMIN or requester.is_staff)
        is_recruiter = requester and requester.role == UserRole.RECRUITER

        if profile.profile_visibility == ProfileVisibility.PRIVATE and not (is_owner or is_admin):
            return Response(
                {"error": "Permission Denied", "detail": "This portfolio is private.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        if profile.profile_visibility == ProfileVisibility.RECRUITERS and not (is_owner or is_admin or is_recruiter):
            return Response(
                {"error": "Permission Denied", "detail": "Sign in as a verified recruiter to view this portfolio.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )

        skills = get_skill_growth_summary(learner)
        projects = ProjectSerializer(
            Project.objects.filter(learner=learner).prefetch_related("skills"),
            many=True,
            context={"request": request},
        ).data
        credentials = list(
            Credential.objects.filter(learner=learner, revoked_at__isnull=True)
            .select_related("skill")
            .order_by("-issued_at")
        )

        return Response(
            {
                "learner": {
                    "id": str(learner.id),
                    "display_name": profile.display_name,
                    "education_level": profile.education_level,
                    "preferred_language": profile.preferred_language,
                    "career_interest_title": profile.career_interest.title if profile.career_interest else profile.career_interest_text,
                    "bio": profile.bio,
                    "is_demo": profile.is_demo,
                },
                "skills": skills,
                "projects": projects,
                "credentials": [
                    {
                        "credential_id": c.credential_id,
                        "skill_name": c.skill.skill_name,
                        "score": c.signed_payload.get("score"),
                        "skill_level": c.signed_payload.get("skill_level"),
                        "issued_at": c.issued_at.isoformat(),
                        "api_verify_url": f"/api/verify/{c.credential_id}/",
                        "is_demo": c.is_demo,
                    }
                    for c in credentials
                ],
                "scoring_guide": get_level_thresholds_note(),
            }
        )
