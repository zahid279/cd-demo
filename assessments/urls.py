from django.urls import path

from .views import (
    AppealListCreateView,
    AssessmentDetailView,
    AssessmentHistoryView,
    AssessmentListView,
    AssessmentRunView,
    AssessmentStartView,
    SubmissionCreateView,
    SubmissionDraftListView,
    SubmissionDraftView,
    SubmissionResultView,
)

urlpatterns = [
    path("assessments/", AssessmentListView.as_view(), name="assessment-list"),
    path("assessments/start/", AssessmentStartView.as_view(), name="assessment-start"),
    path("assessments/<int:pk>/", AssessmentDetailView.as_view(), name="assessment-detail"),
    path("assessments/<int:pk>/run/", AssessmentRunView.as_view(), name="assessment-run"),
    path("submissions/draft/", SubmissionDraftView.as_view(), name="submission-draft"),
    path("submissions/drafts/", SubmissionDraftListView.as_view(), name="submission-draft-list"),
    path("submissions/", SubmissionCreateView.as_view(), name="submission-create"),
    path("submissions/<int:pk>/result/", SubmissionResultView.as_view(), name="submission-result"),
    path("assessment-history/", AssessmentHistoryView.as_view(), name="assessment-history"),
    path("appeals/", AppealListCreateView.as_view(), name="appeal-list-create"),
]
