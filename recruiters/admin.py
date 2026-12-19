from django.contrib import admin

from .models import RecruiterProfile, SavedCandidate


@admin.register(RecruiterProfile)
class RecruiterProfileAdmin(admin.ModelAdmin):
    list_display = ["company_name", "user", "designation", "is_demo"]
    search_fields = ["company_name", "user__email"]


@admin.register(SavedCandidate)
class SavedCandidateAdmin(admin.ModelAdmin):
    list_display = ["recruiter", "learner", "saved_at"]
    search_fields = ["recruiter__email", "learner__email"]
