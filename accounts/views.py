"""Authentication views using HTTP-only JWT cookies + CSRF protection."""
from django.conf import settings
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .serializers import ChangePasswordSerializer, LoginSerializer, RegisterSerializer, UserSummarySerializer
from .services import (
    clear_auth_cookies,
    issue_jwt_pair,
    log_audit_event,
    register_user,
    revoke_refresh_token,
    rotate_refresh_token,
    set_auth_cookies,
)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfTokenView(APIView):
    """Issue a Django CSRF cookie so separate SPA clients can send X-CSRFToken."""

    permission_classes = [AllowAny]

    @extend_schema(responses={200: {"type": "object", "properties": {"csrfToken": {"type": "string"}}}})
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(request=RegisterSerializer, responses={201: UserSummarySerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = register_user(serializer.validated_data, request=request)
        access_token, refresh_token = issue_jwt_pair(user)
        response = Response(
            {
                "message": "Account created successfully.",
                "user": UserSummarySerializer(user).data,
                "csrfToken": get_token(request),
            },
            status=status.HTTP_201_CREATED,
        )
        return set_auth_cookies(response, access_token, refresh_token)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    @extend_schema(request=LoginSerializer, responses={200: UserSummarySerializer})
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        access_token, refresh_token = issue_jwt_pair(user)
        log_audit_event(
            user=user,
            action="user.login",
            relevant_object=f"User:{user.id}",
            request=request,
        )
        response = Response(
            {
                "message": "Logged in successfully.",
                "user": UserSummarySerializer(user).data,
                "csrfToken": get_token(request),
            }
        )
        return set_auth_cookies(response, access_token, refresh_token)


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        if not raw_refresh:
            return Response(
                {"error": "Authentication Required", "detail": "Refresh cookie missing.", "fields": {}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        try:
            user, access_token, refresh_token = rotate_refresh_token(raw_refresh)
        except Exception:
            response = Response(
                {"error": "Authentication Required", "detail": "Refresh token expired or revoked.", "fields": {}},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            return clear_auth_cookies(response)
        response = Response(
            {
                "message": "Session refreshed.",
                "user": UserSummarySerializer(user).data,
            }
        )
        return set_auth_cookies(response, access_token, refresh_token)


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME)
        revoke_refresh_token(raw_refresh)
        if request.user and request.user.is_authenticated:
            log_audit_event(
                user=request.user,
                action="user.logout",
                relevant_object=f"User:{request.user.id}",
                request=request,
            )
        response = Response({"message": "Logged out successfully."})
        return clear_auth_cookies(response)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserSummarySerializer})
    def get(self, request):
        return Response(UserSummarySerializer(request.user).data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if not user.check_password(serializer.validated_data["current_password"]):
            return Response(
                {
                    "error": "Validation Error",
                    "detail": "Current password is incorrect.",
                    "fields": {"current_password": ["Current password is incorrect."]},
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        log_audit_event(
            user=user,
            action="user.password_changed",
            relevant_object=f"User:{user.id}",
            request=request,
        )
        return Response({"message": "Password updated successfully."})
