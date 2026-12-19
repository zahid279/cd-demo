from django.urls import path

from .views import (
    CandidateDetailView,
    CandidateSearchView,
    RecruiterProfileView,
    SavedCandidateDeleteView,
    SavedCandidateListCreateView,
)

urlpatterns = [
    path("recruiter/profile/", RecruiterProfileView.as_view(), name="recruiter-profile"),
    path("recruiter/candidates/", CandidateSearchView.as_view(), name="recruiter-candidates"),
    path("recruiter/candidates/<uuid:learner_id>/", CandidateDetailView.as_view(), name="recruiter-candidate-detail"),
    path("recruiter/saved-candidates/", SavedCandidateListCreateView.as_view(), name="recruiter-saved-candidates"),
    path(
        "recruiter/saved-candidates/<uuid:learner_id>/",
        SavedCandidateDeleteView.as_view(),
        name="recruiter-saved-candidate-delete",
    ),
]
