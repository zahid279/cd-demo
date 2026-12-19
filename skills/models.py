"""Skill taxonomy and immutable learner SkillResult history models."""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify


class SkillLevel(models.TextChoices):
    BEGINNER = "Beginner", "Beginner (0-39)"
    WORKING = "Working", "Working (40-74)"
    STRONG = "Strong", "Strong (75-100)"


SKILL_LEVEL_ORDER = {
    SkillLevel.BEGINNER: 1,
    SkillLevel.WORKING: 2,
    SkillLevel.STRONG: 3,
}


def compute_skill_level(score: float) -> str:
    """Map 0-100 rubric score to initial SkillProof level thresholds.

    NOTE: These thresholds are platform MVP baselines, NOT industry-certified standards.
    """
    if score >= 75:
        return SkillLevel.STRONG
    if score >= 40:
        return SkillLevel.WORKING
    return SkillLevel.BEGINNER


class Skill(models.Model):
    """Core technical or analytical skill tracked on SkillProof AI."""

    skill_name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    category = models.CharField(max_length=100, db_index=True)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["category", "skill_name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.skill_name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.skill_name


class SkillResult(models.Model):
    """Historical snapshot of a learner's demonstrated skill score.

    Rows are append-only so progress over time is never overwritten.
    """

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="skill_results",
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.CASCADE,
        related_name="skill_results",
    )
    score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    level = models.CharField(max_length=20, choices=SkillLevel.choices)
    evidence_reference = models.CharField(max_length=255)
    evaluation_version = models.CharField(max_length=40, default="rubric-v1.0")
    evaluation_mode = models.CharField(max_length=40, default="demo_rule_based")
    assessment_date = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-assessment_date", "-id"]
        indexes = [
            models.Index(fields=["learner", "skill", "-assessment_date"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(score__gte=0) & models.Q(score__lte=100),
                name="skill_result_score_range",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.level:
            self.level = compute_skill_level(float(self.score))
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.learner.email} - {self.skill.skill_name}: {self.score} ({self.level})"
