"""Non-punitive similarity checker to flag submissions for human review.

Similarity detection MUST ONLY flag submissions for human review and must never
automatically accuse or disqualify learners.
"""
import re
from difflib import SequenceMatcher


SIMILARITY_FLAG_THRESHOLD = 0.88
MIN_COMPARISON_LENGTH = 80


def _normalize_text(raw: str) -> str:
    text = re.sub(r"#.*", "", raw or "")
    text = re.sub(r"//.*", "", text)
    text = re.sub(r"\s+", " ", text).strip().lower()
    return text


def check_submission_similarity(
    *,
    content: str,
    prior_contents: list[tuple[int, str]],
) -> tuple[float, bool, str]:
    """Compare normalized submission text against other learners' prior submissions.

    Returns (max_similarity_score, should_flag, neutral_review_note).
    """
    normalized = _normalize_text(content)
    if len(normalized) < MIN_COMPARISON_LENGTH or not prior_contents:
        return 0.0, False, ""

    best_score = 0.0
    matched_id = None
    for other_id, other_raw in prior_contents:
        other_norm = _normalize_text(other_raw)
        if len(other_norm) < MIN_COMPARISON_LENGTH:
            continue
        score = SequenceMatcher(None, normalized, other_norm).ratio()
        if score > best_score:
            best_score = score
            matched_id = other_id

    best_score = round(best_score, 3)
    if best_score >= SIMILARITY_FLAG_THRESHOLD:
        note = (
            f"Queued for neutral human review due to high textual similarity ({best_score:.0%}) "
            f"with submission #{matched_id}. This is not an accusation or automatic disqualification."
        )
        return best_score, True, note
    return best_score, False, ""
