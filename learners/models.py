"""LearnerProfile and Project portfolio models."""
from django.conf import settings
from django.core.validators import FileExtensionValidator, URLValidator
from django.db import models

from jobs.models import JobRole
from skills.models import Skill


class ProfileVisibility(models.TextChoices):
    PRIVATE = "private", "Private (only you)"
    RECRUITERS = "recruiters", "Visible to verified recruiters"
    PUBLIC = "public", "Public portfolio"


class SupportedLanguage(models.TextChoices):
    ENGLISH = "en", "English"
    KANNADA = "kn", "Kannada"


class LearnerProfile(models.Model):
    """Extended profile data for a learner user."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learner_profile",
    )
    display_name = models.CharField(max_length=150)
    education_level = models.CharField(max_length=120, blank=True)
    preferred_language = models.CharField(
        max_length=10,
        choices=SupportedLanguage.choices,
        default=SupportedLanguage.ENGLISH,
    )
    career_interest = models.ForeignKey(
        JobRole,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="interested_learners",
    )
    career_interest_text = models.CharField(max_length=150, blank=True)
    bio = models.TextField(blank=True)
    profile_visibility = models.CharField(
        max_length=20,
        choices=ProfileVisibility.choices,
        default=ProfileVisibility.RECRUITERS,
    )
    accessibility_accommodations = models.JSONField(
        default=dict,
        blank=True,
        help_text="e.g. {'extra_time_percent': 25, 'simplified_language': false, 'screen_reader': false}",
    )
    is_demo = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_name"]

    def __str__(self):
        return f"{self.display_name} ({self.user.email})"


class Project(models.Model):
    """Practical portfolio project submitted by a learner as supporting evidence."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="projects",
    )
    title = models.CharField(max_length=180)
    description = models.TextField()
    repository_url = models.URLField(
        blank=True,
        validators=[URLValidator(schemes=["http", "https"])],
    )
    evidence_file = models.FileField(
        upload_to="project_evidence/%Y/%m/",
        blank=True,
        null=True,
        validators=[
            FileExtensionValidator(
                allowed_extensions=["pdf", "png", "jpg", "jpeg", "webp", "zip", "txt", "md", "py", "sql"]
            )
        ],
    )
    skills = models.ManyToManyField(Skill, blank=True, related_name="projects")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.title} - {self.learner.email}"
