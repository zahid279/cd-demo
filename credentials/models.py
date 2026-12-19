"""Cryptographically signed verifiable Credential model."""
from django.conf import settings
from django.db import models
from django.utils import timezone

from skills.models import Skill, SkillResult


class Credential(models.Model):
    """Ed25519-signed verifiable skill credential."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="credentials",
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.CASCADE,
        related_name="credentials",
    )
    skill_result = models.ForeignKey(
        SkillResult,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="credentials",
    )
    credential_id = models.CharField(max_length=64, unique=True, db_index=True)
    signed_payload = models.JSONField()
    canonical_payload = models.TextField(
        help_text="Exact canonical UTF-8 JSON string that was cryptographically signed.",
    )
    signature = models.TextField(help_text="Base64-encoded Ed25519 signature.")
    signing_key_id = models.CharField(max_length=80, default="skillproof-ed25519-v1")
    algorithm = models.CharField(max_length=32, default="Ed25519")
    issued_at = models.DateTimeField(default=timezone.now, db_index=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revocation_reason = models.CharField(max_length=255, blank=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["-issued_at"]
        indexes = [
            models.Index(fields=["learner", "skill"]),
            models.Index(fields=["credential_id"]),
        ]

    @property
    def is_revoked(self) -> bool:
        return self.revoked_at is not None

    def __str__(self):
        state = "REVOKED" if self.is_revoked else "ACTIVE"
        return f"{self.credential_id} - {self.skill.skill_name} ({state})"
