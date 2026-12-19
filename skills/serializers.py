"""Serializers for Skill and SkillResult."""
from rest_framework import serializers

from .models import Skill, SkillResult


class SkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = Skill
        fields = ["id", "skill_name", "slug", "category", "description"]
        read_only_fields = ["id", "slug"]


class SkillResultSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)
    category = serializers.CharField(source="skill.category", read_only=True)

    class Meta:
        model = SkillResult
        fields = [
            "id",
            "skill",
            "skill_name",
            "category",
            "score",
            "level",
            "evidence_reference",
            "evaluation_version",
            "evaluation_mode",
            "assessment_date",
        ]
        read_only_fields = fields
