"""Idempotent management command to seed realistic fictional demo data."""
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import User, UserRole
from assessments.models import (
    Assessment,
    AssessmentResult,
    AssessmentType,
    DifficultyLevel,
    Question,
    QuestionType,
    Submission,
    SubmissionStatus,
)
from credentials.models import Credential
from credentials.services import issue_credential
from jobs.models import JobRequiredSkill, JobRole
from learners.models import LearnerProfile, ProfileVisibility, Project
from recruiters.models import RecruiterProfile, SavedCandidate
from roadmaps.models import LearningResource, Roadmap
from roadmaps.services import generate_and_save_roadmap, toggle_roadmap_task
from skills.models import Skill, SkillLevel, SkillResult, compute_skill_level


DEMO_PASSWORD = "DemoPassword123!"


class Command(BaseCommand):
    help = "Seed fictional demo data for SkillProof AI (idempotent)."

    @transaction.atomic
    def handle(self, *args, **options):
        self.stdout.write("Seeding SkillProof AI demo data...")

        # 1. Ten skills
        skills_spec = [
            ("Python", "Programming", "Core Python syntax, functions, comprehensions, exceptions, and clean code."),
            ("Data Structures & Algorithms", "Computer Science", "Arrays, hash maps, sorting, recursion, and complexity analysis."),
            ("Django", "Backend", "Models, ORM queries, REST APIs, authentication, middleware, and security."),
            ("SQL", "Databases", "Relational modeling, joins, aggregations, indexing, and query optimization."),
            ("Git", "Developer Tools", "Branching, merging, rebasing, pull requests, and collaborative history."),
            ("JavaScript", "Programming", "Modern ES6+, async/await, DOM/browser fundamentals, and data handling."),
            ("REST APIs", "Backend", "HTTP semantics, status codes, pagination, validation, and API contracts."),
            ("System Design", "Architecture", "Scalability, caching, rate limiting, reliability, and trade-off analysis."),
            ("Testing & Debugging", "Quality", "Unit tests, integration tests, edge cases, mocking, and root-cause debugging."),
            ("Cloud Basics", "Infrastructure", "Environment configuration, deployment pipelines, containers, and observability."),
        ]
        skills = {}
        for name, category, desc in skills_spec:
            skill, _ = Skill.objects.update_or_create(
                skill_name=name,
                defaults={"category": category, "description": desc},
            )
            skills[name] = skill

        # 2. Five job roles with required skill levels & weights
        roles_spec = [
            (
                "Python Developer",
                "Builds reliable backend services, APIs, and data utilities using Python and Django.",
                [
                    ("Python", SkillLevel.STRONG, 5),
                    ("Django", SkillLevel.STRONG, 5),
                    ("Data Structures & Algorithms", SkillLevel.WORKING, 4),
                    ("SQL", SkillLevel.WORKING, 4),
                    ("Git", SkillLevel.WORKING, 3),
                ],
            ),
            (
                "Backend Engineer",
                "Designs scalable REST APIs, relational databases, and resilient backend systems.",
                [
                    ("REST APIs", SkillLevel.STRONG, 5),
                    ("SQL", SkillLevel.STRONG, 5),
                    ("System Design", SkillLevel.WORKING, 4),
                    ("Python", SkillLevel.WORKING, 4),
                    ("Testing & Debugging", SkillLevel.WORKING, 3),
                ],
            ),
            (
                "Full-Stack Developer",
                "Delivers end-to-end web features spanning APIs, databases, and interactive UIs.",
                [
                    ("JavaScript", SkillLevel.STRONG, 5),
                    ("REST APIs", SkillLevel.WORKING, 4),
                    ("Python", SkillLevel.WORKING, 4),
                    ("SQL", SkillLevel.WORKING, 3),
                    ("Git", SkillLevel.WORKING, 3),
                ],
            ),
            (
                "Data Analyst",
                "Transforms raw datasets into trustworthy insights using SQL and Python.",
                [
                    ("SQL", SkillLevel.STRONG, 5),
                    ("Python", SkillLevel.WORKING, 4),
                    ("Data Structures & Algorithms", SkillLevel.BEGINNER, 2),
                    ("Testing & Debugging", SkillLevel.WORKING, 3),
                ],
            ),
            (
                "Junior DevOps Engineer",
                "Automates deployments, maintains repositories, and supports cloud reliability.",
                [
                    ("Git", SkillLevel.STRONG, 5),
                    ("Cloud Basics", SkillLevel.WORKING, 5),
                    ("Python", SkillLevel.WORKING, 3),
                    ("Testing & Debugging", SkillLevel.WORKING, 4),
                    ("System Design", SkillLevel.BEGINNER, 2),
                ],
            ),
        ]
        roles = {}
        for title, desc, reqs in roles_spec:
            role, _ = JobRole.objects.update_or_create(title=title, defaults={"description": desc})
            JobRequiredSkill.objects.filter(job_role=role).delete()
            for skill_name, req_level, weight in reqs:
                JobRequiredSkill.objects.create(
                    job_role=role,
                    skill=skills[skill_name],
                    required_level=req_level,
                    importance_weight=weight,
                )
            roles[title] = role

        # 3. Free learning resources
        resources_spec = [
            ("Python", "Official Python Tutorial", "Python.org", "https://docs.python.org/3/tutorial/", "documentation", SkillLevel.BEGINNER, 120),
            ("Python", "Real Python Clean Functions", "Real Python", "https://realpython.com/defining-your-own-python-function/", "article", SkillLevel.WORKING, 60),
            ("Data Structures & Algorithms", "CS50x Data Structures Notes", "Harvard CS50", "https://cs50.harvard.edu/x/", "course", SkillLevel.BEGINNER, 150),
            ("Data Structures & Algorithms", "NeetCode Roadmap Guide", "NeetCode", "https://neetcode.io/roadmap", "practice", SkillLevel.WORKING, 120),
            ("Django", "Django Official First App Tutorial", "Django Project", "https://docs.djangoproject.com/en/stable/intro/tutorial01/", "documentation", SkillLevel.BEGINNER, 120),
            ("Django", "DRF Official Quickstart", "Django REST Framework", "https://www.django-rest-framework.org/tutorial/quickstart/", "documentation", SkillLevel.WORKING, 90),
            ("SQL", "SQLBolt Interactive Lessons", "SQLBolt", "https://sqlbolt.com/", "interactive", SkillLevel.BEGINNER, 90),
            ("SQL", "Use The Index, Luke", "Markus Winand", "https://use-the-index-luke.com/", "article", SkillLevel.STRONG, 120),
            ("Git", "Pro Git Free Book", "Git SCM", "https://git-scm.com/book/en/v2", "book", SkillLevel.BEGINNER, 90),
            ("Git", "Learn Git Branching", "GitHub Community", "https://learngitbranching.js.org/", "interactive", SkillLevel.WORKING, 60),
            ("JavaScript", "MDN JavaScript Guide", "Mozilla", "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide", "documentation", SkillLevel.BEGINNER, 120),
            ("REST APIs", "MDN HTTP Overview", "Mozilla", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview", "documentation", SkillLevel.WORKING, 60),
            ("System Design", "System Design Primer", "GitHub", "https://github.com/donnemartin/system-design-primer", "guide", SkillLevel.WORKING, 180),
            ("Testing & Debugging", "pytest Getting Started", "pytest", "https://docs.pytest.org/en/stable/getting-started.html", "documentation", SkillLevel.WORKING, 75),
            ("Cloud Basics", "Twelve-Factor App Guide", "Heroku", "https://12factor.net/", "guide", SkillLevel.BEGINNER, 60),
        ]
        for skill_name, title, provider, url, rtype, level, minutes in resources_spec:
            LearningResource.objects.update_or_create(
                skill=skills[skill_name],
                title=title,
                defaults={
                    "provider": provider,
                    "resource_url": url,
                    "resource_type": rtype,
                    "level": level,
                    "estimated_minutes": minutes,
                    "language": "en",
                    "is_free": True,
                },
            )

        # 4. Rubrics
        coding_rubric = {"correctness": 40, "reasoning": 30, "efficiency": 20, "explanation": 10}
        case_rubric = {"correctness": 30, "reasoning": 35, "efficiency": 15, "explanation": 20}

        # 5. Ten coding challenges (with deterministic visible & hidden test cases)
        coding_challenges = [
            {
                "title": "Two Sum Indices",
                "skill": "Python",
                "difficulty": DifficultyLevel.EASY,
                "equivalent_group": "python-arrays-easy",
                "instructions": "Write `two_sum(nums, target)` returning the sorted list of two indices whose values sum to target. Explain your time complexity.",
                "instructions_kn": "`two_sum(nums, target)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ. ಎರಡು ಸಂಖ್ಯೆಗಳ ಮೊತ್ತ target ಆಗುವ ಇಂಡೆಕ್ಸ್‌ಗಳ ಪಟ್ಟಿಯನ್ನು ಹಿಂದಿರುಗಿಸಿ.",
                "starter_code": "def two_sum(nums, target):\n    # Write your solution here\n    pass\n",
                "expected_answer": "Use a dictionary/hash map to store seen value -> index in O(n) time and O(n) space.",
                "expected_concepts": ["dict", "hash", "o(n)", "index", "loop", "edge case"],
                "test_cases": [
                    {"function_name": "two_sum", "args": [[2, 7, 11, 15], 9], "expected": [0, 1], "is_hidden": False},
                    {"function_name": "two_sum", "args": [[3, 2, 4], 6], "expected": [1, 2], "is_hidden": False},
                    {"function_name": "two_sum", "args": [[3, 3], 6], "expected": [0, 1], "is_hidden": True},
                    {"function_name": "two_sum", "args": [[-1, -2, -3, -4, -5], -8], "expected": [2, 4], "is_hidden": True},
                ],
            },
            {
                "title": "Frequency Counter Top-K",
                "skill": "Python",
                "difficulty": DifficultyLevel.MEDIUM,
                "equivalent_group": "python-arrays-easy",
                "instructions": "Write `count_words(text)` returning a dictionary of lowercase word frequencies ignoring punctuation.",
                "instructions_kn": "`count_words(text)` ಫಂಕ್ಷನ್ ಬರೆದು ಪ್ರತಿಯೊಂದು ಪದದ ಪುನರಾವರ್ತನೆ ಸಂಖ್ಯೆಯನ್ನು dictionary ರೂಪದಲ್ಲಿ ನೀಡಿ.",
                "starter_code": "def count_words(text):\n    # Return dict mapping lowercase word -> count\n    pass\n",
                "expected_answer": "Normalize text to lowercase, strip punctuation using regex or char checks, count using dict.",
                "expected_concepts": ["lower", "dict", "re", "split", "o(n)", "empty"],
                "test_cases": [
                    {"function_name": "count_words", "args": ["Hello, hello world!"], "expected": {"hello": 2, "world": 1}, "is_hidden": False},
                    {"function_name": "count_words", "args": [""], "expected": {}, "is_hidden": True},
                    {"function_name": "count_words", "args": ["Python: fast, clean; python!"], "expected": {"python": 2, "fast": 1, "clean": 1}, "is_hidden": True},
                ],
            },
            {
                "title": "Valid Parentheses Checker",
                "skill": "Data Structures & Algorithms",
                "difficulty": DifficultyLevel.EASY,
                "equivalent_group": "dsa-stack-easy",
                "instructions": "Write `is_valid_brackets(s)` returning True if brackets (), [], {} are balanced and properly nested.",
                "instructions_kn": "`is_valid_brackets(s)` ಫಂಕ್ಷನ್ ಬರೆದು ಬ್ರ್ಯಾಕೆಟ್‌ಗಳು ಸರಿಯಾಗಿ ಮುಚ್ಚಲ್ಪಟ್ಟಿವೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.",
                "starter_code": "def is_valid_brackets(s):\n    pass\n",
                "expected_answer": "Use a stack and closing->opening map; return True only if stack ends empty.",
                "expected_concepts": ["stack", "pop", "o(n)", "edge", "empty", "map"],
                "test_cases": [
                    {"function_name": "is_valid_brackets", "args": ["()[]{}"], "expected": True, "is_hidden": False},
                    {"function_name": "is_valid_brackets", "args": ["(]"], "expected": False, "is_hidden": False},
                    {"function_name": "is_valid_brackets", "args": ["{[]}"], "expected": True, "is_hidden": True},
                    {"function_name": "is_valid_brackets", "args": ["(("], "expected": False, "is_hidden": True},
                ],
            },
            {
                "title": "Merge Overlapping Intervals",
                "skill": "Data Structures & Algorithms",
                "difficulty": DifficultyLevel.MEDIUM,
                "equivalent_group": "",
                "instructions": "Write `merge_intervals(intervals)` merging overlapping [start, end] pairs sorted by start.",
                "instructions_kn": "ಒಂದಕ್ಕೊಂದು ಹೊಂದಿಕೊಂಡಿರುವ [start, end] ಅಂತರಗಳನ್ನು ವಿಲೀನಗೊಳಿಸುವ ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ.",
                "starter_code": "def merge_intervals(intervals):\n    pass\n",
                "expected_answer": "Sort intervals by start time, iterate once and merge when start <= previous end.",
                "expected_concepts": ["sort", "o(n log n)", "merge", "max", "empty"],
                "test_cases": [
                    {"function_name": "merge_intervals", "args": [[[1, 3], [2, 6], [8, 10]]], "expected": [[1, 6], [8, 10]], "is_hidden": False},
                    {"function_name": "merge_intervals", "args": [[[1, 4], [4, 5]]], "expected": [[1, 5]], "is_hidden": True},
                    {"function_name": "merge_intervals", "args": [[]], "expected": [], "is_hidden": True},
                ],
            },
            {
                "title": "Binary Search Index",
                "skill": "Data Structures & Algorithms",
                "difficulty": DifficultyLevel.HARD,
                "equivalent_group": "",
                "instructions": "Write `binary_search(nums, target)` returning the index of target in a sorted list or -1 if absent.",
                "instructions_kn": "ವಿಂಗಡಿಸಿದ ಪಟ್ಟಿಯಲ್ಲಿ target ಸಂಖ್ಯೆಯ ಇಂಡೆಕ್ಸ್ ಅನ್ನು binary search ಬಳಸಿ ಹುಡುಕಿ.",
                "starter_code": "def binary_search(nums, target):\n    pass\n",
                "expected_answer": "Use low/high pointers halving search space each step for O(log n) time.",
                "expected_concepts": ["mid", "low", "high", "o(log n)", "while"],
                "test_cases": [
                    {"function_name": "binary_search", "args": [[-1, 0, 3, 5, 9, 12], 9], "expected": 4, "is_hidden": False},
                    {"function_name": "binary_search", "args": [[-1, 0, 3, 5, 9, 12], 2], "expected": -1, "is_hidden": False},
                    {"function_name": "binary_search", "args": [[5], 5], "expected": 0, "is_hidden": True},
                    {"function_name": "binary_search", "args": [[], 1], "expected": -1, "is_hidden": True},
                ],
            },
            {
                "title": "Deduplicate & Preserve Order",
                "skill": "Python",
                "difficulty": DifficultyLevel.HARD,
                "equivalent_group": "",
                "instructions": "Write `unique_in_order(items)` returning unique elements preserving first-seen order.",
                "instructions_kn": "ಮೊದಲು ಕಾಣಿಸಿಕೊಂಡ ಕ್ರಮವನ್ನು ಉಳಿಸಿಕೊಂಡು ನಕಲಿ ಅಂಶಗಳನ್ನು ತೆಗೆದುಹಾಕಿ.",
                "starter_code": "def unique_in_order(items):\n    pass\n",
                "expected_answer": "Track seen items in a set and append unseen items to result list in O(n).",
                "expected_concepts": ["set", "o(n)", "order", "seen", "list"],
                "test_cases": [
                    {"function_name": "unique_in_order", "args": [[3, 1, 2, 1, 3, 4]], "expected": [3, 1, 2, 4], "is_hidden": False},
                    {"function_name": "unique_in_order", "args": [[]], "expected": [], "is_hidden": True},
                    {"function_name": "unique_in_order", "args": [["a", "b", "a", "c"]], "expected": ["a", "b", "c"], "is_hidden": True},
                ],
            },
            {
                "title": "Slugify Title Helper",
                "skill": "Django",
                "difficulty": DifficultyLevel.EASY,
                "equivalent_group": "",
                "instructions": "Write `make_slug(title)` converting a string to lowercase hyphen-separated alphanumeric words.",
                "instructions_kn": "ಶೀರ್ಷಿಕೆಯನ್ನು URL slug ಆಗಿ ಪರಿವರ್ತಿಸುವ `make_slug(title)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ.",
                "starter_code": "import re\n\ndef make_slug(title):\n    pass\n",
                "expected_answer": "Lowercase, extract/replace non-alphanumeric runs with single hyphens, strip edge hyphens.",
                "expected_concepts": ["re", "lower", "strip", "hyphen", "edge"],
                "test_cases": [
                    {"function_name": "make_slug", "args": ["Hello World!"], "expected": "hello-world", "is_hidden": False},
                    {"function_name": "make_slug", "args": ["  SkillProof AI: v1.0  "], "expected": "skillproof-ai-v1-0", "is_hidden": True},
                ],
            },
            {
                "title": "Flatten Nested Arrays",
                "skill": "JavaScript",
                "difficulty": DifficultyLevel.MEDIUM,
                "equivalent_group": "",
                "instructions": "Implement `flatten_list(items)` (using Python harness for automated MVP scoring) and explain the equivalent JS recursive/flat approach.",
                "instructions_kn": "ಒಳಗೆ ಅಡಕವಾಗಿರುವ ಪಟ್ಟಿಗಳನ್ನು ಒಂದೇ ಪಟ್ಟಿಯಾಗಿ ಪರಿವರ್ತಿಸಿ ಮತ್ತು JavaScript ವಿಧಾನವನ್ನು ವಿವರಿಸಿ.",
                "starter_code": "def flatten_list(items):\n    pass\n",
                "expected_answer": "Recurse on list items or use Array.prototype.flat(Infinity) in JavaScript.",
                "expected_concepts": ["recursive", "flat", "array", "base case", "o(n)"],
                "test_cases": [
                    {"function_name": "flatten_list", "args": [[1, [2, [3, 4], 5]]], "expected": [1, 2, 3, 4, 5], "is_hidden": False},
                    {"function_name": "flatten_list", "args": [[[], [1], []]], "expected": [1], "is_hidden": True},
                ],
            },
            {
                "title": "Paginate Results Slice",
                "skill": "REST APIs",
                "difficulty": DifficultyLevel.EASY,
                "equivalent_group": "",
                "instructions": "Write `paginate(items, page, page_size)` returning a dict with keys `items`, `total`, `page`, `has_next`.",
                "instructions_kn": "API ಫಲಿತಾಂಶಗಳನ್ನು page ಮತ್ತು page_size ಆಧಾರದ ಮೇಲೆ ವಿಭಜಿಸುವ ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ.",
                "starter_code": "def paginate(items, page, page_size):\n    pass\n",
                "expected_answer": "Validate positive page/page_size, slice items[start:end], compute has_next = end < total.",
                "expected_concepts": ["slice", "total", "has_next", "offset", "validation"],
                "test_cases": [
                    {"function_name": "paginate", "args": [[1, 2, 3, 4, 5], 1, 2], "expected": {"items": [1, 2], "total": 5, "page": 1, "has_next": True}, "is_hidden": False},
                    {"function_name": "paginate", "args": [[1, 2, 3, 4, 5], 3, 2], "expected": {"items": [5], "total": 5, "page": 3, "has_next": False}, "is_hidden": True},
                ],
            },
            {
                "title": "Detect Passing Test Ratios",
                "skill": "Testing & Debugging",
                "difficulty": DifficultyLevel.EASY,
                "equivalent_group": "",
                "instructions": "Write `pass_rate(results)` returning rounded percentage (1 decimal) of True values in a list of booleans, or 0.0 if empty.",
                "instructions_kn": "ಪರೀಕ್ಷಾ ಫಲಿತಾಂಶಗಳಲ್ಲಿ ಉತ್ತೀರ್ಣರಾದ ಶೇಕಡಾವಾರು ಪ್ರಮಾಣವನ್ನು ಲೆಕ್ಕಹಾಕಿ.",
                "starter_code": "def pass_rate(results):\n    pass\n",
                "expected_answer": "Guard against empty list (avoid ZeroDivisionError), sum True values, divide by len and round.",
                "expected_concepts": ["empty", "zero", "round", "sum", "edge case"],
                "test_cases": [
                    {"function_name": "pass_rate", "args": [[True, False, True, True]], "expected": 75.0, "is_hidden": False},
                    {"function_name": "pass_rate", "args": [[]], "expected": 0.0, "is_hidden": True},
                ],
            },
        ]
        assessments = {}
        for item in coding_challenges:
            assessment, _ = Assessment.objects.update_or_create(
                title=item["title"],
                defaults={
                    "assessment_type": AssessmentType.CODING,
                    "skill": skills[item["skill"]],
                    "difficulty": item["difficulty"],
                    "equivalent_group": item["equivalent_group"],
                    "instructions": item["instructions"],
                    "instructions_kn": item["instructions_kn"],
                    "evaluation_rubric": coding_rubric,
                    "duration": 30,
                    "is_active": True,
                },
            )
            Question.objects.update_or_create(
                assessment=assessment,
                order=1,
                defaults={
                    "question_text": item["instructions"],
                    "question_text_kn": item["instructions_kn"],
                    "question_type": QuestionType.CODING,
                    "starter_code": item["starter_code"],
                    "expected_answer": item["expected_answer"],
                    "test_cases": item["test_cases"],
                    "expected_concepts": item["expected_concepts"],
                    "marks": 100,
                },
            )
            assessments[item["title"]] = assessment

        # 6. Five case studies
        case_studies = [
            {
                "title": "Optimize Slow Django Endpoint",
                "skill": "Django",
                "difficulty": DifficultyLevel.MEDIUM,
                "instructions": "An API listing 500 learners takes 4.5s due to per-row skill queries. Diagnose the issue and explain your fix and verification plan.",
                "instructions_kn": "500 ಕಲಿಯುವವರನ್ನು ತೋರಿಸುವ API ನಿಧಾನವಾಗಿದೆ. ಸಮಸ್ಯೆಯನ್ನು ಗುರುತಿಸಿ ಮತ್ತು ಪರಿಹಾರವನ್ನು ವಿವರಿಸಿ.",
                "expected_answer": "Identify N+1 queries; apply select_related/prefetch_related, pagination, DB indexes, and measure with query count tests.",
                "expected_concepts": ["n+1", "select_related", "prefetch_related", "pagination", "index", "cache", "test"],
            },
            {
                "title": "Design SQL Schema for Orders",
                "skill": "SQL",
                "difficulty": DifficultyLevel.MEDIUM,
                "instructions": "Design a normalized relational schema for users, products, orders, and order_items. Explain primary/foreign keys, constraints, and key indexes.",
                "instructions_kn": "ಬಳಕೆದಾರರು ಮತ್ತು ಆರ್ಡರ್‌ಗಳಿಗಾಗಿ SQL ಡೇಟಾಬೇಸ್ ವಿನ್ಯಾಸವನ್ನು ವಿವರಿಸಿ.",
                "expected_answer": "Use foreign keys, CHECK constraints on positive price/quantity, transactions on checkout, and composite index on (user_id, created_at).",
                "expected_concepts": ["foreign key", "primary key", "index", "constraint", "transaction", "normalize", "join"],
            },
            {
                "title": "Git Merge Conflict Recovery",
                "skill": "Git",
                "difficulty": DifficultyLevel.EASY,
                "instructions": "Two feature branches edited the same settings file and caused a conflict before release. Explain how you safely resolve, test, and communicate it.",
                "instructions_kn": "ಎರಡು Git ಬ್ರಾಂಚ್‌ಗಳಲ್ಲಿ ಉಂಟಾದ merge conflict ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಬಗೆಹರಿಸುವ ವಿಧಾನವನ್ನು ವಿವರಿಸಿ.",
                "expected_answer": "Pull latest main, inspect conflict markers, resolve keeping both valid changes, run automated tests, commit, and open/update PR for review.",
                "expected_concepts": ["branch", "conflict", "pull", "test", "commit", "review", "pr"],
            },
            {
                "title": "Design Rate-Limited Public Verify API",
                "skill": "System Design",
                "difficulty": DifficultyLevel.HARD,
                "instructions": "Design a globally fast, tamper-evident public credential verification endpoint handling spikes while protecting signing keys.",
                "instructions_kn": "ಸಾರ್ವಜನಿಕ ಪ್ರಮಾಣಪತ್ರ ಪರಿಶೀಲನಾ API ಅನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಮತ್ತು ವೇಗವಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಿ.",
                "expected_answer": "Store private key in HSM/env vault, serve public verification with caching/CDN, apply rate limiting, log anomalies, and keep revocation checks fresh.",
                "expected_concepts": ["cache", "rate limit", "key", "revocation", "signature", "cdn", "security"],
            },
            {
                "title": "Low-Bandwidth Cloud Deployment Checklist",
                "skill": "Cloud Basics",
                "difficulty": DifficultyLevel.EASY,
                "instructions": "Your app serves learners on slow mobile networks. Explain deployment, environment secrets, asset compression, and health monitoring steps.",
                "instructions_kn": "ನಿಧಾನಗತಿಯ ಇಂಟರ್ನೆಟ್ ಬಳಕೆದಾರರಿಗಾಗಿ ಕ್ಲೌಡ್ ಡಿಪ್ಲಾಯ್‌ಮೆಂಟ್ ಹಂತಗಳನ್ನು ವಿವರಿಸಿ.",
                "expected_answer": "Use env vars for secrets, gzip/brotli compression, CDN caching, health checks, rollback strategy, and HTTPS.",
                "expected_concepts": ["env", "secret", "cache", "compression", "https", "health", "rollback"],
            },
        ]
        for item in case_studies:
            assessment, _ = Assessment.objects.update_or_create(
                title=item["title"],
                defaults={
                    "assessment_type": AssessmentType.CASE_STUDY,
                    "skill": skills[item["skill"]],
                    "difficulty": item["difficulty"],
                    "instructions": item["instructions"],
                    "instructions_kn": item["instructions_kn"],
                    "evaluation_rubric": case_rubric,
                    "duration": 25,
                    "is_active": True,
                },
            )
            Question.objects.update_or_create(
                assessment=assessment,
                order=1,
                defaults={
                    "question_text": item["instructions"],
                    "question_text_kn": item["instructions_kn"],
                    "question_type": QuestionType.CASE_STUDY,
                    "starter_code": "",
                    "expected_answer": item["expected_answer"],
                    "test_cases": [],
                    "expected_concepts": item["expected_concepts"],
                    "marks": 100,
                },
            )
            assessments[item["title"]] = assessment

        # 7. Admin demo account
        admin_user, created = User.objects.get_or_create(
            email="admin@skillproof.demo",
            defaults={"role": UserRole.ADMIN, "is_staff": True, "is_superuser": True, "is_demo": True},
        )
        if created:
            admin_user.set_password(DEMO_PASSWORD)
            admin_user.save()

        # 8. Two fictional recruiters
        recruiters_spec = [
            ("recruiter1@skillproof.demo", "Deccan Cloud Labs (Demo)", "Engineering Manager", "Hiring practical Python and backend engineers across India."),
            ("recruiter2@skillproof.demo", "Kaveri Digital Systems (Demo)", "Technical Recruiter", "Focused on skill-verified graduates and full-stack developers."),
        ]
        recruiters = []
        for email, company, designation, desc in recruiters_spec:
            rec_user, created = User.objects.get_or_create(
                email=email,
                defaults={"role": UserRole.RECRUITER, "is_demo": True},
            )
            if created:
                rec_user.set_password(DEMO_PASSWORD)
                rec_user.save()
            RecruiterProfile.objects.update_or_create(
                user=rec_user,
                defaults={
                    "company_name": company,
                    "designation": designation,
                    "company_description": desc,
                    "is_demo": True,
                },
            )
            recruiters.append(rec_user)

        # 9. Five fictional learners with historical growth data
        learners_spec = [
            (
                "aarav@skillproof.demo",
                "Aarav Nair (Demo)",
                "B.E. Computer Science",
                "en",
                "Python Developer",
                ProfileVisibility.PUBLIC,
                "Building backend APIs with Python, Django, and SQL. Passionate about clean, testable code.",
                {},
                [
                    ("Python", "Two Sum Indices", 62.0, 21),
                    ("Python", "Two Sum Indices", 86.0, 7),
                    ("Django", "Optimize Slow Django Endpoint", 78.0, 5),
                    ("SQL", "Design SQL Schema for Orders", 68.0, 3),
                ],
            ),
            (
                "divya@skillproof.demo",
                "Divya Shetty (Demo)",
                "B.Sc. Computer Applications",
                "kn",
                "Backend Engineer",
                ProfileVisibility.PUBLIC,
                "Backend learner practicing REST APIs and SQL optimization in English and Kannada.",
                {"extra_time_percent": 25, "simplified_language": True},
                [
                    ("REST APIs", "Paginate Results Slice", 81.0, 10),
                    ("SQL", "Design SQL Schema for Orders", 76.0, 4),
                    ("Git", "Git Merge Conflict Recovery", 69.0, 2),
                ],
            ),
            (
                "rohan@skillproof.demo",
                "Rohan Kulkarni (Demo)",
                "M.C.A.",
                "en",
                "Full-Stack Developer",
                ProfileVisibility.RECRUITERS,
                "Full-stack enthusiast focusing on JavaScript, Python APIs, and automated testing.",
                {},
                [
                    ("JavaScript", "Flatten Nested Arrays", 79.0, 9),
                    ("Python", "Frequency Counter Top-K", 54.0, 6),
                    ("Testing & Debugging", "Detect Passing Test Ratios", 84.0, 3),
                ],
            ),
            (
                "meera@skillproof.demo",
                "Meera Iyer (Demo)",
                "B.Tech Information Science",
                "en",
                "Data Analyst",
                ProfileVisibility.RECRUITERS,
                "Working on SQL analytics and Python automation scripts.",
                {},
                [
                    ("SQL", "Design SQL Schema for Orders", 88.0, 12),
                    ("Data Structures & Algorithms", "Valid Parentheses Checker", 61.0, 4),
                ],
            ),
            (
                "karthik@skillproof.demo",
                "Karthik Rao (Demo)",
                "Self-taught Developer",
                "kn",
                "Junior DevOps Engineer",
                ProfileVisibility.PRIVATE,
                "Exploring Git workflows and cloud basics privately before sharing my portfolio.",
                {"extra_time_percent": 20},
                [
                    ("Git", "Git Merge Conflict Recovery", 58.0, 5),
                    ("Cloud Basics", "Low-Bandwidth Cloud Deployment Checklist", 44.0, 2),
                ],
            ),
        ]

        now = timezone.now()
        seeded_learners = []
        for email, display_name, edu, lang, role_title, vis, bio, accomm, history in learners_spec:
            learner_user, created = User.objects.get_or_create(
                email=email,
                defaults={"role": UserRole.LEARNER, "is_demo": True},
            )
            if created:
                learner_user.set_password(DEMO_PASSWORD)
                learner_user.save()
            LearnerProfile.objects.update_or_create(
                user=learner_user,
                defaults={
                    "display_name": display_name,
                    "education_level": edu,
                    "preferred_language": lang,
                    "career_interest": roles[role_title],
                    "career_interest_text": role_title,
                    "bio": bio,
                    "profile_visibility": vis,
                    "accessibility_accommodations": accomm,
                    "is_demo": True,
                },
            )
            seeded_learners.append(learner_user)

            # Only create demo submissions/results/credentials once per learner
            if not Submission.objects.filter(learner=learner_user).exists():
                attempt_counter = {}
                for skill_name, assessment_title, score, days_ago in history:
                    assessment = assessments[assessment_title]
                    question = assessment.questions.first()
                    attempt_counter[assessment.id] = attempt_counter.get(assessment.id, 0) + 1
                    ts = now - timedelta(days=days_ago)

                    sub = Submission.objects.create(
                        learner=learner_user,
                        assessment=assessment,
                        question=question,
                        submitted_answer=f"[DEMO EVIDENCE] Explained approach, edge cases, and trade-offs for {assessment_title}.",
                        submitted_code="# [DEMO CODE SUBMISSION]" if assessment.assessment_type == AssessmentType.CODING else "",
                        language_used=lang,
                        submitted_at=ts,
                        status=SubmissionStatus.EVALUATED,
                        attempt_number=attempt_counter[assessment.id],
                        accommodation_applied=accomm,
                    )
                    level = compute_skill_level(score)
                    rubric = assessment.get_rubric()
                    AssessmentResult.objects.create(
                        submission=sub,
                        total_score=score,
                        correctness_score=round(score * rubric["correctness"] / 100.0, 2),
                        reasoning_score=round(score * rubric["reasoning"] / 100.0, 2),
                        efficiency_score=round(score * rubric["efficiency"] / 100.0, 2),
                        explanation_score=round(score * rubric["explanation"] / 100.0, 2),
                        skill_level=level,
                        feedback=f"[DEMO RESULT] Demonstrated {level} performance in {skill_name}. Produced in demo rule-based mode.",
                        feedback_kn=f"[ಡೆಮೊ ಫಲಿತಾಂಶ] {skill_name} ಕೌಶಲ್ಯದಲ್ಲಿ {level} ಮಟ್ಟದ ಪ್ರದರ್ಶನ.",
                        rubric_weights_used=rubric,
                        evidence_summary={"demo": True, "evaluation_mode": "demo_rule_based"},
                        evaluation_version="rubric-v1.0",
                        evaluation_mode="demo_rule_based",
                        evaluated_at=ts,
                    )
                    SkillResult.objects.create(
                        learner=learner_user,
                        skill=skills[skill_name],
                        score=score,
                        level=level,
                        evidence_reference=f"Submission:{sub.id}",
                        evaluation_version="rubric-v1.0",
                        evaluation_mode="demo_rule_based",
                        assessment_date=ts,
                    )

            # Portfolio project
            if not Project.objects.filter(learner=learner_user).exists():
                proj = Project.objects.create(
                    learner=learner_user,
                    title=f"{role_title} Capstone (Demo)",
                    description=f"Sample fictional portfolio project demonstrating applied {role_title} workflows.",
                    repository_url=f"https://github.com/skillproof-demo/{learner_user.email.split('@')[0]}-project",
                )
                first_skill = skills[history[0][0]]
                proj.skills.add(first_skill)

            # Issue credential for learners with Strong skill (>= 75)
            strong_sr = (
                SkillResult.objects.filter(learner=learner_user, level=SkillLevel.STRONG)
                .order_by("-score")
                .first()
            )
            if strong_sr and not Credential.objects.filter(learner=learner_user, skill=strong_sr.skill).exists():
                issue_credential(
                    learner=learner_user,
                    skill=strong_sr.skill,
                    skill_result=strong_sr,
                    is_demo=True,
                )

            # Generate initial roadmap once
            if not Roadmap.objects.filter(learner=learner_user).exists():
                roadmap, _ = generate_and_save_roadmap(
                    learner=learner_user,
                    job_role=roles[role_title],
                    language=lang,
                )
                first_task = roadmap.tasks.first()
                if first_task:
                    toggle_roadmap_task(first_task, True)

        # 10. Save sample candidate for recruiter 1
        SavedCandidate.objects.get_or_create(
            recruiter=recruiters[0],
            learner=seeded_learners[0],
            defaults={"notes": "Strong Python growth from 62 to 86 across attempts (demo)."},
        )

        self.stdout.write(
            self.style.SUCCESS(
                "Demo seed complete! "
                f"Skills: {Skill.objects.count()}, JobRoles: {JobRole.objects.count()}, "
                f"Assessments: {Assessment.objects.count()}, Learners: {User.objects.filter(role=UserRole.LEARNER).count()}, "
                f"Recruiters: {User.objects.filter(role=UserRole.RECRUITER).count()}, "
                f"Credentials: {Credential.objects.count()}."
            )
        )
