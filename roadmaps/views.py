"""Roadmap generation, retrieval, task toggling, and free learning resources."""
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsLearner
from jobs.models import JobRole

from .models import LearningResource, Roadmap, RoadmapTask
from .serializers import (
    GenerateRoadmapSerializer,
    LearningResourceSerializer,
    RoadmapSerializer,
    RoadmapTaskSerializer,
)
from .services import compute_roadmap_progress, generate_and_save_roadmap, toggle_roadmap_task


class RoadmapGenerateView(APIView):
    permission_classes = [IsLearner]

    def post(self, request):
        serializer = GenerateRoadmapSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        job_role_id = serializer.validated_data.get("job_role_id")
        profile = getattr(request.user, "learner_profile", None)
        if job_role_id:
            job_role = JobRole.objects.filter(id=job_role_id).first()
        elif profile and profile.career_interest:
            job_role = profile.career_interest
        else:
            job_role = JobRole.objects.first()

        if not job_role:
            return Response(
                {"error": "Not Found", "detail": "Job role not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )

        language = serializer.validated_data.get("language") or (profile.preferred_language if profile else "en")
        roadmap, gap = generate_and_save_roadmap(
            learner=request.user,
            job_role=job_role,
            language=language,
            request=request,
        )
        return Response(
            {
                "roadmap": RoadmapSerializer(roadmap).data,
                "skill_gap": gap,
            },
            status=status.HTTP_201_CREATED,
        )


class RoadmapDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = (
            Roadmap.objects.filter(learner=request.user)
            .select_related("job_role")
            .prefetch_related("tasks__skill")
        )
        if request.query_params.get("history") == "true":
            return Response(RoadmapSerializer(qs, many=True).data)
        latest = qs.first()
        if not latest:
            return Response({"roadmap": None, "message": "No roadmap generated yet."})
        return Response({"roadmap": RoadmapSerializer(latest).data})


class RoadmapTaskUpdateView(APIView):
    permission_classes = [IsLearner]

    def patch(self, request, pk):
        task = RoadmapTask.objects.select_related("roadmap").filter(
            id=pk, roadmap__learner=request.user
        ).first()
        if not task:
            return Response(
                {"error": "Not Found", "detail": "Roadmap task not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        completed = request.data.get("completed")
        if completed is None or not isinstance(completed, bool):
            return Response(
                {"error": "Validation Error", "detail": "'completed' boolean is required.", "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        toggle_roadmap_task(task, completed)
        return Response(
            {
                "task": RoadmapTaskSerializer(task).data,
                "roadmap_progress": compute_roadmap_progress(task.roadmap),
            }
        )


class LearningResourceListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = LearningResourceSerializer
    pagination_class = None

    def get_queryset(self):
        qs = LearningResource.objects.select_related("skill").filter(is_free=True)
        skill = self.request.query_params.get("skill")
        if skill:
            qs = qs.filter(skill_id=skill)
        level = self.request.query_params.get("level")
        if level:
            qs = qs.filter(level=level)
        language = self.request.query_params.get("language")
        if language:
            qs = qs.filter(language=language)
        return qs
