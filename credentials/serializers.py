"""Serializers for verifiable Credential records."""
from rest_framework import serializers

from skills.models import Skill, SkillResult

from .models import Credential


class CredentialSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)
    is_revoked = serializers.BooleanField(read_only=True)
    api_verify_url = serializers.SerializerMethodField()

    class Meta:
        model = Credential
        fields = [
            "id",
            "credential_id",
            "skill",
            "skill_name",
            "skill_result",
            "signed_payload",
            "signature",
            "signing_key_id",
            "algorithm",
            "issued_at",
            "revoked_at",
            "revocation_reason",
            "is_revoked",
            "is_demo",
            "api_verify_url",
        ]
        read_only_fields = fields

    def get_api_verify_url(self, obj):
        return f"/api/verify/{obj.credential_id}/"


class IssueCredentialSerializer(serializers.Serializer):
    skill_id = serializers.PrimaryKeyRelatedField(queryset=Skill.objects.all(), source="skill")
    skill_result_id = serializers.PrimaryKeyRelatedField(
        queryset=SkillResult.objects.all(),
        source="skill_result",
        required=False,
        allow_null=True,
    )


class RevokeCredentialSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=255, required=False, default="Revoked by authorized user.")
