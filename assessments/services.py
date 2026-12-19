"""Transactional assessment lifecycle: start, draft save, submit, evaluate, review, appeal."""
import random

from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from accounts.services import log_audit_event
from ai_engine.services import evaluate_submission_with_rubric, select_adaptive_difficulty
from skills.models import SkillResult, compute_skill_level
from skills.services import record_skill_result

from .code_runner import run_coding_test_cases
from .models import (
    AppealStatus,
    Assessment,
    AssessmentAppeal,
    AssessmentResult,
    Question,
    Submission,
    SubmissionStatus,
)
from .similarity import check_submission_similarity


def get_learner_accommodations(learner) -> tuple[dict, int]:
    """Read learner accessibility accommodations and return (config, adjusted_duration_minutes)."""
    profile = getattr(learner, "learner_profile", None)
    accommodations = dict(getattr(profile, "accessibility_accommodations", {}) or {})
    extra_pct = int(accommodations.get("extra_time_percent", 0) or 0)
    extra_pct = max(0, min(100, extra_pct))
    return accommodations, extra_pct


def start_assessment(
    *,
    learner,
    assessment_id: int | None = None,
    skill_id: int | None = None,
    adaptive: bool = True,
    request=None,
) -> tuple[Assessment, dict]:
    """Select an assessment (supporting adaptive difficulty & randomized equivalent variants)."""
    if assessment_id:
        base = Assessment.objects.select_related("skill").get(id=assessment_id, is_active=True)
        # Randomize among active equivalent variants if present
        if base.equivalent_group:
            variants = list(
                Assessment.objects.select_related("skill").filter(
                    equivalent_group=base.equivalent_group,
                    is_active=True,
                )
            )
            chosen = random.choice(variants) if variants else base
        else:
            chosen = base
    elif skill_id:
        recent_scores = list(
            SkillResult.objects.filter(learner=learner, skill_id=skill_id)
            .order_by("-assessment_date", "-id")
            .values_list("score", flat=True)[:3]
        )
        target_difficulty = select_adaptive_difficulty([float(s) for s in recent_scores]) if adaptive else "medium"
        pool = list(
            Assessment.objects.select_related("skill").filter(
                skill_id=skill_id, difficulty=target_difficulty, is_active=True
            )
        )
        if not pool:
            pool = list(Assessment.objects.select_related("skill").filter(skill_id=skill_id, is_active=True))
        if not pool:
            raise Assessment.DoesNotExist("No active assessments found for the selected skill.")
        chosen = random.choice(pool)
    else:
        raise ValueError("Provide either assessment_id or skill_id.")

    accommodations, extra_pct = get_learner_accommodations(learner)
    effective_duration = int(round(chosen.duration * (1 + extra_pct / 100.0)))

    log_audit_event(
        user=learner,
        action="assessment.started",
        relevant_object=f"Assessment:{chosen.id}",
        metadata={
            "skill": chosen.skill.skill_name,
            "difficulty": chosen.difficulty,
            "effective_duration": effective_duration,
            "adaptive": adaptive,
        },
        request=request,
    )

    return chosen, {
        "base_duration_minutes": chosen.duration,
        "effective_duration_minutes": effective_duration,
        "accommodations": accommodations,
    }


def save_submission_draft(
    *,
    learner,
    assessment: Assessment,
    question: Question | None = None,
    submitted_answer: str = "",
    submitted_code: str = "",
    language_used: str = "en",
    client_request_id: str | None = None,
) -> Submission:
    """Persist or update a draft submission for low-connectivity resume support."""
    if client_request_id:
        existing = Submission.objects.filter(client_request_id=client_request_id, learner=learner).first()
        if existing and existing.status != SubmissionStatus.DRAFT:
            return existing

    draft = Submission.objects.filter(
        learner=learner,
        assessment=assessment,
        status=SubmissionStatus.DRAFT,
    ).first()
    now = timezone.now()
    if draft:
        draft.question = question or draft.question
        draft.submitted_answer = submitted_answer
        draft.submitted_code = submitted_code
        draft.language_used = language_used
        draft.draft_saved_at = now
        if client_request_id and not draft.client_request_id:
            draft.client_request_id = client_request_id
        draft.save()
        return draft

    last_attempt = (
        Submission.objects.filter(learner=learner, assessment=assessment).aggregate(m=Max("attempt_number"))["m"]
        or 0
    )
    return Submission.objects.create(
        learner=learner,
        assessment=assessment,
        question=question,
        submitted_answer=submitted_answer,
        submitted_code=submitted_code,
        language_used=language_used,
        draft_saved_at=now,
        status=SubmissionStatus.DRAFT,
        attempt_number=last_attempt + 1,
        client_request_id=client_request_id or None,
    )


@transaction.atomic
def submit_and_evaluate(
    *,
    learner,
    assessment: Assessment,
    question: Question | None = None,
    submitted_answer: str = "",
    submitted_code: str = "",
    language_used: str = "en",
    client_request_id: str | None = None,
    request=None,
) -> tuple[Submission, AssessmentResult, bool]:
    """Atomically save a submission, run deterministic tests, score via rubric, and append SkillResult.

    Supports idempotency via `client_request_id` for low-connectivity retry safety.
    Returns (submission, result, was_duplicate).
    """
    if client_request_id:
        existing = (
            Submission.objects.select_related("result", "assessment", "assessment__skill")
            .filter(client_request_id=client_request_id, learner=learner)
            .first()
        )
        if existing and hasattr(existing, "result"):
            return existing, existing.result, True

    if question is None:
        question = assessment.questions.order_by("order", "id").first()

    last_attempt = (
        Submission.objects.filter(learner=learner, assessment=assessment)
        .exclude(status=SubmissionStatus.DRAFT)
        .aggregate(m=Max("attempt_number"))["m"]
        or 0
    )
    accommodations, _extra_pct = get_learner_accommodations(learner)

    # Convert active draft if matching, otherwise create a new historical row
    draft = Submission.objects.filter(
        learner=learner,
        assessment=assessment,
        status=SubmissionStatus.DRAFT,
    ).first()
    if draft:
        submission = draft
        submission.question = question
        submission.submitted_answer = submitted_answer
        submission.submitted_code = submitted_code
        submission.language_used = language_used
        submission.submitted_at = timezone.now()
        submission.attempt_number = last_attempt + 1
        submission.accommodation_applied = accommodations
        if client_request_id:
            submission.client_request_id = client_request_id
    else:
        submission = Submission(
            learner=learner,
            assessment=assessment,
            question=question,
            submitted_answer=submitted_answer,
            submitted_code=submitted_code,
            language_used=language_used,
            submitted_at=timezone.now(),
            attempt_number=last_attempt + 1,
            client_request_id=client_request_id or None,
            accommodation_applied=accommodations,
        )

    # 1. Non-punitive similarity check against other learners' submissions
    prior_qs = (
        Submission.objects.filter(assessment=assessment)
        .exclude(learner=learner)
        .exclude(status=SubmissionStatus.DRAFT)
        .order_by("-submitted_at")
        .values_list("id", "submitted_code", "submitted_answer")[:100]
    )
    combined_current = f"{submitted_code}\n{submitted_answer}".strip()
    prior_contents = [(sid, f"{code}\n{ans}".strip()) for sid, code, ans in prior_qs]
    sim_score, should_flag, sim_note = check_submission_similarity(
        content=combined_current,
        prior_contents=prior_contents,
    )
    submission.similarity_score = sim_score
    submission.similarity_flag = should_flag
    submission.flagged_reason = sim_note
    submission.status = SubmissionStatus.FLAGGED if should_flag else SubmissionStatus.EVALUATED
    submission.save()

    # 2. Deterministic coding test execution (hidden test cases never exposed)
    test_cases = list(question.test_cases or []) if question else []
    code_summary = run_coding_test_cases(submitted_code, test_cases) if test_cases else None

    # 3. Explainable rubric evaluation (AI if configured, else demo_rule_based)
    rubric = assessment.get_rubric()
    eval_output = evaluate_submission_with_rubric(
        skill_name=assessment.skill.skill_name,
        assessment_type=assessment.assessment_type,
        question_text=question.question_text if question else assessment.instructions,
        expected_answer=question.expected_answer if question else "",
        expected_concepts=list(question.expected_concepts or []) if question else [],
        submitted_answer=submitted_answer,
        submitted_code=submitted_code,
        rubric=rubric,
        code_test_summary=code_summary,
        language=language_used,
    )
    level = compute_skill_level(eval_output["total_score"])

    result = AssessmentResult.objects.create(
        submission=submission,
        total_score=eval_output["total_score"],
        correctness_score=eval_output["correctness_score"],
        reasoning_score=eval_output["reasoning_score"],
        efficiency_score=eval_output["efficiency_score"],
        explanation_score=eval_output["explanation_score"],
        skill_level=level,
        feedback=eval_output["feedback"],
        feedback_kn=eval_output["feedback_kn"],
        rubric_weights_used=eval_output["rubric_weights_used"],
        evidence_summary=eval_output["evidence_summary"],
        evaluation_version=eval_output["evaluation_version"],
        evaluation_mode=eval_output["evaluation_mode"],
    )

    # 4. Append immutable historical SkillResult snapshot
    record_skill_result(
        learner=learner,
        skill=assessment.skill,
        score=float(result.total_score),
        evidence_reference=f"Submission:{submission.id}",
        evaluation_version=result.evaluation_version,
        evaluation_mode=result.evaluation_mode,
    )

    log_audit_event(
        user=learner,
        action="assessment.submitted",
        relevant_object=f"Submission:{submission.id}",
        metadata={
            "assessment_id": assessment.id,
            "attempt_number": submission.attempt_number,
            "total_score": float(result.total_score),
            "skill_level": level,
            "similarity_flag": should_flag,
            "evaluation_mode": result.evaluation_mode,
        },
        request=request,
    )
    return submission, result, False


@transaction.atomic
def review_flagged_submission(
    *,
    admin_user,
    submission: Submission,
    decision: str,
    reviewer_notes: str = "",
    adjusted_score: float | None = None,
    request=None,
) -> Submission:
    """Human review workflow for similarity-flagged or appealed submissions."""
    if decision not in {"approve", "under_review", "require_reassessment"}:
        raise ValueError("Invalid decision. Use approve, under_review, or require_reassessment.")

    if decision == "approve":
        submission.status = SubmissionStatus.EVALUATED
        submission.similarity_flag = False
    elif decision == "under_review":
        submission.status = SubmissionStatus.UNDER_REVIEW
    else:
        submission.status = SubmissionStatus.UNDER_REVIEW
        submission.flagged_reason = f"Reassessment requested by reviewer. {reviewer_notes}".strip()
    submission.save()

    if hasattr(submission, "result"):
        res = submission.result
        res.reviewed_by = admin_user
        res.reviewer_notes = reviewer_notes
        if adjusted_score is not None:
            clamped = max(0.0, min(100.0, round(float(adjusted_score), 2)))
            res.total_score = clamped
            res.skill_level = compute_skill_level(clamped)
            res.evaluation_mode = "human_reviewed"
            record_skill_result(
                learner=submission.learner,
                skill=submission.assessment.skill,
                score=clamped,
                evidence_reference=f"HumanReview:Submission:{submission.id}",
                evaluation_version=res.evaluation_version,
                evaluation_mode="human_reviewed",
            )
        res.save()

    log_audit_event(
        user=admin_user,
        action="submission.human_reviewed",
        relevant_object=f"Submission:{submission.id}",
        metadata={"decision": decision, "adjusted_score": adjusted_score},
        request=request,
    )
    return submission


@transaction.atomic
def resolve_appeal(
    *,
    admin_user,
    appeal: AssessmentAppeal,
    status: str,
    resolution_notes: str = "",
    request=None,
) -> AssessmentAppeal:
    """Resolve a learner fairness appeal with full audit trail."""
    if status not in {
        AppealStatus.UNDER_REVIEW,
        AppealStatus.UPHELD,
        AppealStatus.REASSESSMENT_GRANTED,
        AppealStatus.RESOLVED,
    }:
        raise ValueError("Invalid appeal status.")

    appeal.status = status
    appeal.reviewer = admin_user
    appeal.resolution_notes = resolution_notes
    if status in {AppealStatus.UPHELD, AppealStatus.REASSESSMENT_GRANTED, AppealStatus.RESOLVED}:
        appeal.resolved_at = timezone.now()
    appeal.save()

    if status == AppealStatus.UPHELD:
        appeal.submission.status = SubmissionStatus.EVALUATED
        appeal.submission.save(update_fields=["status"])

    log_audit_event(
        user=admin_user,
        action="appeal.resolved",
        relevant_object=f"AssessmentAppeal:{appeal.id}",
        metadata={"submission_id": appeal.submission_id, "status": status},
        request=request,
    )
    return appeal
