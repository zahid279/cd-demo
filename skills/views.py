"""Skill catalog and learner demonstrated-skills endpoints."""
from rest_framework import generics
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Skill
from .serializers import SkillSerializer
from .services import get_level_thresholds_note, get_skill_growth_summary


class SkillCatalogListView(generics.ListAPIView):
    """Public list of platform skills for frontend dropdowns and filters."""

    permission_classes = [AllowAny]
    serializer_class = SkillSerializer
    queryset = Skill.objects.all()
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        category = self.request.query_params.get("category")
        if category:
            qs = qs.filter(category__iexact=category)
        search = self.request.query_params.get("q")
        if search:
            qs = qs.filter(skill_name__icontains=search)
        return qs


class LearnerSkillsView(APIView):
    """Return the authenticated learner's demonstrated skills and historical growth."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        skills = get_skill_growth_summary(request.user)
        return Response(
            {
                "skills": skills,
                "count": len(skills),
                "scoring_guide": get_level_thresholds_note(),
            }
        )
