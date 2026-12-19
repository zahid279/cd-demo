from django.urls import path

from .views import (
    CredentialDetailView,
    CredentialIssueView,
    CredentialListView,
    CredentialPublicKeyView,
    CredentialRevokeView,
    PublicVerifyCredentialView,
)

urlpatterns = [
    path("credentials/", CredentialListView.as_view(), name="credential-list"),
    path("credentials/issue/", CredentialIssueView.as_view(), name="credential-issue"),
    path("credentials/public-key/", CredentialPublicKeyView.as_view(), name="credential-public-key"),
    path("credentials/<str:identifier>/", CredentialDetailView.as_view(), name="credential-detail"),
    path("credentials/<str:identifier>/revoke/", CredentialRevokeView.as_view(), name="credential-revoke"),
    path("verify/<str:credential_id>/", PublicVerifyCredentialView.as_view(), name="credential-verify"),
]
