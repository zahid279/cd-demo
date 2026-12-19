from django.urls import path

from .views import LearnerSkillsView, SkillCatalogListView

urlpatterns = [
    path("skills/", LearnerSkillsView.as_view(), name="learner-skills"),
    path("skill-catalog/", SkillCatalogListView.as_view(), name="skill-catalog"),
]
