"""Serializers for admin user management and overview analytics."""
from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class AdminUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "role", "is_active", "is_demo", "date_joined"]
        read_only_fields = ["id", "email", "date_joined"]
