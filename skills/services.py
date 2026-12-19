"""Skill aggregation and historical growth analytics services."""
from collections import defaultdict

from .models import Skill, SkillResult, compute_skill_level


def get_latest_skill_results_map(learner) -> dict[int, SkillResult]:
    """Return the latest SkillResult per skill_id for a learner."""
    latest: dict[int, SkillResult] = {}
    results = (
        SkillResult.objects.filter(learner=learner)
        .select_related("skill")
        .order_by("-assessment_date", "-id")
    )
    for item in results:
        if item.skill_id not in latest:
            latest[item.skill_id] = item
    return latest


def get_skill_growth_summary(learner) -> list[dict]:
    """Summarize latest score, attempt count, and growth delta per demonstrated skill."""
    grouped: dict[int, list[SkillResult]] = defaultdict(list)
    qs = (
        SkillResult.objects.filter(learner=learner)
        .select_related("skill")
        .order_by("assessment_date", "id")
    )
    for row in qs:
        grouped[row.skill_id].append(row)

    summary = []
    for _skill_id, rows in grouped.items():
        first = rows[0]
        latest = rows[-1]
        best = max(rows, key=lambda r: float(r.score))
        summary.append(
            {
                "skill_id": latest.skill_id,
                "skill_name": latest.skill.skill_name,
                "category": latest.skill.category,
                "latest_score": float(latest.score),
                "latest_level": latest.level,
                "best_score": float(best.score),
                "best_level": best.level,
                "first_score": float(first.score),
                "growth_delta": round(float(latest.score) - float(first.score), 2),
                "attempts_count": len(rows),
                "evidence_reference": latest.evidence_reference,
                "evaluation_version": latest.evaluation_version,
                "evaluation_mode": latest.evaluation_mode,
                "last_assessed_at": latest.assessment_date.isoformat(),
                "history": [
                    {
                        "id": r.id,
                        "score": float(r.score),
                        "level": r.level,
                        "evidence_reference": r.evidence_reference,
                        "evaluation_mode": r.evaluation_mode,
                        "assessment_date": r.assessment_date.isoformat(),
                    }
                    for r in rows
                ],
            }
        )
    summary.sort(key=lambda item: (-item["latest_score"], item["skill_name"]))
    return summary


def get_level_thresholds_note() -> dict:
    """Explicit transparency metadata for scoring thresholds."""
    return {
        "thresholds": {
            "Beginner": {"min": 0, "max": 39},
            "Working": {"min": 40, "max": 74},
            "Strong": {"min": 75, "max": 100},
        },
        "disclaimer": (
            "These initial thresholds are SkillProof AI MVP baselines for learning guidance "
            "and are not industry-certified standards."
        ),
    }


def record_skill_result(
    *,
    learner,
    skill: Skill,
    score: float,
    evidence_reference: str,
    evaluation_version: str,
    evaluation_mode: str,
) -> SkillResult:
    """Append a new historical SkillResult without overwriting prior attempts."""
    clamped = max(0.0, min(100.0, round(float(score), 2)))
    return SkillResult.objects.create(
        learner=learner,
        skill=skill,
        score=clamped,
        level=compute_skill_level(clamped),
        evidence_reference=evidence_reference,
        evaluation_version=evaluation_version,
        evaluation_mode=evaluation_mode,
    )
