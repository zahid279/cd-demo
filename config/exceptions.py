"""Shared DRF exception handler returning consistent JSON errors."""
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler


def _human_error_title(status_code: int) -> str:
    titles = {
        400: "Validation Error",
        401: "Authentication Required",
        403: "Permission Denied",
        404: "Not Found",
        405: "Method Not Allowed",
        409: "Conflict",
        429: "Too Many Requests",
        500: "Server Error",
    }
    return titles.get(status_code, "Request Error")


def _extract_detail_and_fields(data):
    """Normalize DRF error payloads into (detail_message, fields_dict)."""
    if isinstance(data, dict):
        if "detail" in data and len(data) == 1:
            return str(data["detail"]), {}
        detail = str(data.get("detail", "Please review the highlighted fields."))
        fields = {k: v for k, v in data.items() if k != "detail"}
        return detail, fields
    if isinstance(data, list):
        return "; ".join(str(item) for item in data), {"non_field_errors": data}
    return str(data), {}


def custom_exception_handler(exc, context):
    """Return consistent `{error, detail, fields}` error payloads."""
    response = exception_handler(exc, context)
    if response is None:
        return Response(
            {
                "error": "Server Error",
                "detail": "An unexpected error occurred. Please try again.",
                "fields": {},
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    detail, fields = _extract_detail_and_fields(response.data)
    response.data = {
        "error": _human_error_title(response.status_code),
        "detail": detail,
        "fields": fields,
    }
    return response
