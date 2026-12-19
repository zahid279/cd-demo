"""JobRole and JobRequiredSkill models."""
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from skills.models import Skill, SkillLevel


class JobRole(models.Model):
    """Target career role with skill proficiency requirements."""

    title = models.CharField(max_length=150, unique=True)
    description = models.TextField()
    required_skills = models.ManyToManyField(
        Skill,
        through="JobRequiredSkill",
        related_name="job_roles",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


class JobRequiredSkill(models.Model):
    """Required proficiency level for a skill within a job role."""

    job_role = models.ForeignKey(
        JobRole,
        on_delete=models.CASCADE,
        related_name="skill_requirements",
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.CASCADE,
        related_name="job_requirements",
    )
    required_level = models.CharField(
        max_length=20,
        choices=SkillLevel.choices,
        default=SkillLevel.WORKING,
    )
    importance_weight = models.PositiveSmallIntegerField(
        default=3,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        help_text="1 (nice to have) to 5 (core requirement)",
    )

    class Meta:
        ordering = ["-importance_weight", "skill__skill_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["job_role", "skill"],
                name="unique_job_role_skill",
            ),
        ]

    def __str__(self):
        return f"{self.job_role.title} -> {self.skill.skill_name} ({self.required_level})"
