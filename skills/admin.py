from django.contrib import admin

from .models import Skill, SkillResult


@admin.register(Skill)
class SkillAdmin(admin.ModelAdmin):
    list_display = ["skill_name", "category", "slug"]
    list_filter = ["category"]
    search_fields = ["skill_name", "description"]


@admin.register(SkillResult)
class SkillResultAdmin(admin.ModelAdmin):
    list_display = ["learner", "skill", "score", "level", "evaluation_mode", "assessment_date"]
    list_filter = ["level", "evaluation_mode", "skill"]
    search_fields = ["learner__email", "skill__skill_name", "evidence_reference"]
