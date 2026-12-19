"""LearningResource, Roadmap, and RoadmapTask models."""
from django.conf import settings
from django.core.validators import MinValueValidator, URLValidator
from django.db import models

from jobs.models import JobRole
from skills.models import Skill, SkillLevel


class LearningResource(models.Model):
    """Curated free learning resource linked to a skill."""

    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="learning_resources")
    title = models.CharField(max_length=200)
    provider = models.CharField(max_length=120)
    resource_url = models.URLField(validators=[URLValidator(schemes=["http", "https"])])
    resource_type = models.CharField(max_length=50, default="documentation")
    level = models.CharField(max_length=20, choices=SkillLevel.choices, default=SkillLevel.BEGINNER)
    estimated_minutes = models.PositiveIntegerField(default=60, validators=[MinValueValidator(5)])
    language = models.CharField(max_length=10, default="en")
    is_free = models.BooleanField(default=True)

    class Meta:
        ordering = ["skill__skill_name", "level", "title"]

    def __str__(self):
        return f"{self.title} ({self.skill.skill_name})"


class Roadmap(models.Model):
    """Personalized learning roadmap for a learner targeting a job role."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="roadmaps",
    )
    job_role = models.ForeignKey(
        JobRole,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="roadmaps",
    )
    title = models.CharField(max_length=200)
    summary = models.TextField(blank=True)
    summary_kn = models.TextField(blank=True)
    language = models.CharField(max_length=10, default="en")
    generation_mode = models.CharField(max_length=40, default="demo_rule_based")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} - {self.learner.email}"


class RoadmapTask(models.Model):
    """Individual weekly learning activity inside a Roadmap."""

    roadmap = models.ForeignKey(
        Roadmap,
        on_delete=models.CASCADE,
        related_name="tasks",
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="roadmap_tasks",
    )
    week_number = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1)])
    topic = models.CharField(max_length=200)
    description = models.TextField()
    description_kn = models.TextField(blank=True)
    resource_url = models.URLField(blank=True, validators=[URLValidator(schemes=["http", "https"])])
    estimated_time = models.PositiveIntegerField(
        default=60,
        validators=[MinValueValidator(5)],
        help_text="Estimated time in minutes.",
    )
    priority = models.PositiveSmallIntegerField(default=1, help_text="1 = highest priority.")
    completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["week_number", "priority", "id"]

    def __str__(self):
        status = "Done" if self.completed else "Pending"
        return f"Week {self.week_number}: {self.topic} [{status}]"
