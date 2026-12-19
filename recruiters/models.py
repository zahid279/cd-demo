"""RecruiterProfile and SavedCandidate models."""
from django.conf import settings
from django.db import models


class RecruiterProfile(models.Model):
    """Company and role profile for a recruiter user."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="recruiter_profile",
    )
    company_name = models.CharField(max_length=160)
    designation = models.CharField(max_length=120, blank=True)
    company_description = models.TextField(blank=True)
    is_demo = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["company_name"]

    def __str__(self):
        return f"{self.company_name} ({self.user.email})"


class SavedCandidate(models.Model):
    """Candidates bookmarked by a recruiter for follow-up."""

    recruiter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_candidates",
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="saved_by_recruiters",
    )
    notes = models.TextField(blank=True)
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-saved_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["recruiter", "learner"],
                name="unique_saved_candidate",
            ),
        ]

    def __str__(self):
        return f"{self.recruiter.email} saved {self.learner.email}"
