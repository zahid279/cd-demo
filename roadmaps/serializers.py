"""Serializers for LearningResource, Roadmap, and RoadmapTask."""
from rest_framework import serializers

from .models import LearningResource, Roadmap, RoadmapTask
from .services import compute_roadmap_progress


class LearningResourceSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)

    class Meta:
        model = LearningResource
        fields = [
            "id",
            "skill",
            "skill_name",
            "title",
            "provider",
            "resource_url",
            "resource_type",
            "level",
            "estimated_minutes",
            "language",
            "is_free",
        ]


class RoadmapTaskSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True, default=None)

    class Meta:
        model = RoadmapTask
        fields = [
            "id",
            "roadmap",
            "skill",
            "skill_name",
            "week_number",
            "topic",
            "description",
            "description_kn",
            "resource_url",
            "estimated_time",
            "priority",
            "completed",
            "completed_at",
        ]
        read_only_fields = [
            "id",
            "roadmap",
            "skill",
            "skill_name",
            "week_number",
            "topic",
            "description",
            "description_kn",
            "resource_url",
            "estimated_time",
            "priority",
            "completed_at",
        ]


class RoadmapSerializer(serializers.ModelSerializer):
    job_role_title = serializers.CharField(source="job_role.title", read_only=True, default=None)
    tasks = RoadmapTaskSerializer(many=True, read_only=True)
    progress = serializers.SerializerMethodField()

    class Meta:
        model = Roadmap
        fields = [
            "id",
            "job_role",
            "job_role_title",
            "title",
            "summary",
            "summary_kn",
            "language",
            "generation_mode",
            "created_at",
            "progress",
            "tasks",
        ]

    def get_progress(self, obj):
        return compute_roadmap_progress(obj)


class GenerateRoadmapSerializer(serializers.Serializer):
    job_role_id = serializers.IntegerField(required=False)
    language = serializers.ChoiceField(choices=["en", "kn"], default="en", required=False)
