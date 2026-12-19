from django.urls import path

from .views import (
    LearningResourceListView,
    RoadmapDetailView,
    RoadmapGenerateView,
    RoadmapTaskUpdateView,
)

urlpatterns = [
    path("roadmap/generate/", RoadmapGenerateView.as_view(), name="roadmap-generate"),
    path("roadmap/", RoadmapDetailView.as_view(), name="roadmap-detail"),
    path("roadmap/tasks/<int:pk>/", RoadmapTaskUpdateView.as_view(), name="roadmap-task-update"),
    path("resources/", LearningResourceListView.as_view(), name="learning-resources"),
]
