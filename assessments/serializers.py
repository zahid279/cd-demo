"""Serializers for assessments, questions (hiding answers/hidden tests), submissions, results, appeals."""
from rest_framework import serializers

from .models import (
    Assessment,
    AssessmentAppeal,
    AssessmentResult,
    Question,
    Submission,
)


class QuestionPublicSerializer(serializers.ModelSerializer):
    """Learner-facing question representation. NEVER exposes expected_answer or hidden tests."""

    sample_test_cases = serializers.SerializerMethodField()
    hidden_test_cases_count = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = [
            "id",
            "order",
            "question_type",
            "question_text",
            "question_text_kn",
            "starter_code",
            "marks",
            "sample_test_cases",
            "hidden_test_cases_count",
        ]

    def get_sample_test_cases(self, obj):
        cases = obj.test_cases or []
        return [
            {
                "function_name": c.get("function_name", "solve"),
                "args": c.get("args", []),
                "expected": c.get("expected"),
            }
            for c in cases
            if not c.get("is_hidden", False)
        ]

    def get_hidden_test_cases_count(self, obj):
        return sum(1 for c in (obj.test_cases or []) if c.get("is_hidden", False))


class QuestionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = [
            "id",
            "assessment",
            "order",
            "question_type",
            "question_text",
            "question_text_kn",
            "starter_code",
            "expected_answer",
            "test_cases",
            "expected_concepts",
            "marks",
        ]


class AssessmentListSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)
    rubric = serializers.SerializerMethodField()
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = Assessment
        fields = [
            "id",
            "title",
            "assessment_type",
            "skill",
            "skill_name",
            "difficulty",
            "duration",
            "rubric",
            "question_count",
            "is_active",
        ]

    def get_rubric(self, obj):
        return obj.get_rubric()

    def get_question_count(self, obj):
        return obj.questions.count()


class AssessmentDetailSerializer(AssessmentListSerializer):
    questions = QuestionPublicSerializer(many=True, read_only=True)

    class Meta(AssessmentListSerializer.Meta):
        fields = AssessmentListSerializer.Meta.fields + [
            "instructions",
            "instructions_kn",
            "evaluation_rubric",
            "equivalent_group",
            "questions",
        ]


class AssessmentAdminSerializer(serializers.ModelSerializer):
    skill_name = serializers.CharField(source="skill.skill_name", read_only=True)

    class Meta:
        model = Assessment
        fields = [
            "id",
            "title",
            "assessment_type",
            "skill",
            "skill_name",
            "difficulty",
            "equivalent_group",
            "instructions",
            "instructions_kn",
            "evaluation_rubric",
            "duration",
            "is_active",
            "created_at",
        ]

    def validate_evaluation_rubric(self, value):
        required_keys = {"correctness", "reasoning", "efficiency", "explanation"}
        if not isinstance(value, dict) or set(value.keys()) != required_keys:
            raise serializers.ValidationError(
                "Rubric must contain correctness, reasoning, efficiency, and explanation keys."
            )
        total = sum(float(value[k]) for k in required_keys)
        if abs(total - 100.0) > 0.01:
            raise serializers.ValidationError(f"Rubric weights must sum to 100 (got {total}).")
        return value


class StartAssessmentSerializer(serializers.Serializer):
    assessment_id = serializers.IntegerField(required=False)
    skill_id = serializers.IntegerField(required=False)
    adaptive = serializers.BooleanField(default=True, required=False)

    def validate(self, attrs):
        if not attrs.get("assessment_id") and not attrs.get("skill_id"):
            raise serializers.ValidationError("Provide either assessment_id or skill_id.")
        return attrs


class SubmitDraftSerializer(serializers.Serializer):
    assessment = serializers.PrimaryKeyRelatedField(queryset=Assessment.objects.filter(is_active=True))
    question = serializers.PrimaryKeyRelatedField(
        queryset=Question.objects.all(), required=False, allow_null=True
    )
    submitted_answer = serializers.CharField(required=False, allow_blank=True, default="")
    submitted_code = serializers.CharField(required=False, allow_blank=True, default="")
    language_used = serializers.ChoiceField(choices=["en", "kn"], default="en", required=False)
    client_request_id = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)


class SubmitAssessmentSerializer(SubmitDraftSerializer):
    def validate(self, attrs):
        if not (attrs.get("submitted_answer", "").strip() or attrs.get("submitted_code", "").strip()):
            raise serializers.ValidationError("Please provide an explanation answer or code submission.")
        return attrs


class AssessmentResultSerializer(serializers.ModelSerializer):
    submission_id = serializers.IntegerField(source="submission.id", read_only=True)
    assessment_id = serializers.IntegerField(source="submission.assessment.id", read_only=True)
    assessment_title = serializers.CharField(source="submission.assessment.title", read_only=True)
    skill_name = serializers.CharField(source="submission.assessment.skill.skill_name", read_only=True)
    attempt_number = serializers.IntegerField(source="submission.attempt_number", read_only=True)
    submission_status = serializers.CharField(source="submission.status", read_only=True)
    similarity_flag = serializers.BooleanField(source="submission.similarity_flag", read_only=True)
    similarity_note = serializers.CharField(source="submission.flagged_reason", read_only=True)

    class Meta:
        model = AssessmentResult
        fields = [
            "id",
            "submission_id",
            "assessment_id",
            "assessment_title",
            "skill_name",
            "attempt_number",
            "submission_status",
            "total_score",
            "correctness_score",
            "reasoning_score",
            "efficiency_score",
            "explanation_score",
            "skill_level",
            "feedback",
            "feedback_kn",
            "rubric_weights_used",
            "evidence_summary",
            "evaluation_version",
            "evaluation_mode",
            "similarity_flag",
            "similarity_note",
            "reviewer_notes",
            "evaluated_at",
        ]


class SubmissionHistorySerializer(serializers.ModelSerializer):
    assessment_title = serializers.CharField(source="assessment.title", read_only=True)
    skill_name = serializers.CharField(source="assessment.skill.skill_name", read_only=True)
    difficulty = serializers.CharField(source="assessment.difficulty", read_only=True)
    total_score = serializers.SerializerMethodField()
    skill_level = serializers.SerializerMethodField()
    evaluation_mode = serializers.SerializerMethodField()

    class Meta:
        model = Submission
        fields = [
            "id",
            "assessment",
            "assessment_title",
            "skill_name",
            "difficulty",
            "attempt_number",
            "status",
            "similarity_flag",
            "language_used",
            "draft_saved_at",
            "submitted_at",
            "total_score",
            "skill_level",
            "evaluation_mode",
        ]

    def get_total_score(self, obj):
        return float(obj.result.total_score) if hasattr(obj, "result") else None

    def get_skill_level(self, obj):
        return obj.result.skill_level if hasattr(obj, "result") else None

    def get_evaluation_mode(self, obj):
        return obj.result.evaluation_mode if hasattr(obj, "result") else None


class SubmissionDraftDetailSerializer(serializers.ModelSerializer):
    assessment_title = serializers.CharField(source="assessment.title", read_only=True)

    class Meta:
        model = Submission
        fields = [
            "id",
            "assessment",
            "assessment_title",
            "question",
            "submitted_answer",
            "submitted_code",
            "language_used",
            "draft_saved_at",
            "client_request_id",
        ]


class AssessmentAppealSerializer(serializers.ModelSerializer):
    learner_email = serializers.EmailField(source="learner.email", read_only=True)
    assessment_title = serializers.CharField(source="submission.assessment.title", read_only=True)

    class Meta:
        model = AssessmentAppeal
        fields = [
            "id",
            "submission",
            "assessment_title",
            "learner",
            "learner_email",
            "reason",
            "status",
            "resolution_notes",
            "created_at",
            "resolved_at",
        ]
        read_only_fields = [
            "id",
            "assessment_title",
            "learner",
            "learner_email",
            "status",
            "resolution_notes",
            "created_at",
            "resolved_at",
        ]


class FlaggedSubmissionAdminSerializer(serializers.ModelSerializer):
    learner_email = serializers.EmailField(source="learner.email", read_only=True)
    assessment_title = serializers.CharField(source="assessment.title", read_only=True)
    skill_name = serializers.CharField(source="assessment.skill.skill_name", read_only=True)
    total_score = serializers.SerializerMethodField()

    class Meta:
        model = Submission
        fields = [
            "id",
            "learner_email",
            "assessment_title",
            "skill_name",
            "attempt_number",
            "status",
            "similarity_score",
            "similarity_flag",
            "flagged_reason",
            "submitted_answer",
            "submitted_code",
            "total_score",
            "submitted_at",
        ]

    def get_total_score(self, obj):
        return float(obj.result.total_score) if hasattr(obj, "result") else None
