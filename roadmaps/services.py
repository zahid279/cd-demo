"""Roadmap generation and progress tracking services."""
from django.db import transaction
from django.utils import timezone

from accounts.services import log_audit_event
from ai_engine.services import generate_roadmap_plan
from jobs.models import JobRole
from jobs.services import analyze_skill_gap
from skills.models import Skill

from .models import Roadmap, RoadmapTask


@transaction.atomic
def generate_and_save_roadmap(
    *,
    learner,
    job_role: JobRole,
    language: str = "en",
    request=None,
) -> tuple[Roadmap, dict]:
    """Run skill-gap analysis and persist a personalized weekly learning roadmap."""
    gap = analyze_skill_gap(learner, job_role)
    plan = generate_roadmap_plan(
        job_title=job_role.title,
        gap_recommendations=gap["prioritized_recommendations"],
        language=language,
    )

    roadmap = Roadmap.objects.create(
        learner=learner,
        job_role=job_role,
        title=f"{job_role.title} Learning Roadmap",
        summary=plan["summary_en"],
        summary_kn=plan["summary_kn"],
        language=language,
        generation_mode=plan["generation_mode"],
    )

    skills_by_id = {s.id: s for s in Skill.objects.all()}
    task_objects = []
    for idx, item in enumerate(plan["tasks"], start=1):
        skill = skills_by_id.get(item.get("skill_id"))
        task_objects.append(
            RoadmapTask(
                roadmap=roadmap,
                skill=skill,
                week_number=max(1, int(item.get("week_number", 1))),
                topic=str(item.get("topic", "Skill Practice"))[:200],
                description=str(item.get("description_en", item.get("description", ""))),
                description_kn=str(item.get("description_kn", "")),
                resource_url=str(item.get("resource_url", "")),
                estimated_time=max(5, int(item.get("estimated_time", 60))),
                priority=max(1, int(item.get("priority", idx))),
            )
        )
    RoadmapTask.objects.bulk_create(task_objects)

    log_audit_event(
        user=learner,
        action="roadmap.generated",
        relevant_object=f"Roadmap:{roadmap.id}",
        metadata={
            "job_role": job_role.title,
            "tasks_count": len(task_objects),
            "generation_mode": plan["generation_mode"],
        },
        request=request,
    )
    return roadmap, gap


def compute_roadmap_progress(roadmap: Roadmap) -> dict:
    """Compute completion percentage and remaining minutes for a Roadmap."""
    tasks = list(roadmap.tasks.all())
    total = len(tasks)
    completed = sum(1 for t in tasks if t.completed)
    total_minutes = sum(t.estimated_time for t in tasks)
    remaining_minutes = sum(t.estimated_time for t in tasks if not t.completed)
    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "completion_percentage": round((completed / total) * 100, 1) if total else 0.0,
        "total_estimated_minutes": total_minutes,
        "remaining_estimated_minutes": remaining_minutes,
    }


def toggle_roadmap_task(task: RoadmapTask, completed: bool) -> RoadmapTask:
    task.completed = bool(completed)
    task.completed_at = timezone.now() if task.completed else None
    task.save(update_fields=["completed", "completed_at"])
    return task
