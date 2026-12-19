from django.contrib import admin

from .models import LearnerProfile, Project


@admin.register(LearnerProfile)
class LearnerProfileAdmin(admin.ModelAdmin):
    list_display = ["display_name", "user", "preferred_language", "profile_visibility", "career_interest", "is_demo"]
    list_filter = ["preferred_language", "profile_visibility", "is_demo"]
    search_fields = ["display_name", "user__email", "bio"]


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["title", "learner", "repository_url", "created_at"]
    search_fields = ["title", "learner__email"]
