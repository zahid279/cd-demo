"""Assessment catalog, adaptive start, offline draft sync, submission, result, history, and appeals."""
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserRole
from accounts.permissions import IsLearner
from accounts.services import log_audit_event

from .code_runner import run_coding_test_cases
from .models import Assessment, AssessmentAppeal, Submission, SubmissionStatus
from .serializers import (
    AssessmentAppealSerializer,
    AssessmentDetailSerializer,
    AssessmentListSerializer,
    AssessmentResultSerializer,
    StartAssessmentSerializer,
    SubmissionDraftDetailSerializer,
    SubmissionHistorySerializer,
    SubmitAssessmentSerializer,
    SubmitDraftSerializer,
)
from .services import save_submission_draft, start_assessment, submit_and_evaluate


class AssessmentListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AssessmentListSerializer

    def get_queryset(self):
        qs = Assessment.objects.select_related("skill").filter(is_active=True)
        skill = self.request.query_params.get("skill")
        if skill:
            qs = qs.filter(skill_id=skill)
        difficulty = self.request.query_params.get("difficulty")
        if difficulty:
            qs = qs.filter(difficulty=difficulty)
        assessment_type = self.request.query_params.get("type")
        if assessment_type:
            qs = qs.filter(assessment_type=assessment_type)
        return qs


class AssessmentDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AssessmentDetailSerializer
    queryset = Assessment.objects.select_related("skill").prefetch_related("questions").filter(is_active=True)


class AssessmentRunView(APIView):
    """Run learner Python code against non-hidden sample test cases only (no DB submission)."""

    permission_classes = [IsLearner]

    def post(self, request, pk):
        assessment = (
            Assessment.objects.prefetch_related("questions")
            .filter(id=pk, is_active=True)
            .first()
        )
        if not assessment:
            return Response(
                {"error": "Not Found", "detail": "Assessment not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        question_id = request.data.get("question_id")
        question = (
            assessment.questions.filter(id=question_id).first()
            if question_id
            else assessment.questions.first()
        )
        if not question:
            return Response(
                {"error": "Not Found", "detail": "Question not found for assessment.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        code = request.data.get("code", "")
        sample_cases = [c for c in (question.test_cases or []) if not c.get("is_hidden", False)]
        run_output = run_coding_test_cases(code, sample_cases)
        return Response(
            {
                "sandbox_mode": "isolated",
                "error": run_output["error"],
                "passed_cases": run_output["passed_cases"],
                "total_cases": run_output["total_cases"],
                "results": [
                    {
                        "name": f"Sample Test {r['case_index']}",
                        "passed": bool(r.get("passed")),
                        "expected": str(
                            sample_cases[r["case_index"] - 1].get("expected", "")
                            if 0 <= r["case_index"] - 1 < len(sample_cases)
                            else r.get("expected", "")
                        ),
                        "actual": (
                            f"{r['error']}: {r.get('error_detail', '')}".strip()
                            if r.get("error")
                            else str(r.get("actual", ""))
                        ),
                        "stderr": r.get("error_detail", "") or "",
                    }
                    for r in run_output["case_results"]
                ],
            }
        )


class AssessmentStartView(APIView):
    """Start an assessment with adaptive difficulty, randomized variants, and accommodations."""

    permission_classes = [IsLearner]

    def post(self, request):
        serializer = StartAssessmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            assessment, session_meta = start_assessment(
                learner=request.user,
                assessment_id=serializer.validated_data.get("assessment_id"),
                skill_id=serializer.validated_data.get("skill_id"),
                adaptive=serializer.validated_data.get("adaptive", True),
                request=request,
            )
        except Assessment.DoesNotExist:
            return Response(
                {"error": "Not Found", "detail": "No matching active assessment found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            {
                "assessment": AssessmentDetailSerializer(assessment).data,
                "session": session_meta,
            }
        )


class SubmissionDraftView(APIView):
    """Save incomplete assessment draft for low-connectivity resume & sync."""

    permission_classes = [IsLearner]

    def post(self, request):
        serializer = SubmitDraftSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        draft = save_submission_draft(
            learner=request.user,
            assessment=serializer.validated_data["assessment"],
            question=serializer.validated_data.get("question"),
            submitted_answer=serializer.validated_data.get("submitted_answer", ""),
            submitted_code=serializer.validated_data.get("submitted_code", ""),
            language_used=serializer.validated_data.get("language_used", "en"),
            client_request_id=serializer.validated_data.get("client_request_id"),
        )
        return Response(SubmissionDraftDetailSerializer(draft).data, status=status.HTTP_200_OK)


class SubmissionDraftListView(generics.ListAPIView):
    permission_classes = [IsLearner]
    serializer_class = SubmissionDraftDetailSerializer
    pagination_class = None

    def get_queryset(self):
        return Submission.objects.filter(
            learner=self.request.user,
            status=SubmissionStatus.DRAFT,
        ).select_related("assessment")


class SubmissionCreateView(APIView):
    """Submit code/case-study answer atomically, run deterministic tests, and return explainable score."""

    permission_classes = [IsLearner]

    def post(self, request):
        serializer = SubmitAssessmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submission, result, was_duplicate = submit_and_evaluate(
            learner=request.user,
            assessment=serializer.validated_data["assessment"],
            question=serializer.validated_data.get("question"),
            submitted_answer=serializer.validated_data.get("submitted_answer", ""),
            submitted_code=serializer.validated_data.get("submitted_code", ""),
            language_used=serializer.validated_data.get("language_used", "en"),
            client_request_id=serializer.validated_data.get("client_request_id"),
            request=request,
        )
        return Response(
            {
                "id": submission.id,
                "status": submission.status,
                "attempt_number": submission.attempt_number,
                "duplicate_sync": was_duplicate,
                "result": AssessmentResultSerializer(result).data,
            },
            status=status.HTTP_200_OK if was_duplicate else status.HTTP_201_CREATED,
        )


class SubmissionResultView(APIView):
    """Retrieve explainable rubric result for a submission (owner, admin, or allowed recruiter)."""

    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        submission = (
            Submission.objects.select_related("result", "assessment__skill", "learner__learner_profile")
            .filter(id=pk)
            .first()
        )
        if not submission or not hasattr(submission, "result"):
            return Response(
                {"error": "Not Found", "detail": "Submission result not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        is_owner = submission.learner_id == request.user.id
        is_admin = request.user.role == UserRole.ADMIN or request.user.is_staff
        is_allowed_recruiter = (
            request.user.role == UserRole.RECRUITER
            and getattr(submission.learner, "learner_profile", None) is not None
            and submission.learner.learner_profile.profile_visibility in {"public", "recruiters"}
        )

        if not (is_owner or is_admin or is_allowed_recruiter):
            return Response(
                {"error": "Permission Denied", "detail": "You do not have access to this submission result.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response(AssessmentResultSerializer(submission.result).data)


class AssessmentHistoryView(generics.ListAPIView):
    permission_classes = [IsLearner]
    serializer_class = SubmissionHistorySerializer

    def get_queryset(self):
        return (
            Submission.objects.filter(learner=self.request.user)
            .exclude(status=SubmissionStatus.DRAFT)
            .select_related("assessment__skill", "result")
            .order_by("-submitted_at", "-id")
        )


class AppealListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsLearner]
    serializer_class = AssessmentAppealSerializer

    def get_queryset(self):
        return AssessmentAppeal.objects.filter(learner=self.request.user).select_related(
            "submission__assessment", "learner"
        )

    def perform_create(self, serializer):
        submission = serializer.validated_data["submission"]
        if submission.learner_id != self.request.user.id:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied("You can only appeal your own submissions.")
        appeal = serializer.save(learner=self.request.user)
        submission.status = SubmissionStatus.APPEALED
        submission.save(update_fields=["status"])
        log_audit_event(
            user=self.request.user,
            action="appeal.created",
            relevant_object=f"AssessmentAppeal:{appeal.id}",
            metadata={"submission_id": submission.id},
            request=self.request,
        )
