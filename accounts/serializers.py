"""Serializers for authentication, user summary, and audit logs."""
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import AuditLog, User, UserRole


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=[UserRole.LEARNER, UserRole.RECRUITER],
        default=UserRole.LEARNER,
    )
    display_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    preferred_language = serializers.ChoiceField(choices=["en", "kn"], default="en", required=False)
    education_level = serializers.CharField(max_length=120, required=False, allow_blank=True)
    career_interest_text = serializers.CharField(max_length=150, required=False, allow_blank=True)
    company_name = serializers.CharField(max_length=160, required=False, allow_blank=True)
    designation = serializers.CharField(max_length=120, required=False, allow_blank=True)
    company_description = serializers.CharField(required=False, allow_blank=True)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        user = authenticate(email=email, password=password)
        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is currently disabled.")
        attrs["user"] = user
        return attrs


class UserSummarySerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()
    preferred_language = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "role",
            "is_active",
            "is_demo",
            "date_joined",
            "display_name",
            "company_name",
            "preferred_language",
        ]
        read_only_fields = fields

    def get_display_name(self, obj):
        profile = getattr(obj, "learner_profile", None)
        if profile:
            return profile.display_name
        rec = getattr(obj, "recruiter_profile", None)
        if rec:
            return rec.company_name
        return obj.email.split("@")[0]

    def get_company_name(self, obj):
        rec = getattr(obj, "recruiter_profile", None)
        return rec.company_name if rec else None

    def get_preferred_language(self, obj):
        profile = getattr(obj, "learner_profile", None)
        return profile.preferred_language if profile else "en"


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": ["New passwords do not match."]})
        validate_password(attrs["new_password"])
        return attrs


class AuditLogSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = ["id", "user", "user_email", "action", "timestamp", "relevant_object", "metadata", "ip_address"]
        read_only_fields = fields
