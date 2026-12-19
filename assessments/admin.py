from django.contrib import admin

from .models import Assessment, AssessmentAppeal, AssessmentResult, Question, Submission


class QuestionInline(admin.StackedInline):
    model = Question
    extra = 0


@admin.register(Assessment)
class AssessmentAdmin(admin.ModelAdmin):
    list_display = ["title", "skill", "assessment_type", "difficulty", "duration", "is_active"]
    list_filter = ["skill", "assessment_type", "difficulty", "is_active"]
    search_fields = ["title", "instructions"]
    inlines = [QuestionInline]


@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = ["id", "learner", "assessment", "attempt_number", "status", "similarity_flag", "submitted_at"]
    list_filter = ["status", "similarity_flag", "language_used"]
    search_fields = ["learner__email", "assessment__title"]


@admin.register(AssessmentResult)
class AssessmentResultAdmin(admin.ModelAdmin):
    list_display = ["submission", "total_score", "skill_level", "evaluation_mode", "evaluated_at"]
    list_filter = ["skill_level", "evaluation_mode"]


@admin.register(AssessmentAppeal)
class AssessmentAppealAdmin(admin.ModelAdmin):
    list_display = ["id", "submission", "learner", "status", "created_at", "resolved_at"]
    list_filter = ["status"]
