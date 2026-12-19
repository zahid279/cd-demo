"""Skill gap analysis service comparing demonstrated skills against a JobRole."""
from roadmaps.models import LearningResource
from skills.models import SKILL_LEVEL_ORDER, SkillLevel
from skills.services import get_latest_skill_results_map

from .models import JobRole

LEVEL_TARGET_SCORE = {
    SkillLevel.BEGINNER: 30,
    SkillLevel.WORKING: 65,
    SkillLevel.STRONG: 85,
}


def analyze_skill_gap(learner, job_role: JobRole) -> dict:
    """Compare a learner's demonstrated SkillResults against a JobRole's requirements.

    Prioritizes recommendations by (gap_size * importance_weight).
    """
    latest_map = get_latest_skill_results_map(learner)
    requirements = job_role.skill_requirements.select_related("skill").order_by(
        "-importance_weight", "skill__skill_name"
    )

    matching_skills = []
    missing_skills = []
    skills_to_improve = []
    recommendations = []

    for req in requirements:
        skill = req.skill
        current = latest_map.get(skill.id)
        required_rank = SKILL_LEVEL_ORDER[req.required_level]
        target_score = LEVEL_TARGET_SCORE[req.required_level]

        resources = list(
            LearningResource.objects.filter(skill=skill, is_free=True)
            .order_by("level", "estimated_minutes")
            .values("id", "title", "provider", "resource_url", "resource_type", "level", "estimated_minutes", "language")[:3]
        )

        if current is None:
            gap_points = target_score
            priority_score = gap_points * req.importance_weight
            entry = {
                "skill_id": skill.id,
                "skill_name": skill.skill_name,
                "category": skill.category,
                "required_level": req.required_level,
                "current_level": None,
                "current_score": None,
                "target_score": target_score,
                "gap_points": gap_points,
                "importance_weight": req.importance_weight,
                "priority_score": priority_score,
                "status": "missing",
                "recommended_practice": f"Complete a beginner practical assessment for {skill.skill_name} to establish baseline evidence.",
                "resources": resources,
            }
            missing_skills.append(entry)
            recommendations.append(entry)
        else:
            current_score = float(current.score)
            current_rank = SKILL_LEVEL_ORDER[current.level]
            if current_rank >= required_rank:
                matching_skills.append(
                    {
                        "skill_id": skill.id,
                        "skill_name": skill.skill_name,
                        "category": skill.category,
                        "required_level": req.required_level,
                        "current_level": current.level,
                        "current_score": current_score,
                        "target_score": target_score,
                        "gap_points": 0,
                        "importance_weight": req.importance_weight,
                        "evidence_reference": current.evidence_reference,
                        "status": "matched",
                        "resources": resources,
                    }
                )
            else:
                gap_points = round(max(1.0, target_score - current_score), 2)
                priority_score = round(gap_points * req.importance_weight, 2)
                entry = {
                    "skill_id": skill.id,
                    "skill_name": skill.skill_name,
                    "category": skill.category,
                    "required_level": req.required_level,
                    "current_level": current.level,
                    "current_score": current_score,
                    "target_score": target_score,
                    "gap_points": gap_points,
                    "importance_weight": req.importance_weight,
                    "priority_score": priority_score,
                    "evidence_reference": current.evidence_reference,
                    "status": "improve",
                    "recommended_practice": (
                        f"Practice intermediate {skill.skill_name} challenges and retake the assessment "
                        f"to advance from {current.level} to {req.required_level}."
                    ),
                    "resources": resources,
                }
                skills_to_improve.append(entry)
                recommendations.append(entry)

    recommendations.sort(key=lambda item: (-item["priority_score"], item["skill_name"]))
    total_required = len(matching_skills) + len(missing_skills) + len(skills_to_improve)
    readiness_pct = round((len(matching_skills) / total_required) * 100, 1) if total_required else 0.0

    return {
        "job_role": {
            "id": job_role.id,
            "title": job_role.title,
            "description": job_role.description,
        },
        "readiness_percentage": readiness_pct,
        "total_required_skills": total_required,
        "matching_skills": matching_skills,
        "missing_skills": missing_skills,
        "skills_to_improve": skills_to_improve,
        "prioritized_recommendations": recommendations,
        "disclaimer": (
            "Skill readiness uses SkillProof AI MVP rubric thresholds and demonstrated evidence only; "
            "it is guidance for practice, not an industry certification."
        ),
    }
