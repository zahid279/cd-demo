"""Serializers for RecruiterProfile and SavedCandidate."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

from accounts.models import UserRole

from .models import RecruiterProfile, SavedCandidate

User = get_user_model()


class RecruiterProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = RecruiterProfile
        fields = [
            "id",
            "email",
            "company_name",
            "designation",
            "company_description",
            "is_demo",
            "updated_at",
        ]
        read_only_fields = ["id", "email", "is_demo", "updated_at"]


class SavedCandidateSerializer(serializers.ModelSerializer):
    learner_display_name = serializers.SerializerMethodField()
    career_interest = serializers.SerializerMethodField()

    class Meta:
        model = SavedCandidate
        fields = ["id", "learner", "learner_display_name", "career_interest", "notes", "saved_at"]
        read_only_fields = ["id", "learner_display_name", "career_interest", "saved_at"]

    def validate_learner(self, value):
        if value.role != UserRole.LEARNER:
            raise serializers.ValidationError("Selected user is not a learner.")
        profile = getattr(value, "learner_profile", None)
        if not profile or profile.profile_visibility == "private":
            raise serializers.ValidationError("This learner profile is private and cannot be saved.")
        return value

    def get_learner_display_name(self, obj):
        profile = getattr(obj.learner, "learner_profile", None)
        return profile.display_name if profile else "Candidate"

    def get_career_interest(self, obj):
        profile = getattr(obj.learner, "learner_profile", None)
        if not profile:
            return None
        return profile.career_interest.title if profile.career_interest else profile.career_interest_text
