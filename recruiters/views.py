"""Recruiter profile, candidate discovery, evidence inspection, and bookmarking."""
from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserRole
from accounts.permissions import IsRecruiter, IsRecruiterOrAdmin
from accounts.services import log_audit_event
from assessments.models import AssessmentResult, SubmissionStatus
from credentials.models import Credential
from learners.models import ProfileVisibility, Project
from learners.serializers import ProjectSerializer
from skills.models import SKILL_LEVEL_ORDER
from skills.services import get_skill_growth_summary

from .models import RecruiterProfile, SavedCandidate
from .serializers import RecruiterProfileSerializer, SavedCandidateSerializer

User = get_user_model()


class RecruiterProfileView(APIView):
    permission_classes = [IsRecruiter]

    def _get_profile(self, user):
        profile, _ = RecruiterProfile.objects.get_or_create(
            user=user,
            defaults={"company_name": "Independent Recruiter"},
        )
        return profile

    def get(self, request):
        return Response(RecruiterProfileSerializer(self._get_profile(request.user)).data)

    def put(self, request):
        profile = self._get_profile(request.user)
        serializer = RecruiterProfileSerializer(profile, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request):
        profile = self._get_profile(request.user)
        serializer = RecruiterProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CandidateSearchView(APIView):
    """Search and filter discoverable learners by demonstrated skill, level, score, and language.

    Strictly excludes learners whose profile_visibility is `private`.
    Never exposes candidate emails, passwords, or demographic attributes.
    """

    permission_classes = [IsRecruiterOrAdmin]

    def get(self, request):
        qs = (
            User.objects.filter(
                role=UserRole.LEARNER,
                is_active=True,
                learner_profile__profile_visibility__in=[
                    ProfileVisibility.PUBLIC,
                    ProfileVisibility.RECRUITERS,
                ],
            )
            .select_related("learner_profile", "learner_profile__career_interest")
            .distinct()
        )

        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(learner_profile__display_name__icontains=q)
                | Q(learner_profile__bio__icontains=q)
                | Q(learner_profile__career_interest__title__icontains=q)
                | Q(learner_profile__career_interest_text__icontains=q)
                | Q(skill_results__skill__skill_name__icontains=q)
            ).distinct()

        skill_filter = request.query_params.get("skill", "").strip()
        min_level = request.query_params.get("min_level", "").strip()
        min_score_raw = request.query_params.get("min_score")
        language = request.query_params.get("language", "").strip()

        if language in {"en", "kn"}:
            qs = qs.filter(learner_profile__preferred_language=language)

        saved_ids = set(
            SavedCandidate.objects.filter(recruiter=request.user).values_list("learner_id", flat=True)
        )

        min_score = None
        if min_score_raw is not None and min_score_raw != "":
            try:
                min_score = float(min_score_raw)
            except ValueError:
                return Response(
                    {"error": "Validation Error", "detail": "min_score must be a number.", "fields": {}},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        required_rank = SKILL_LEVEL_ORDER.get(min_level, 0) if min_level else 0
        candidates = []

        for learner in qs:
            profile = learner.learner_profile
            skill_summary = get_skill_growth_summary(learner)

            if skill_filter:
                matched_skill = next(
                    (
                        s
                        for s in skill_summary
                        if str(s["skill_id"]) == skill_filter
                        or s["skill_name"].lower() == skill_filter.lower()
                    ),
                    None,
                )
                if not matched_skill:
                    continue
                if required_rank and SKILL_LEVEL_ORDER.get(matched_skill["latest_level"], 0) < required_rank:
                    continue
                if min_score is not None and matched_skill["latest_score"] < min_score:
                    continue
            elif required_rank or min_score is not None:
                if not any(
                    SKILL_LEVEL_ORDER.get(s["latest_level"], 0) >= required_rank
                    and (min_score is None or s["latest_score"] >= min_score)
                    for s in skill_summary
                ):
                    continue

            active_creds = Credential.objects.filter(learner=learner, revoked_at__isnull=True).count()
            candidates.append(
                {
                    "id": str(learner.id),
                    "display_name": profile.display_name,
                    "education_level": profile.education_level,
                    "preferred_language": profile.preferred_language,
                    "career_interest": (
                        profile.career_interest.title
                        if profile.career_interest
                        else profile.career_interest_text
                    ),
                    "bio": profile.bio,
                    "profile_visibility": profile.profile_visibility,
                    "is_demo": profile.is_demo,
                    "is_saved": learner.id in saved_ids,
                    "active_credentials_count": active_creds,
                    "skills": skill_summary,
                }
            )

        return Response({"count": len(candidates), "results": candidates})


class CandidateDetailView(APIView):
    """Detailed view of a discoverable candidate's portfolio, evidence, and credentials."""

    permission_classes = [IsRecruiterOrAdmin]

    def get(self, request, learner_id):
        learner = (
            User.objects.filter(id=learner_id, role=UserRole.LEARNER, is_active=True)
            .select_related("learner_profile", "learner_profile__career_interest")
            .first()
        )
        if not learner or not hasattr(learner, "learner_profile"):
            return Response(
                {"error": "Not Found", "detail": "Candidate not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        profile = learner.learner_profile
        if profile.profile_visibility == ProfileVisibility.PRIVATE and request.user.role != UserRole.ADMIN:
            return Response(
                {"error": "Permission Denied", "detail": "This candidate profile is private.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )

        skills = get_skill_growth_summary(learner)
        evidence_results = (
            AssessmentResult.objects.filter(submission__learner=learner)
            .exclude(submission__status=SubmissionStatus.DRAFT)
            .select_related("submission__assessment__skill")
            .order_by("-evaluated_at")[:15]
        )
        credentials = Credential.objects.filter(learner=learner, revoked_at__isnull=True).select_related("skill")
        projects = ProjectSerializer(
            Project.objects.filter(learner=learner).prefetch_related("skills"),
            many=True,
            context={"request": request},
        ).data

        return Response(
            {
                "candidate": {
                    "id": str(learner.id),
                    "display_name": profile.display_name,
                    "education_level": profile.education_level,
                    "preferred_language": profile.preferred_language,
                    "career_interest": (
                        profile.career_interest.title
                        if profile.career_interest
                        else profile.career_interest_text
                    ),
                    "bio": profile.bio,
                    "profile_visibility": profile.profile_visibility,
                    "is_demo": profile.is_demo,
                },
                "skills": skills,
                "assessment_evidence": [
                    {
                        "submission_id": r.submission_id,
                        "assessment_title": r.submission.assessment.title,
                        "skill_name": r.submission.assessment.skill.skill_name,
                        "attempt_number": r.submission.attempt_number,
                        "total_score": float(r.total_score),
                        "correctness_score": float(r.correctness_score),
                        "reasoning_score": float(r.reasoning_score),
                        "efficiency_score": float(r.efficiency_score),
                        "explanation_score": float(r.explanation_score),
                        "skill_level": r.skill_level,
                        "evaluation_mode": r.evaluation_mode,
                        "evaluation_version": r.evaluation_version,
                        "evaluated_at": r.evaluated_at.isoformat(),
                    }
                    for r in evidence_results
                ],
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
                "projects": projects,
            }
        )


class SavedCandidateListCreateView(APIView):
    permission_classes = [IsRecruiter]

    def get(self, request):
        saved = SavedCandidate.objects.filter(recruiter=request.user).select_related(
            "learner__learner_profile__career_interest"
        )
        return Response(SavedCandidateSerializer(saved, many=True).data)

    def post(self, request):
        serializer = SavedCandidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        learner = serializer.validated_data["learner"]
        obj, created = SavedCandidate.objects.update_or_create(
            recruiter=request.user,
            learner=learner,
            defaults={"notes": serializer.validated_data.get("notes", "")},
        )
        log_audit_event(
            user=request.user,
            action="recruiter.saved_candidate",
            relevant_object=f"User:{learner.id}",
            request=request,
        )
        return Response(
            SavedCandidateSerializer(obj).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class SavedCandidateDeleteView(APIView):
    permission_classes = [IsRecruiter]

    def delete(self, request, learner_id):
        deleted, _ = SavedCandidate.objects.filter(recruiter=request.user, learner_id=learner_id).delete()
        if not deleted:
            return Response(
                {"error": "Not Found", "detail": "Saved candidate not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)
