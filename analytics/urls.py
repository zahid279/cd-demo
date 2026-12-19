from django.urls import path

from .views import (
    AdminAppealListView,
    AdminAppealResolveView,
    AdminAssessmentDetailView,
    AdminAssessmentListCreateView,
    AdminAuditLogListView,
    AdminFlaggedSubmissionListView,
    AdminFlaggedSubmissionReviewView,
    AdminJobRoleDetailView,
    AdminJobRoleListCreateView,
    AdminOverviewView,
    AdminQuestionDetailView,
    AdminQuestionListCreateView,
    AdminSkillDetailView,
    AdminSkillListCreateView,
    AdminUserDetailView,
    AdminUserListView,
)

urlpatterns = [
    path("admin/overview/", AdminOverviewView.as_view(), name="admin-overview"),
    path("admin/users/", AdminUserListView.as_view(), name="admin-users"),
    path("admin/users/<uuid:pk>/", AdminUserDetailView.as_view(), name="admin-user-detail"),
    path("admin/skills/", AdminSkillListCreateView.as_view(), name="admin-skills"),
    path("admin/skills/<int:pk>/", AdminSkillDetailView.as_view(), name="admin-skill-detail"),
    path("admin/job-roles/", AdminJobRoleListCreateView.as_view(), name="admin-job-roles"),
    path("admin/job-roles/<int:pk>/", AdminJobRoleDetailView.as_view(), name="admin-job-role-detail"),
    path("admin/assessments/", AdminAssessmentListCreateView.as_view(), name="admin-assessments"),
    path("admin/assessments/<int:pk>/", AdminAssessmentDetailView.as_view(), name="admin-assessment-detail"),
    path("admin/questions/", AdminQuestionListCreateView.as_view(), name="admin-questions"),
    path("admin/questions/<int:pk>/", AdminQuestionDetailView.as_view(), name="admin-question-detail"),
    path("admin/flagged-submissions/", AdminFlaggedSubmissionListView.as_view(), name="admin-flagged"),
    path(
        "admin/flagged-submissions/<int:pk>/review/",
        AdminFlaggedSubmissionReviewView.as_view(),
        name="admin-flagged-review",
    ),
    path("admin/appeals/", AdminAppealListView.as_view(), name="admin-appeals"),
    path("admin/appeals/<int:pk>/resolve/", AdminAppealResolveView.as_view(), name="admin-appeal-resolve"),
    path("admin/audit-logs/", AdminAuditLogListView.as_view(), name="admin-audit-logs"),
]
