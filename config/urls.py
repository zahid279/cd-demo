"""Root URL configuration for SkillProof AI headless REST backend."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def health_check(_request):
    """Lightweight health endpoint for frontend readiness checks."""
    return JsonResponse(
        {
            "status": "ok",
            "service": "SkillProof AI API",
            "ai_mode": (
                "live"
                if settings.AI_PROVIDER in {"gemini", "openai_compatible"} and settings.AI_API_KEY
                else "demo_rule_based"
            ),
            "supported_languages": ["en", "kn"],
        }
    )


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="api-health"),
    # OpenAPI / Swagger / Redoc documentation
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # Domain REST APIs
    path("api/", include("accounts.urls")),
    path("api/", include("learners.urls")),
    path("api/", include("skills.urls")),
    path("api/", include("jobs.urls")),
    path("api/", include("assessments.urls")),
    path("api/", include("roadmaps.urls")),
    path("api/", include("credentials.urls")),
    path("api/", include("recruiters.urls")),
    path("api/", include("analytics.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
