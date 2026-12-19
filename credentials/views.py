"""Credential listing, issuance, revocation, public key export, and public verification."""
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserRole
from accounts.permissions import IsLearner

from .models import Credential
from .serializers import CredentialSerializer, IssueCredentialSerializer, RevokeCredentialSerializer
from .services import get_public_key_pem, issue_credential, revoke_credential, verify_credential


def _lookup_credential(identifier: str) -> Credential | None:
    qs = Credential.objects.select_related("skill", "learner")
    if identifier.isdigit():
        found = qs.filter(id=int(identifier)).first()
        if found:
            return found
    return qs.filter(credential_id=identifier).first()


class CredentialListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == UserRole.ADMIN or request.user.is_staff:
            qs = Credential.objects.select_related("skill", "learner").all()
        else:
            qs = Credential.objects.select_related("skill", "learner").filter(learner=request.user)
        return Response(CredentialSerializer(qs, many=True).data)


class CredentialIssueView(APIView):
    permission_classes = [IsLearner]

    def post(self, request):
        serializer = IssueCredentialSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        skill = serializer.validated_data["skill"]
        skill_result = serializer.validated_data.get("skill_result")
        if skill_result and (skill_result.learner_id != request.user.id or skill_result.skill_id != skill.id):
            return Response(
                {"error": "Permission Denied", "detail": "Invalid skill result reference.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        try:
            credential = issue_credential(
                learner=request.user,
                skill=skill,
                skill_result=skill_result,
                request=request,
            )
        except ValueError as exc:
            return Response(
                {"error": "Validation Error", "detail": str(exc), "fields": {}},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(CredentialSerializer(credential).data, status=status.HTTP_201_CREATED)


class CredentialDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, identifier):
        credential = _lookup_credential(identifier)
        if not credential:
            return Response(
                {"error": "Not Found", "detail": "Credential not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        is_owner = credential.learner_id == request.user.id
        is_admin = request.user.role == UserRole.ADMIN or request.user.is_staff
        is_recruiter = request.user.role == UserRole.RECRUITER
        if not (is_owner or is_admin or is_recruiter):
            return Response(
                {"error": "Permission Denied", "detail": "You cannot view this credential.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(CredentialSerializer(credential).data)


class CredentialRevokeView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, identifier):
        credential = _lookup_credential(identifier)
        if not credential:
            return Response(
                {"error": "Not Found", "detail": "Credential not found.", "fields": {}},
                status=status.HTTP_404_NOT_FOUND,
            )
        is_owner = credential.learner_id == request.user.id
        is_admin = request.user.role == UserRole.ADMIN or request.user.is_staff
        if not (is_owner or is_admin):
            return Response(
                {"error": "Permission Denied", "detail": "Only the owner or an admin can revoke this credential.", "fields": {}},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = RevokeCredentialSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        revoke_credential(
            credential=credential,
            actor=request.user,
            reason=serializer.validated_data.get("reason", ""),
            request=request,
        )
        return Response(CredentialSerializer(credential).data)


class CredentialPublicKeyView(APIView):
    """Export only the public Ed25519 key for independent verification."""

    permission_classes = [AllowAny]

    def get(self, _request):
        return Response({"algorithm": "Ed25519", "public_key_pem": get_public_key_pem()})


class PublicVerifyCredentialView(APIView):
    """Public verification API determining authenticity, tampering, and revocation."""

    permission_classes = [AllowAny]

    def get(self, _request, credential_id):
        result = verify_credential(credential_id)
        http_status = status.HTTP_200_OK if result["found"] else status.HTTP_404_NOT_FOUND
        return Response(result, status=http_status)
