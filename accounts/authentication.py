"""HTTP-only JWT cookie authentication with CSRF enforcement."""
import jwt
from django.conf import settings
from django.contrib.auth import get_user_model
from django.middleware.csrf import CsrfViewMiddleware
from rest_framework import authentication, exceptions

User = get_user_model()


class _CSRFCheck(CsrfViewMiddleware):
    def _reject(self, request, reason):
        return reason


def enforce_csrf(request):
    """Enforce Django CSRF validation on cookie-authenticated unsafe requests."""
    check = _CSRFCheck(lambda req: None)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")


def decode_jwt_token(token: str, expected_type: str = "access") -> dict:
    """Decode and validate a SkillProof JWT token."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError as exc:
        raise exceptions.AuthenticationFailed("Token has expired.") from exc
    except jwt.InvalidTokenError as exc:
        raise exceptions.AuthenticationFailed("Invalid authentication token.") from exc

    if payload.get("token_type") != expected_type:
        raise exceptions.AuthenticationFailed("Invalid token type.")
    return payload


class JWTCookieAuthentication(authentication.BaseAuthentication):
    """Authenticate requests via the HTTP-only access JWT cookie."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.JWT_ACCESS_COOKIE_NAME)
        if not raw_token:
            return None

        payload = decode_jwt_token(raw_token, expected_type="access")
        user_id = payload.get("sub")
        if not user_id:
            raise exceptions.AuthenticationFailed("Invalid token subject.")

        try:
            user = User.objects.get(id=user_id, is_active=True)
        except User.DoesNotExist as exc:
            raise exceptions.AuthenticationFailed("User not found or inactive.") from exc

        if request.method not in ("GET", "HEAD", "OPTIONS", "TRACE"):
            enforce_csrf(request)

        return (user, payload)

    def authenticate_header(self, request):
        return "Cookie"


try:
    from drf_spectacular.extensions import OpenApiAuthenticationExtension

    class JWTCookieAuthenticationScheme(OpenApiAuthenticationExtension):
        target_class = "accounts.authentication.JWTCookieAuthentication"
        name = "cookieAuth"

        def get_security_definition(self, auto_schema):
            return {
                "type": "apiKey",
                "in": "cookie",
                "name": settings.JWT_ACCESS_COOKIE_NAME,
            }
except ImportError:
    pass
