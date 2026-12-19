"""Serializers for JobRole and JobRequiredSkill."""
from rest_framework import serializers

from skills.models import Skill

from .models import JobRequiredSkill, JobRole


class JobRequiredSkillSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)
    category = serializers.CharField(source="skill.category", read_only=True)

    class Meta:
        model = JobRequiredSkill
        fields = ["id", "skill", "skill_name", "category", "required_level", "importance_weight"]


class JobRoleSerializer(serializers.ModelSerializer):
    skill_requirements = JobRequiredSkillSerializer(many=True, read_only=True)

    class Meta:
        model = JobRole
        fields = ["id", "title", "description", "skill_requirements", "created_at"]
        read_only_fields = ["id", "created_at"]


class JobRoleWriteSerializer(serializers.ModelSerializer):
    requirements = serializers.ListField(
        child=serializers.DictField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = JobRole
        fields = ["id", "title", "description", "requirements"]

    def _sync_requirements(self, job_role: JobRole, requirements: list[dict]):
        JobRequiredSkill.objects.filter(job_role=job_role).delete()
        rows = []
        for item in requirements:
            skill_id = item.get("skill")
            if not skill_id:
                continue
            skill = Skill.objects.filter(id=skill_id).first()
            if not skill:
                continue
            rows.append(
                JobRequiredSkill(
                    job_role=job_role,
                    skill=skill,
                    required_level=item.get("required_level", "Working"),
                    importance_weight=max(1, min(5, int(item.get("importance_weight", 3)))),
                )
            )
        JobRequiredSkill.objects.bulk_create(rows)

    def create(self, validated_data):
        reqs = validated_data.pop("requirements", [])
        role = JobRole.objects.create(**validated_data)
        if reqs:
            self._sync_requirements(role, reqs)
        return role

    def update(self, instance, validated_data):
        reqs = validated_data.pop("requirements", None)
        instance.title = validated_data.get("title", instance.title)
        instance.description = validated_data.get("description", instance.description)
        instance.save()
        if reqs is not None:
            self._sync_requirements(instance, reqs)
        return instance
