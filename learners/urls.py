from django.urls import path

from .views import (
    LearnerDashboardView,
    LearnerProfileView,
    ProjectDetailView,
    ProjectListCreateView,
    PublicPortfolioView,
)

urlpatterns = [
    path("profile/", LearnerProfileView.as_view(), name="learner-profile"),
    path("dashboard/", LearnerDashboardView.as_view(), name="learner-dashboard"),
    path("projects/", ProjectListCreateView.as_view(), name="project-list-create"),
    path("projects/<int:pk>/", ProjectDetailView.as_view(), name="project-detail"),
    path("portfolio/<uuid:user_id>/", PublicPortfolioView.as_view(), name="public-portfolio"),
]
