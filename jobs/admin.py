from django.contrib import admin

from .models import JobRequiredSkill, JobRole


class JobRequiredSkillInline(admin.TabularInline):
    model = JobRequiredSkill
    extra = 1


@admin.register(JobRole)
class JobRoleAdmin(admin.ModelAdmin):
    list_display = ["title", "created_at"]
    search_fields = ["title", "description"]
    inlines = [JobRequiredSkillInline]
