"""Public job role endpoints and authenticated skill-gap analysis."""
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import JobRole
from .serializers import JobRoleSerializer
from .services import analyze_skill_gap


class JobRoleListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = JobRoleSerializer
    queryset = JobRole.objects.prefetch_related("skill_requirements__skill").all()
    pagination_class = None


class JobRoleDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = JobRoleSerializer
    queryset = JobRole.objects.prefetch_related("skill_requirements__skill").all()


class SkillGapAnalysisView(APIView):
    """Compare authenticated learner's demonstrated skills against a selected job role."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        job_role_id = request.query_params.get("job_role_id")
        if job_role_id:
            job_role = JobRole.objects.filter(id=job_role_id).first()
            if not job_role:
                return Response(
                    {"error": "Not Found", "detail": "Job role not found.", "fields": {}},
                    status=status.HTTP_404_NOT_FOUND,
                )
        else:
            profile = getattr(request.user, "learner_profile", None)
            job_role = profile.career_interest if profile and profile.career_interest else JobRole.objects.first()

        if not job_role:
            return Response(
                {"error": "Not Found", "detail": "No job roles available for skill-gap analysis.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response(analyze_skill_gap(request.user, job_role))
