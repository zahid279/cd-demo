"""Role-based DRF permission classes."""
from rest_framework.permissions import BasePermission

from .models import UserRole


class IsLearner(BasePermission):
    message = "Only learner accounts can access this endpoint."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == UserRole.LEARNER
        )


class IsRecruiter(BasePermission):
    message = "Only recruiter accounts can access this endpoint."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == UserRole.RECRUITER
        )


class IsAdminRole(BasePermission):
    message = "Only administrator accounts can access this endpoint."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == UserRole.ADMIN or request.user.is_staff)
        )


class IsRecruiterOrAdmin(BasePermission):
    message = "Recruiter or administrator access required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in {UserRole.RECRUITER, UserRole.ADMIN} or request.user.is_staff)
        )


class IsLearnerOrAdmin(BasePermission):
    message = "Learner or administrator access required."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in {UserRole.LEARNER, UserRole.ADMIN} or request.user.is_staff)
        )
