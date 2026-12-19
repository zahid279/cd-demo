from django.contrib import admin

from .models import Credential


@admin.register(Credential)
class CredentialAdmin(admin.ModelAdmin):
    list_display = ["credential_id", "learner", "skill", "algorithm", "issued_at", "revoked_at", "is_demo"]
    list_filter = ["algorithm", "is_demo", "revoked_at"]
    search_fields = ["credential_id", "learner__email", "skill__skill_name"]
    readonly_fields = ["canonical_payload", "signature", "signed_payload"]
