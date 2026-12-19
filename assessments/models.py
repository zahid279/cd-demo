"""Assessment, Question, Submission, AssessmentResult, and AssessmentAppeal models."""
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from skills.models import Skill, SkillLevel


DEFAULT_RUBRIC = {
    "correctness": 40,
    "reasoning": 30,
    "efficiency": 20,
    "explanation": 10,
}


class AssessmentType(models.TextChoices):
    CODING = "coding", "Coding Challenge"
    CASE_STUDY = "case_study", "Case Study"
    MIXED = "mixed", "Mixed Practical"


class DifficultyLevel(models.TextChoices):
    EASY = "easy", "Easy"
    MEDIUM = "medium", "Medium"
    HARD = "hard", "Hard"


class QuestionType(models.TextChoices):
    CODING = "coding", "Coding"
    CASE_STUDY = "case_study", "Case Study"
    SHORT_ANSWER = "short_answer", "Short Answer"


class SubmissionStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SUBMITTED = "submitted", "Submitted"
    EVALUATED = "evaluated", "Evaluated"
    FLAGGED = "flagged", "Flagged for Review"
    UNDER_REVIEW = "under_review", "Under Human Review"
    APPEALED = "appealed", "Appealed"


class AppealStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    UNDER_REVIEW = "under_review", "Under Review"
    UPHELD = "upheld", "Original Score Upheld"
    REASSESSMENT_GRANTED = "reassessment_granted", "Reassessment Granted"
    RESOLVED = "resolved", "Resolved"


class Assessment(models.Model):
    """Practical assessment configured with an explicit 100-point rubric."""

    title = models.CharField(max_length=200)
    assessment_type = models.CharField(
        max_length=30,
        choices=AssessmentType.choices,
        default=AssessmentType.CODING,
    )
    skill = models.ForeignKey(
        Skill,
        on_delete=models.CASCADE,
        related_name="assessments",
    )
    difficulty = models.CharField(
        max_length=20,
        choices=DifficultyLevel.choices,
        default=DifficultyLevel.MEDIUM,
    )
    equivalent_group = models.CharField(
        max_length=80,
        blank=True,
        db_index=True,
        help_text="Group slug for randomized equivalent challenges.",
    )
    instructions = models.TextField()
    instructions_kn = models.TextField(blank=True, help_text="Optional Kannada instructions.")
    evaluation_rubric = models.JSONField(default=dict)
    duration = models.PositiveIntegerField(
        default=30,
        validators=[MinValueValidator(5), MaxValueValidator(240)],
        help_text="Duration in minutes.",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["skill__skill_name", "difficulty", "title"]
        indexes = [
            models.Index(fields=["skill", "difficulty", "is_active"]),
        ]

    def clean(self):
        rubric = self.evaluation_rubric or DEFAULT_RUBRIC
        required_keys = {"correctness", "reasoning", "efficiency", "explanation"}
        if not isinstance(rubric, dict) or set(rubric.keys()) != required_keys:
            raise ValidationError(
                {"evaluation_rubric": "Rubric must contain correctness, reasoning, efficiency, explanation."}
            )
        total = sum(float(rubric[k]) for k in required_keys)
        if abs(total - 100.0) > 0.01:
            raise ValidationError({"evaluation_rubric": f"Rubric weights must sum to 100 (got {total})."})

    def get_rubric(self) -> dict:
        rubric = self.evaluation_rubric
        if isinstance(rubric, dict) and {"correctness", "reasoning", "efficiency", "explanation"} <= set(rubric):
            return {k: float(rubric[k]) for k in ("correctness", "reasoning", "efficiency", "explanation")}
        return {k: float(v) for k, v in DEFAULT_RUBRIC.items()}

    def __str__(self):
        return f"{self.title} [{self.skill.skill_name} - {self.difficulty}]"


class Question(models.Model):
    """Question or coding task belonging to an Assessment."""

    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.CASCADE,
        related_name="questions",
    )
    question_text = models.TextField()
    question_text_kn = models.TextField(blank=True)
    question_type = models.CharField(
        max_length=30,
        choices=QuestionType.choices,
        default=QuestionType.CODING,
    )
    starter_code = models.TextField(blank=True)
    # Never serialized to learners or public APIs
    expected_answer = models.TextField(blank=True)
    # JSON list: [{"function_name": "solve", "args": [...], "expected": ..., "is_hidden": false}]
    test_cases = models.JSONField(default=list, blank=True)
    # JSON list of rubric concepts used by rule-based evaluation fallback
    expected_concepts = models.JSONField(default=list, blank=True)
    marks = models.PositiveIntegerField(default=100, validators=[MinValueValidator(1)])
    order = models.PositiveSmallIntegerField(default=1)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"Q{self.order} ({self.question_type}) - {self.assessment.title}"


class Submission(models.Model):
    """Learner attempt for an assessment. Previous attempts are preserved."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    question = models.ForeignKey(
        Question,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submissions",
    )
    submitted_answer = models.TextField(blank=True)
    submitted_code = models.TextField(blank=True)
    language_used = models.CharField(max_length=10, default="en")
    draft_saved_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(default=timezone.now, db_index=True)
    status = models.CharField(
        max_length=25,
        choices=SubmissionStatus.choices,
        default=SubmissionStatus.SUBMITTED,
    )
    attempt_number = models.PositiveIntegerField(default=1)
    # Idempotency key for low-connectivity offline retry synchronization
    client_request_id = models.CharField(max_length=100, unique=True, null=True, blank=True)
    # Fairness / anti-cheating flags (flags trigger human review only, never auto-disqualify)
    similarity_score = models.FloatField(default=0.0)
    similarity_flag = models.BooleanField(default=False)
    flagged_reason = models.TextField(blank=True)
    accommodation_applied = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-submitted_at", "-id"]
        indexes = [
            models.Index(fields=["learner", "assessment", "-submitted_at"]),
            models.Index(fields=["similarity_flag", "status"]),
        ]

    def __str__(self):
        return f"Submission #{self.id} by {self.learner.email} - {self.assessment.title} (attempt {self.attempt_number})"


class AssessmentResult(models.Model):
    """Explainable rubric breakdown and feedback linked to one Submission."""

    submission = models.OneToOneField(
        Submission,
        on_delete=models.CASCADE,
        related_name="result",
    )
    total_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    correctness_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    reasoning_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    efficiency_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    explanation_score = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    skill_level = models.CharField(max_length=20, choices=SkillLevel.choices)
    feedback = models.TextField()
    feedback_kn = models.TextField(blank=True)
    rubric_weights_used = models.JSONField(default=dict)
    evidence_summary = models.JSONField(default=dict)
    evaluation_version = models.CharField(max_length=40, default="rubric-v1.0")
    evaluation_mode = models.CharField(
        max_length=40,
        default="demo_rule_based",
        help_text="demo_rule_based | live_gemini | live_openai | human_reviewed",
    )
    evaluated_at = models.DateTimeField(default=timezone.now)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_results",
    )
    reviewer_notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-evaluated_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(total_score__gte=0) & models.Q(total_score__lte=100),
                name="assessment_result_total_range",
            ),
        ]

    def __str__(self):
        return f"Result for Submission #{self.submission_id}: {self.total_score}/100 ({self.skill_level})"


class AssessmentAppeal(models.Model):
    """Fairness appeal allowing learners to request human review or reassessment."""

    submission = models.ForeignKey(
        Submission,
        on_delete=models.CASCADE,
        related_name="appeals",
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="appeals",
    )
    reason = models.TextField()
    status = models.CharField(
        max_length=30,
        choices=AppealStatus.choices,
        default=AppealStatus.PENDING,
    )
    reviewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="resolved_appeals",
    )
    resolution_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Appeal #{self.id} for Submission #{self.submission_id} ({self.status})"
