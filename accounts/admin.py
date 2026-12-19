from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import AuditLog, RefreshTokenRecord, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["-date_joined"]
    list_display = ["email", "role", "is_active", "is_demo", "date_joined"]
    list_filter = ["role", "is_active", "is_demo"]
    search_fields = ["email"]
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Role & Status", {"fields": ("role", "is_active", "is_staff", "is_superuser", "is_demo")}),
        ("Permissions", {"fields": ("groups", "user_permissions")}),
        ("Dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "password1", "password2", "role")}),
    )


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["timestamp", "user", "action", "relevant_object", "ip_address"]
    list_filter = ["action"]
    search_fields = ["action", "relevant_object", "user__email"]
    readonly_fields = ["user", "action", "timestamp", "relevant_object", "metadata", "ip_address"]


@admin.register(RefreshTokenRecord)
class RefreshTokenRecordAdmin(admin.ModelAdmin):
    list_display = ["user", "jti", "issued_at", "expires_at", "revoked_at"]
    search_fields = ["user__email", "jti"]
