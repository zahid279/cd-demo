"""Pluggable AI service layer with transparent rule-based fallback.

Supports:
A. Answer evaluation (rubric-based; never penalizes accent, grammar, fluency, or typing speed)
B. Adaptive assessment next-challenge recommendation
C. Skill gap analysis narrative
D. Weekly learning roadmap generation
E. Simple, actionable feedback generation
F. Multilingual output (English `en` and Kannada `kn`)

Providers:
- `gemini`: Google Gemini REST API (`generateContent`)
- `openai_compatible`: OpenAI-compatible Chat Completions REST API
- `fallback` (default when no API key is configured): deterministic rule-based evaluator
  explicitly labeled `demo_rule_based` so results are never fabricated.
"""
import json
import re
from typing import Any

import requests
from django.conf import settings


EVALUATION_VERSION = "rubric-v1.0"

REASONING_MARKERS = {
    "because", "therefore", "however", "tradeoff", "trade-off", "complexity",
    "reason", "step", "first", "then", "finally", "compare", "approach",
    "edge", "case", "if", "else", "time", "space", "scale", "index",
    "query", "test", "verify", "handle", "error", "fallback", "constraint",
    # Kannada transliterated/native reasoning connectors
    "ಏಕೆಂದರೆ", "ಆದ್ದರಿಂದ", "ಮೊದಲು", "ನಂತರ", "ಪರಿಹಾರ", "ಕಾರಣ", "ವಿಧಾನ", "ಉದಾಹರಣೆ",
}

PRACTICAL_MARKERS = {
    "example", "production", "database", "api", "endpoint", "transaction",
    "security", "validation", "cache", "timeout", "retry", "pagination",
    "migration", "index", "constraint", "test", "unit", "git", "branch",
    "commit", "pr", "deploy", "docker", "env", "secret", "hash", "salt",
    "o(n)", "o(log n)", "o(1)", "o(n^2)", "dictionary", "hashmap", "set",
    "queue", "stack", "sort", "binary", "join", "group by", "normalize",
    "ಉದಾಹರಣೆಗೆ", "ಡೇಟಾಬೇಸ್", "ಭದ್ರತೆ", "ಪರೀಕ್ಷೆ", "ಸಂಕೀರ್ಣತೆ",
}


def _active_provider() -> str:
    provider = (settings.AI_PROVIDER or "fallback").lower()
    if provider in {"gemini", "openai_compatible"} and settings.AI_API_KEY:
        return provider
    return "fallback"


def get_ai_mode_label(provider: str | None = None) -> str:
    p = provider or _active_provider()
    if p == "gemini":
        return "live_gemini"
    if p == "openai_compatible":
        return "live_openai"
    return "demo_rule_based"


def _call_gemini_json(prompt: str) -> dict | None:
    model = settings.AI_MODEL or "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        resp = requests.post(
            url,
            params={"key": settings.AI_API_KEY},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2},
            },
            timeout=settings.AI_TIMEOUT_SECONDS,
        )
        resp.raise_for_status()
        data = resp.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(text)
    except Exception:
        return None


def _call_openai_compatible_json(prompt: str) -> dict | None:
    base_url = (settings.AI_BASE_URL or "https://api.openai.com/v1").rstrip("/")
    model = settings.AI_MODEL or "gpt-4o-mini"
    try:
        resp = requests.post(
            f"{base_url}/chat/completions",
            headers={
                "Authorization": f"Bearer {settings.AI_API_KEY}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "temperature": 0.2,
                "response_format": {"type": "json_object"},
                "messages": [
                    {
                        "role": "system",
                        "content": (
                            "You are SkillProof AI, a fair, rubric-based skill evaluator. "
                            "Never penalize accent, grammar, fluency, or typing speed unless explicitly assessed. "
                            "Base all scores strictly on provided evidence and respond with valid JSON only."
                        ),
                    },
                    {"role": "user", "content": prompt},
                ],
            },
            timeout=settings.AI_TIMEOUT_SECONDS,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        return json.loads(content)
    except Exception:
        return None


def _call_live_ai(prompt: str) -> tuple[dict | None, str]:
    provider = _active_provider()
    if provider == "gemini":
        result = _call_gemini_json(prompt)
        if result is not None:
            return result, "live_gemini"
    elif provider == "openai_compatible":
        result = _call_openai_compatible_json(prompt)
        if result is not None:
            return result, "live_openai"
    return None, "demo_rule_based"


def _tokenize_lower(text: str) -> set[str]:
    return set(re.findall(r"[\w\u0C80-\u0CFF\+\(\)\-]+", (text or "").lower()))


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return round(max(low, min(high, float(value))), 2)


def _rule_based_concept_coverage(text: str, expected_concepts: list[str]) -> tuple[float, list[str], list[str]]:
    lowered = (text or "").lower()
    if not expected_concepts:
        words = _tokenize_lower(lowered)
        score = min(1.0, len(words) / 40.0) if words else 0.0
        return score, [], []
    matched = []
    missing = []
    for concept in expected_concepts:
        token = concept.strip().lower()
        if token and token in lowered:
            matched.append(concept)
        else:
            missing.append(concept)
    ratio = len(matched) / max(1, len(expected_concepts))
    return ratio, matched, missing


def _build_bilingual_feedback(
    *,
    skill_name: str,
    total_score: float,
    code_summary: dict | None,
    matched_concepts: list[str],
    missing_concepts: list[str],
    evaluation_mode: str,
) -> tuple[str, str]:
    mode_en = (
        "Evaluated in demo mode (deterministic rule-based fallback; connect an AI API key for live rubric grading)."
        if evaluation_mode == "demo_rule_based"
        else f"Evaluated with {evaluation_mode} using the configured assessment rubric."
    )
    mode_kn = (
        "ಡೆಮೊ ಮೋಡ್‌ನಲ್ಲಿ ಮೌಲ್ಯಮಾಪನ ಮಾಡಲಾಗಿದೆ (ನಿಯಮ-ಆಧಾರಿತ ಫಾಲ್‌ಬ್ಯಾಕ್)."
        if evaluation_mode == "demo_rule_based"
        else f"{evaluation_mode} ಮೂಲಕ ಮೌಲ್ಯಮಾಪನ ಮಾಡಲಾಗಿದೆ."
    )

    lines_en = [f"Overall {skill_name} score: {total_score:.1f}/100."]
    lines_kn = [f"{skill_name} ಒಟ್ಟು ಅಂಕಗಳು: {total_score:.1f}/100."]

    if code_summary and code_summary.get("total_cases", 0) > 0:
        passed = code_summary["passed_cases"]
        total = code_summary["total_cases"]
        lines_en.append(f"Deterministic code tests: {passed}/{total} passed (including hidden checks).")
        lines_kn.append(f"ಕೋಡ್ ಪರೀಕ್ಷೆಗಳು: {total} ರಲ್ಲಿ {passed} ಉತ್ತೀರ್ಣವಾಗಿವೆ.")

    if matched_concepts:
        sample = ", ".join(matched_concepts[:5])
        lines_en.append(f"Strengths demonstrated: covered key concepts ({sample}).")
        lines_kn.append(f"ಉತ್ತಮ ಅಂಶಗಳು: ಪ್ರಮುಖ ಪರಿಕಲ್ಪನೆಗಳನ್ನು ವಿವರಿಸಿದ್ದೀರಿ ({sample}).")

    if missing_concepts:
        sample = ", ".join(missing_concepts[:5])
        lines_en.append(f"Next step to improve: address missing concepts ({sample}) and include a concrete example.")
        lines_kn.append(f"ಮುಂದಿನ ಸುಧಾರಣೆ: ಈ ಪರಿಕಲ್ಪನೆಗಳನ್ನು ಸೇರಿಸಿ ({sample}) ಮತ್ತು ಉದಾಹರಣೆ ನೀಡಿ.")
    elif total_score >= 75:
        lines_en.append("Strong evidence demonstrated. Consider attempting a higher-difficulty challenge or issuing a credential.")
        lines_kn.append("ಉತ್ತಮ ಪ್ರದರ್ಶನ. ಹೆಚ್ಚಿನ ಕಠಿಣತೆಯ ಸವಾಲನ್ನು ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪ್ರಮಾಣಪತ್ರವನ್ನು ಪಡೆಯಿರಿ.")
    else:
        lines_en.append("Explain your step-by-step reasoning and time/space trade-offs clearly to raise your rubric score.")
        lines_kn.append("ಹೆಚ್ಚಿನ ಅಂಕಗಳಿಗಾಗಿ ನಿಮ್ಮ ಹಂತ-ಹಂತದ ತರ್ಕ ಮತ್ತು ದಕ್ಷತೆಯನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ವಿವರಿಸಿ.")

    lines_en.append("Note: Grammar, spelling, accent, and typing speed were not penalized.")
    lines_en.append(mode_en)
    lines_kn.append("ಸೂಚನೆ: ವ್ಯಾಕರಣ, ಉಚ್ಚಾರಣೆ ಅಥವಾ ಟೈಪಿಂಗ್ ವೇಗಕ್ಕೆ ಅಂಕ ಕಡಿತ ಮಾಡಲಾಗಿಲ್ಲ.")
    lines_kn.append(mode_kn)

    return " ".join(lines_en), " ".join(lines_kn)


def evaluate_submission_with_rubric(
    *,
    skill_name: str,
    assessment_type: str,
    question_text: str,
    expected_answer: str,
    expected_concepts: list[str],
    submitted_answer: str,
    submitted_code: str,
    rubric: dict[str, float],
    code_test_summary: dict | None = None,
    language: str = "en",
) -> dict[str, Any]:
    """Evaluate a submission across correctness, reasoning, efficiency, and explanation.

    Coding correctness is ALWAYS grounded in deterministic test cases when available.
    """
    w_corr = float(rubric.get("correctness", 40))
    w_reas = float(rubric.get("reasoning", 30))
    w_eff = float(rubric.get("efficiency", 20))
    w_expl = float(rubric.get("explanation", 10))

    combined_text = f"{submitted_answer or ''}\n{submitted_code or ''}".strip()
    tokens = _tokenize_lower(combined_text)
    answer_tokens = _tokenize_lower(submitted_answer or "")

    coverage_ratio, matched_concepts, missing_concepts = _rule_based_concept_coverage(
        combined_text, expected_concepts or []
    )
    reasoning_hits = len(tokens & REASONING_MARKERS)
    practical_hits = len(tokens & PRACTICAL_MARKERS)

    # Attempt live AI only for open-ended reasoning/explanation enrichment when configured.
    live_data = None
    evaluation_mode = "demo_rule_based"
    if _active_provider() != "fallback":
        prompt = (
            f"Evaluate a learner response for skill '{skill_name}' ({assessment_type}).\n"
            f"Question: {question_text}\n"
            f"Reference concepts: {expected_concepts}\n"
            f"Deterministic code test summary: {json.dumps(code_test_summary or {})}\n"
            f"Learner explanation: {submitted_answer[:3000]}\n"
            f"Learner code: {submitted_code[:3000]}\n"
            f"Rubric weights (max points): correctness={w_corr}, reasoning={w_reas}, "
            f"efficiency={w_eff}, explanation={w_expl}.\n"
            "Do NOT penalize grammar, accent, fluency, or typing speed.\n"
            "Return JSON with numeric keys: correctness_ratio (0-1), reasoning_ratio (0-1), "
            "efficiency_ratio (0-1), explanation_ratio (0-1), feedback_en (string), feedback_kn (string)."
        )
        live_data, evaluation_mode = _call_live_ai(prompt)

    has_deterministic_tests = bool(code_test_summary and code_test_summary.get("total_cases", 0) > 0)

    if live_data:
        ai_corr = float(live_data.get("correctness_ratio", coverage_ratio))
        ai_reas = float(live_data.get("reasoning_ratio", 0.5))
        ai_eff = float(live_data.get("efficiency_ratio", 0.5))
        ai_expl = float(live_data.get("explanation_ratio", 0.5))
        corr_ratio = code_test_summary["pass_ratio"] if has_deterministic_tests else max(0.0, min(1.0, ai_corr))
        reas_ratio = max(0.0, min(1.0, ai_reas))
        eff_ratio = max(0.0, min(1.0, ai_eff))
        expl_ratio = max(0.0, min(1.0, ai_expl))
        feedback_en = str(live_data.get("feedback_en", "")).strip()
        feedback_kn = str(live_data.get("feedback_kn", "")).strip()
    else:
        # Transparent deterministic rule-based fallback
        if has_deterministic_tests:
            corr_ratio = float(code_test_summary["pass_ratio"])
        else:
            corr_ratio = coverage_ratio

        # Reasoning: blends concept coverage + logical/stepwise structure (never grammar quality)
        if not combined_text:
            reas_ratio = 0.0
            eff_ratio = 0.0
            expl_ratio = 0.0
        else:
            reas_ratio = min(1.0, (0.45 * corr_ratio) + (0.35 * min(1.0, reasoning_hits / 4.0)) + (0.20 * min(1.0, practical_hits / 3.0)))
            # Efficiency: favors clean non-empty solutions, test pass ratio, and complexity awareness
            has_nested_loop = len(re.findall(r"\bfor\b", submitted_code or "")) >= 2
            complexity_bonus = 0.25 if any(k in combined_text.lower() for k in ("o(", "complexity", "hash", "dict", "set", "index", "cache", "binary")) else 0.0
            loop_penalty = 0.12 if has_nested_loop and has_deterministic_tests and corr_ratio < 1.0 else 0.0
            eff_ratio = max(0.0, min(1.0, (0.55 * corr_ratio) + (0.25 * min(1.0, practical_hits / 3.0)) + complexity_bonus - loop_penalty))
            # Explanation: rewards substantive explanation present without penalizing language polish
            word_count = len(answer_tokens)
            expl_ratio = min(1.0, (0.55 * min(1.0, word_count / 25.0)) + (0.45 * coverage_ratio)) if word_count > 0 else (0.15 if submitted_code else 0.0)

        feedback_en, feedback_kn = _build_bilingual_feedback(
            skill_name=skill_name,
            total_score=round(
                corr_ratio * w_corr + reas_ratio * w_reas + eff_ratio * w_eff + expl_ratio * w_expl,
                2,
            ),
            code_summary=code_test_summary,
            matched_concepts=matched_concepts,
            missing_concepts=missing_concepts,
            evaluation_mode="demo_rule_based",
        )

    correctness_score = _clamp(corr_ratio * w_corr, 0.0, w_corr)
    reasoning_score = _clamp(reas_ratio * w_reas, 0.0, w_reas)
    efficiency_score = _clamp(eff_ratio * w_eff, 0.0, w_eff)
    explanation_score = _clamp(expl_ratio * w_expl, 0.0, w_expl)
    total_score = _clamp(correctness_score + reasoning_score + efficiency_score + explanation_score, 0.0, 100.0)

    if not feedback_en or not feedback_kn:
        fb_en, fb_kn = _build_bilingual_feedback(
            skill_name=skill_name,
            total_score=total_score,
            code_summary=code_test_summary,
            matched_concepts=matched_concepts,
            missing_concepts=missing_concepts,
            evaluation_mode=evaluation_mode,
        )
        feedback_en = feedback_en or fb_en
        feedback_kn = feedback_kn or fb_kn

    return {
        "total_score": total_score,
        "correctness_score": correctness_score,
        "reasoning_score": reasoning_score,
        "efficiency_score": efficiency_score,
        "explanation_score": explanation_score,
        "feedback": feedback_en,
        "feedback_kn": feedback_kn,
        "rubric_weights_used": {
            "correctness": w_corr,
            "reasoning": w_reas,
            "efficiency": w_eff,
            "explanation": w_expl,
        },
        "evidence_summary": {
            "deterministic_code_tests": code_test_summary or {"total_cases": 0, "passed_cases": 0},
            "matched_concepts": matched_concepts,
            "missing_concepts": missing_concepts,
            "language_used": language,
            "fairness_note": "No penalty applied for accent, grammar, fluency, or typing speed.",
            "evaluation_mode": evaluation_mode,
        },
        "evaluation_version": EVALUATION_VERSION,
        "evaluation_mode": evaluation_mode,
    }


def select_adaptive_difficulty(recent_scores: list[float]) -> str:
    """Select the next assessment difficulty from recent learner performance."""
    if not recent_scores:
        return "easy"
    avg = sum(recent_scores[:3]) / len(recent_scores[:3])
    if avg >= 75:
        return "hard"
    if avg >= 45:
        return "medium"
    return "easy"


def generate_roadmap_plan(
    *,
    job_title: str,
    gap_recommendations: list[dict],
    language: str = "en",
) -> dict[str, Any]:
    """Generate a structured weekly learning roadmap plan from skill-gap data."""
    if _active_provider() != "fallback" and gap_recommendations:
        prompt = (
            f"Create a concise weekly learning roadmap for role '{job_title}' "
            f"based strictly on these skill gaps: {json.dumps(gap_recommendations[:6])}.\n"
            "Return JSON with keys: summary_en, summary_kn, tasks (list of "
            "{week_number, skill_id, topic, description_en, description_kn, estimated_time, priority})."
        )
        live_data, mode = _call_live_ai(prompt)
        if live_data and isinstance(live_data.get("tasks"), list) and live_data["tasks"]:
            return {
                "summary_en": str(live_data.get("summary_en", "")),
                "summary_kn": str(live_data.get("summary_kn", "")),
                "tasks": live_data["tasks"],
                "generation_mode": mode,
            }

    # Deterministic rule-based weekly roadmap
    tasks = []
    week = 1
    for idx, item in enumerate(gap_recommendations, start=1):
        skill_name = item["skill_name"]
        skill_id = item["skill_id"]
        target_level = item["required_level"]
        resources = item.get("resources") or []
        primary_url = resources[0]["resource_url"] if resources else ""
        est_minutes = resources[0]["estimated_minutes"] if resources else 90

        tasks.append(
            {
                "week_number": week,
                "skill_id": skill_id,
                "topic": f"Build {skill_name} foundations toward {target_level}",
                "description_en": item["recommended_practice"],
                "description_kn": (
                    f"{skill_name} ಕೌಶಲ್ಯವನ್ನು {target_level} ಮಟ್ಟಕ್ಕೆ ಸುಧಾರಿಸಲು ಅಭ್ಯಾಸ ಮಾಡಿ ಮತ್ತು "
                    "ಮೌಲ್ಯಮಾಪನವನ್ನು ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ."
                ),
                "resource_url": primary_url,
                "estimated_time": est_minutes,
                "priority": idx,
            }
        )
        # Add hands-on mini-practice task for high-priority gaps
        if item["importance_weight"] >= 4 or item["status"] == "missing":
            tasks.append(
                {
                    "week_number": week,
                    "skill_id": skill_id,
                    "topic": f"Hands-on {skill_name} practice & reassessment",
                    "description_en": (
                        f"Complete a timed practical challenge in {skill_name}, review rubric feedback, "
                        "and upload a small project artifact if helpful."
                    ),
                    "description_kn": (
                        f"{skill_name} ನಲ್ಲಿ ಪ್ರಾಯೋಗಿಕ ಸವಾಲನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ ಮತ್ತು ರೂಬ್ರಿಕ್ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ."
                    ),
                    "resource_url": resources[1]["resource_url"] if len(resources) > 1 else primary_url,
                    "estimated_time": 60,
                    "priority": idx + 1,
                }
            )
        if idx % 2 == 0:
            week += 1

    if not tasks:
        summary_en = (
            f"You currently meet all required MVP skill thresholds for {job_title}. "
            "Focus on advanced projects and maintaining verified credentials."
        )
        summary_kn = f"{job_title} ಹುದ್ದೆಗೆ ಅಗತ್ಯವಿರುವ ಎಲ್ಲಾ ಕೌಶಲ್ಯ ಮಟ್ಟಗಳನ್ನು ನೀವು ಈಗಾಗಲೇ ತಲುಪಿದ್ದೀರಿ."
    else:
        summary_en = (
            f"Personalized {week}-week plan for {job_title}, prioritized by skill gap size and role relevance "
            "(generated in demo rule-based mode)."
        )
        summary_kn = f"{job_title} ಹುದ್ದೆಗೆ ನಿಮ್ಮ ಕೌಶಲ್ಯ ಅಂತರದ ಆಧಾರದ ಮೇಲೆ ರೂಪಿಸಿದ {week}-ವಾರಗಳ ಕಲಿಕಾ ಯೋಜನೆ."

    return {
        "summary_en": summary_en,
        "summary_kn": summary_kn,
        "tasks": tasks,
        "generation_mode": "demo_rule_based",
    }
