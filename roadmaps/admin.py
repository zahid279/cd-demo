from django.contrib import admin

from .models import LearningResource, Roadmap, RoadmapTask


class RoadmapTaskInline(admin.TabularInline):
    model = RoadmapTask
    extra = 0


@admin.register(Roadmap)
class RoadmapAdmin(admin.ModelAdmin):
    list_display = ["title", "learner", "job_role", "generation_mode", "created_at"]
    inlines = [RoadmapTaskInline]


@admin.register(LearningResource)
class LearningResourceAdmin(admin.ModelAdmin):
    list_display = ["title", "skill", "provider", "level", "estimated_minutes", "is_free"]
    list_filter = ["skill", "level", "is_free", "language"]
