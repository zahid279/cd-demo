from django.urls import path

from .views import JobRoleDetailView, JobRoleListView, SkillGapAnalysisView

urlpatterns = [
    path("jobs/", JobRoleListView.as_view(), name="job-role-list"),
    path("jobs/<int:pk>/", JobRoleDetailView.as_view(), name="job-role-detail"),
    path("skill-gap/", SkillGapAnalysisView.as_view(), name="skill-gap-analysis"),
]
