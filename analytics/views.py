"""Admin platform analytics, CRUD management, flagged submission review, and audit logs."""
from django.contrib.auth import get_user_model
from django.db.models import Avg, Count
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import AuditLog, UserRole
from accounts.permissions import IsAdminRole
from accounts.serializers import AuditLogSerializer
from accounts.services import log_audit_event
from assessments.models import (
    AppealStatus,
    Assessment,
    AssessmentAppeal,
    AssessmentResult,
    Question,
    Submission,
    SubmissionStatus,
)
from assessments.serializers import (
    AssessmentAdminSerializer,
    AssessmentAppealSerializer,
    FlaggedSubmissionAdminSerializer,
    QuestionAdminSerializer,
)
from assessments.services import resolve_appeal, review_flagged_submission
from credentials.models import Credential
from jobs.models import JobRole
from jobs.serializers import JobRoleSerializer, JobRoleWriteSerializer
from skills.models import Skill
from skills.serializers import SkillSerializer

from .serializers import AdminUserSerializer

User = get_user_model()


class AdminOverviewView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, _request):
        avg_score = AssessmentResult.objects.aggregate(a=Avg("total_score"))["a"]
        skill_counts = list(
            AssessmentResult.objects.values("skill_level").annotate(count=Count("id"))
        )
        return Response(
            {
                "users": {
                    "total": User.objects.count(),
                    "learners": User.objects.filter(role=UserRole.LEARNER).count(),
                    "recruiters": User.objects.filter(role=UserRole.RECRUITER).count(),
                    "admins": User.objects.filter(role=UserRole.ADMIN).count(),
                },
                "catalog": {
                    "skills": Skill.objects.count(),
                    "job_roles": JobRole.objects.count(),
                    "assessments": Assessment.objects.count(),
                    "questions": Question.objects.count(),
                },
                "activity": {
                    "submissions": Submission.objects.exclude(status=SubmissionStatus.DRAFT).count(),
                    "flagged_submissions": Submission.objects.filter(similarity_flag=True).count(),
                    "pending_appeals": AssessmentAppeal.objects.filter(status=AppealStatus.PENDING).count(),
                    "average_score": round(float(avg_score), 1) if avg_score is not None else 0.0,
                    "active_credentials": Credential.objects.filter(revoked_at__isnull=True).count(),
                    "revoked_credentials": Credential.objects.filter(revoked_at__isnull=False).count(),
                },
                "level_distribution": skill_counts,
            }
        )


class AdminUserListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all().order_by("-date_joined")


class AdminUserDetailView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all()

    def perform_update(self, serializer):
        user = serializer.save()
        log_audit_event(
            user=self.request.user,
            action="admin.user_updated",
            relevant_object=f"User:{user.id}",
            metadata={"is_active": user.is_active, "role": user.role},
            request=self.request,
        )


class AdminSkillListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = SkillSerializer
    queryset = Skill.objects.all()


class AdminSkillDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = SkillSerializer
    queryset = Skill.objects.all()


class AdminJobRoleListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    queryset = JobRole.objects.prefetch_related("skill_requirements__skill").all()

    def get_serializer_class(self):
        return JobRoleWriteSerializer if self.request.method == "POST" else JobRoleSerializer


class AdminJobRoleDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    queryset = JobRole.objects.prefetch_related("skill_requirements__skill").all()

    def get_serializer_class(self):
        return JobRoleWriteSerializer if self.request.method in ("PUT", "PATCH") else JobRoleSerializer


class AdminAssessmentListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AssessmentAdminSerializer
    queryset = Assessment.objects.select_related("skill").all()


class AdminAssessmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AssessmentAdminSerializer
    queryset = Assessment.objects.select_related("skill").all()


class AdminQuestionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = QuestionAdminSerializer

    def get_queryset(self):
        qs = Question.objects.select_related("assessment").all()
        assessment_id = self.request.query_params.get("assessment")
        if assessment_id:
            qs = qs.filter(assessment_id=assessment_id)
        return qs


class AdminQuestionDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = QuestionAdminSerializer
    queryset = Question.objects.all()


class AdminFlaggedSubmissionListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = FlaggedSubmissionAdminSerializer

    def get_queryset(self):
        return (
            Submission.objects.filter(similarity_flag=True)
            .select_related("learner", "assessment__skill", "result")
            .order_by("-submitted_at")
        )


class AdminFlaggedSubmissionReviewView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        submission = Submission.objects.select_related("learner", "assessment__skill", "result").filter(id=pk).first()
        if not submission:
            return Response(
                {"error": "Not Found", "detail": "Submission not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            updated = review_flagged_submission(
                admin_user=request.user,
                submission=submission,
                decision=request.data.get("decision", ""),
                reviewer_notes=request.data.get("reviewer_notes", ""),
                adjusted_score=request.data.get("adjusted_score"),
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": "Validation Error", "detail": str(exc), "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(FlaggedSubmissionAdminSerializer(updated).data)


class AdminAppealListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AssessmentAppealSerializer
    queryset = AssessmentAppeal.objects.select_related("submission__assessment", "learner").all()


class AdminAppealResolveView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, pk):
        appeal = AssessmentAppeal.objects.select_related("submission").filter(id=pk).first()
        if not appeal:
            return Response(
                {"error": "Not Found", "detail": "Appeal not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        try:
            updated = resolve_appeal(
                admin_user=request.user,
                appeal=appeal,
                status=request.data.get("status", ""),
                resolution_notes=request.data.get("resolution_notes", ""),
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": "Validation Error", "detail": str(exc), "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(AssessmentAppealSerializer(updated).data)


class AdminAuditLogListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("user").all()
