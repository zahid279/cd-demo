"""AST-checked isolated subprocess runner for deterministic Python coding tests.

NOTE: For local MVP use only. For multi-tenant untrusted internet execution in production,
run user code inside ephemeral containers (e.g., Docker/gVisor/Firecracker) with cgroup limits.
"""
import ast
import json
import subprocess
import sys

from django.conf import settings

BLOCKED_IMPORTS = {
    "os", "sys", "subprocess", "socket", "shutil", "pathlib", "urllib", "http",
    "ftplib", "smtplib", "ctypes", "importlib", "multiprocessing", "threading",
    "signal", "resource", "tempfile", "pickle", "marshal", "builtins",
}

BLOCKED_CALLS = {
    "open", "eval", "exec", "compile", "__import__", "input", "breakpoint",
    "globals", "locals", "vars", "getattr", "setattr", "delattr",
}


def validate_code_safety(code: str) -> tuple[bool, str]:
    """Perform static AST validation to reject disallowed imports and calls."""
    if not code or not code.strip():
        return False, "No code submitted."
    if len(code) > 20_000:
        return False, "Submitted code exceeds maximum allowed length (20,000 characters)."
    try:
        tree = ast.parse(code)
    except SyntaxError as exc:
        return False, f"Syntax error on line {exc.lineno}: {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in BLOCKED_IMPORTS:
                    return False, f"Import of '{root}' is not allowed in assessment sandbox."
        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root in BLOCKED_IMPORTS:
                return False, f"Import from '{root}' is not allowed in assessment sandbox."
        elif isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
            if node.func.id in BLOCKED_CALLS:
                return False, f"Call to '{node.func.id}()' is not allowed in assessment sandbox."
    return True, ""


_HARNESS_SCRIPT = r"""
import json, sys, math, collections, heapq, bisect, itertools, functools, re

payload = json.loads(sys.stdin.read())
user_code = payload["code"]
test_cases = payload["test_cases"]

safe_builtins = {
    "abs": abs, "all": all, "any": any, "bool": bool, "dict": dict,
    "enumerate": enumerate, "filter": filter, "float": float, "frozenset": frozenset,
    "int": int, "isinstance": isinstance, "len": len, "list": list, "map": map,
    "max": max, "min": min, "pow": pow, "range": range, "reversed": reversed,
    "round": round, "set": set, "sorted": sorted, "str": str, "sum": sum,
    "tuple": tuple, "zip": zip, "True": True, "False": False, "None": None,
    "ValueError": ValueError, "TypeError": TypeError, "KeyError": KeyError,
    "IndexError": IndexError, "ZeroDivisionError": ZeroDivisionError,
}

namespace = {
    "__builtins__": safe_builtins,
    "math": math,
    "collections": collections,
    "heapq": heapq,
    "bisect": bisect,
    "itertools": itertools,
    "functools": functools,
    "re": re,
}

exec(compile(user_code, "<submission>", "exec"), namespace)

results = []
for idx, case in enumerate(test_cases):
    fn_name = case.get("function_name", "solve")
    args = case.get("args", [])
    kwargs = case.get("kwargs", {})
    expected = case.get("expected")
    is_hidden = bool(case.get("is_hidden", False))
    try:
        fn = namespace.get(fn_name)
        if not callable(fn):
            raise NameError(f"Function '{fn_name}' not found.")
        actual = fn(*args, **kwargs)
        passed = actual == expected
        entry = {"case_index": idx + 1, "is_hidden": is_hidden, "passed": passed}
        if not is_hidden:
            entry["expected"] = expected
            entry["actual"] = actual
        results.append(entry)
    except Exception as exc:
        entry = {"case_index": idx + 1, "is_hidden": is_hidden, "passed": False, "error": type(exc).__name__}
        if not is_hidden:
            entry["error_detail"] = str(exc)[:200]
        results.append(entry)

sys.stdout.write(json.dumps({"results": results}))
"""


def run_coding_test_cases(code: str, test_cases: list[dict]) -> dict:
    """Execute deterministic test cases against learner Python code in an isolated subprocess.

    Hidden test case inputs and expected outputs are never returned in the summary payload.
    """
    if not test_cases:
        return {
            "total_cases": 0,
            "passed_cases": 0,
            "hidden_total": 0,
            "hidden_passed": 0,
            "pass_ratio": 0.0,
            "case_results": [],
            "error": "",
        }

    is_safe, safety_error = validate_code_safety(code)
    if not is_safe:
        return {
            "total_cases": len(test_cases),
            "passed_cases": 0,
            "hidden_total": sum(1 for c in test_cases if c.get("is_hidden")),
            "hidden_passed": 0,
            "pass_ratio": 0.0,
            "case_results": [],
            "error": safety_error,
        }

    timeout_seconds = max(1, min(10, int(settings.CODE_EXEC_TIMEOUT_SECONDS)))
    payload = json.dumps({"code": code, "test_cases": test_cases})
    try:
        proc = subprocess.run(
            [sys.executable, "-I", "-S", "-c", _HARNESS_SCRIPT],
            input=payload,
            text=True,
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return {
            "total_cases": len(test_cases),
            "passed_cases": 0,
            "hidden_total": sum(1 for c in test_cases if c.get("is_hidden")),
            "hidden_passed": 0,
            "pass_ratio": 0.0,
            "case_results": [],
            "error": f"Execution timed out after {timeout_seconds}s.",
        }

    if proc.returncode != 0:
        err = (proc.stderr or "Execution failed.").strip().splitlines()[-1][:240]
        return {
            "total_cases": len(test_cases),
            "passed_cases": 0,
            "hidden_total": sum(1 for c in test_cases if c.get("is_hidden")),
            "hidden_passed": 0,
            "pass_ratio": 0.0,
            "case_results": [],
            "error": err,
        }

    try:
        parsed = json.loads(proc.stdout)
        results = parsed.get("results", [])
    except json.JSONDecodeError:
        return {
            "total_cases": len(test_cases),
            "passed_cases": 0,
            "hidden_total": sum(1 for c in test_cases if c.get("is_hidden")),
            "hidden_passed": 0,
            "pass_ratio": 0.0,
            "case_results": [],
            "error": "Could not parse test runner output.",
        }

    total = len(results)
    passed = sum(1 for r in results if r.get("passed"))
    hidden_total = sum(1 for r in results if r.get("is_hidden"))
    hidden_passed = sum(1 for r in results if r.get("is_hidden") and r.get("passed"))

    return {
        "total_cases": total,
        "passed_cases": passed,
        "hidden_total": hidden_total,
        "hidden_passed": hidden_passed,
        "pass_ratio": round(passed / max(1, total), 4),
        "case_results": results,
        "error": "",
    }
