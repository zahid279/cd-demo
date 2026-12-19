"""Auth, JWT cookie lifecycle, registration, and audit logging services."""
import uuid
from datetime import datetime, timezone as dt_timezone

import jwt
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from learners.models import LearnerProfile
from recruiters.models import RecruiterProfile

from .authentication import decode_jwt_token
from .models import AuditLog, RefreshTokenRecord, User, UserRole


def get_client_ip(request) -> str | None:
    if request is None:
        return None
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def log_audit_event(
    *,
    user=None,
    action: str,
    relevant_object: str = "",
    metadata: dict | None = None,
    request=None,
) -> AuditLog:
    """Create an immutable audit log entry."""
    return AuditLog.objects.create(
        user=user if getattr(user, "is_authenticated", False) else None,
        action=action,
        relevant_object=str(relevant_object)[:255],
        metadata=metadata or {},
        ip_address=get_client_ip(request),
    )


def issue_jwt_pair(user: User) -> tuple[str, str]:
    """Mint signed access and refresh JWTs and persist refresh JTI for revocation."""
    now = timezone.now()
    access_exp = now + settings.JWT_ACCESS_LIFETIME
    refresh_exp = now + settings.JWT_REFRESH_LIFETIME
    refresh_jti = uuid.uuid4().hex

    access_payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "token_type": "access",
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int(access_exp.timestamp()),
    }
    refresh_payload = {
        "sub": str(user.id),
        "token_type": "refresh",
        "jti": refresh_jti,
        "iat": int(now.timestamp()),
        "exp": int(refresh_exp.timestamp()),
    }

    RefreshTokenRecord.objects.create(
        jti=refresh_jti,
        user=user,
        expires_at=datetime.fromtimestamp(refresh_exp.timestamp(), tz=dt_timezone.utc),
    )

    access_token = jwt.encode(access_payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    refresh_token = jwt.encode(refresh_payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return access_token, refresh_token


def set_auth_cookies(response, access_token: str, refresh_token: str):
    """Attach HTTP-only JWT access & refresh cookies to an HTTP response."""
    cookie_kwargs = {
        "httponly": True,
        "secure": settings.JWT_COOKIE_SECURE,
        "samesite": settings.JWT_COOKIE_SAMESITE,
        "domain": settings.JWT_COOKIE_DOMAIN,
        "path": "/",
    }
    response.set_cookie(
        settings.JWT_ACCESS_COOKIE_NAME,
        access_token,
        max_age=int(settings.JWT_ACCESS_LIFETIME.total_seconds()),
        **cookie_kwargs,
    )
    response.set_cookie(
        settings.JWT_REFRESH_COOKIE_NAME,
        refresh_token,
        max_age=int(settings.JWT_REFRESH_LIFETIME.total_seconds()),
        **cookie_kwargs,
    )
    return response


def clear_auth_cookies(response):
    """Clear HTTP-only auth cookies on logout."""
    for name in (settings.JWT_ACCESS_COOKIE_NAME, settings.JWT_REFRESH_COOKIE_NAME):
        response.delete_cookie(
            name,
            path="/",
            domain=settings.JWT_COOKIE_DOMAIN,
            samesite=settings.JWT_COOKIE_SAMESITE,
        )
    return response


def revoke_refresh_token(raw_refresh_token: str | None) -> None:
    """Revoke a refresh JWT JTI if present and valid."""
    if not raw_refresh_token:
        return
    try:
        payload = decode_jwt_token(raw_refresh_token, expected_type="refresh")
    except Exception:
        return
    jti = payload.get("jti")
    if jti:
        RefreshTokenRecord.objects.filter(jti=jti, revoked_at__isnull=True).update(
            revoked_at=timezone.now()
        )


def rotate_refresh_token(raw_refresh_token: str) -> tuple[User, str, str]:
    """Validate an active refresh token, revoke it, and issue a fresh token pair."""
    payload = decode_jwt_token(raw_refresh_token, expected_type="refresh")
    jti = payload.get("jti")
    user_id = payload.get("sub")
    with transaction.atomic():
        record = (
            RefreshTokenRecord.objects.select_for_update()
            .select_related("user")
            .filter(jti=jti, user_id=user_id)
            .first()
        )
        if not record or not record.is_valid or not record.user.is_active:
            raise ValueError("Refresh token is invalid or revoked.")
        record.revoked_at = timezone.now()
        record.save(update_fields=["revoked_at"])
        access_token, refresh_token = issue_jwt_pair(record.user)
        return record.user, access_token, refresh_token


@transaction.atomic
def register_user(validated_data: dict, request=None) -> User:
    """Create a user account together with its role profile and audit log."""
    role = validated_data.get("role", UserRole.LEARNER)
    if role == UserRole.ADMIN:
        # Self-registration cannot escalate to admin.
        role = UserRole.LEARNER

    user = User.objects.create_user(
        email=validated_data["email"],
        password=validated_data["password"],
        role=role,
    )

    if role == UserRole.LEARNER:
        LearnerProfile.objects.create(
            user=user,
            display_name=validated_data.get("display_name") or user.email.split("@")[0].title(),
            preferred_language=validated_data.get("preferred_language", "en"),
            education_level=validated_data.get("education_level", ""),
            career_interest_text=validated_data.get("career_interest_text", ""),
        )
    elif role == UserRole.RECRUITER:
        RecruiterProfile.objects.create(
            user=user,
            company_name=validated_data.get("company_name") or "Independent Recruiter",
            designation=validated_data.get("designation", ""),
            company_description=validated_data.get("company_description", ""),
        )

    log_audit_event(
        user=user,
        action="user.registered",
        relevant_object=f"User:{user.id}",
        metadata={"role": role},
        request=request,
    )
    return user
