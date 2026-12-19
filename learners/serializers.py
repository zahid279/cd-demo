"""Serializers for LearnerProfile and Project portfolio."""
from rest_framework import serializers

from skills.models import Skill

from .models import LearnerProfile, Project


class LearnerProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    user_id = serializers.UUIDField(source="user.id", read_only=True)
    career_interest_title = serializers.CharField(
        source="career_interest.title", read_only=True, default=None
    )

    class Meta:
        model = LearnerProfile
        fields = [
            "id",
            "user_id",
            "email",
            "display_name",
            "education_level",
            "preferred_language",
            "career_interest",
            "career_interest_title",
            "career_interest_text",
            "bio",
            "profile_visibility",
            "accessibility_accommodations",
            "is_demo",
            "updated_at",
        ]
        read_only_fields = ["id", "user_id", "email", "is_demo", "updated_at"]

    def validate_accessibility_accommodations(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Accessibility accommodations must be a JSON object.")
        if "extra_time_percent" in value:
            try:
                pct = int(value["extra_time_percent"])
            except (TypeError, ValueError) as exc:
                raise serializers.ValidationError("extra_time_percent must be an integer.") from exc
            if not (0 <= pct <= 100):
                raise serializers.ValidationError("extra_time_percent must be between 0 and 100.")
            value["extra_time_percent"] = pct
        return value


class ProjectSerializer(serializers.ModelSerializer):
    skill_names = serializers.SerializerMethodField()
    skill_ids = serializers.PrimaryKeyRelatedField(
        source="skills",
        many=True,
        queryset=Skill.objects.all(),
        required=False,
    )

    class Meta:
        model = Project
        fields = [
            "id",
            "title",
            "description",
            "repository_url",
            "evidence_file",
            "skill_ids",
            "skill_names",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "skill_names", "created_at", "updated_at"]

    def get_skill_names(self, obj):
        return [s.skill_name for s in obj.skills.all()]
