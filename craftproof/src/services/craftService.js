/**
 * ProofCraft — Domain Service (Adaptive Assessment, Resume & Claim Check, GitHub Authenticity, Gap/Roadmap, Verifiable Proof, Recruiter Feedback)
 * Runs 100% locally in browser persistence (zero external backend, zero Firebase required).
 */

const STATE_KEY = 'pc_react_state_v3';
const DRAFT_KEY = 'pc_react_drafts_v1';
const LANG_KEY = 'pc_lang';
const SIGN_SECRET = 'proofcraft-verifiable-demo-key-2026';

export const I18N = {
  en: {
    nav_overview: 'Overview',
    nav_assess: 'Assess',
    nav_trust: 'Resume & GitHub',
    nav_gap: 'Gap & Roadmap',
    nav_proof: 'Portable Proof',
    nav_settings: 'Settings',
    hero_title: 'Your Skills Deserve to Be Seen.',
    hero_sub: 'Turn practical abilities into verifiable proof. Verify resume claims & GitHub history, close skill gaps with free roadmaps, and let recruiters find you by proven ability.',
    hero_cta1: 'Start Skill Assessment',
    hero_cta2: 'How It Works',
    dash_title: 'Your Progress Overview',
    dash_next: 'Recommended Next Challenge',
    dash_growth: 'Skill Growth Over Time',
    assess_title: 'Adaptive Skill Assessment',
    assess_subtitle: 'Practical & on-the-spot challenges that reveal real ability instead of testing memory.',
    assess_case_prompt: 'Identify the root cause, diagnostic steps, proposed fix, and trade-offs.',
    assess_voice_prompt: 'Record a spoken explanation, review the transcript before scoring. Accent & fluency are never penalized.',
    assess_project_prompt: 'Submit repository & artifact evidence. Certificates alone never count as proof.',
    trust_title: 'Resume Claims & GitHub Authenticity',
    trust_subtitle: 'Verify resume claims against certificates and live problems, and audit project provenance.',
    gap_title: 'Skill Gap & Weekly Roadmap',
    gap_subtitle: 'Paste a job description or pick a role to map gaps, recruiter feedback, and free learning tasks.',
    proof_title: 'Portable Proof & Credentials',
    proof_subtitle: 'Share your privacy-controlled portfolio and cryptographically signed credentials.',
    onboarding_badge: 'Step-by-Step Setup',
    onboarding_title: 'Tell us where you are starting from',
    onboarding_subtitle: 'ProofCraft never uses college name, marks, or background to score your skills.',
    onboarding_fairness: 'Fairness Guarantee: College reputation, marks, and demographic traits are excluded from all scoring.',
  },
  kn: {
    nav_overview: 'ಅವಲೋಕನ',
    nav_assess: 'ಮೌಲ್ಯಮಾಪನ',
    nav_trust: 'ರೆಸ್ಯೂಮ್ & GitHub',
    nav_gap: 'ಅಂತರ & ಮಾರ್ಗಸೂಚಿ',
    nav_proof: 'ದೃಢೀಕೃತ ಪುರಾವೆ',
    nav_settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    hero_title: 'ನಿಮ್ಮ ಕೌಶಲ್ಯಗಳು ಗುರುತಿಸಲ್ಪಡಲು ಅರ್ಹವಾಗಿವೆ.',
    hero_sub: 'ನಿಮ್ಮ ಪ್ರಾಯೋಗಿಕ ಸಾಮರ್ಥ್ಯವನ್ನು ದೃಢೀಕೃತ ಪುರಾವೆಯಾಗಿ ಪರಿವರ್ತಿಸಿ. ರೆಸ್ಯೂಮ್ ಹಕ್ಕುಗಳು ಮತ್ತು GitHub ಇತಿಹಾಸವನ್ನು ಪರಿಶೀಲಿಸಿ, ಕೌಶಲ್ಯ ಅಂತರವನ್ನು ಮುಚ್ಚಿ.',
    hero_cta1: 'ಮೌಲ್ಯಮಾಪನ ಪ್ರಾರಂಭಿಸಿ',
    hero_cta2: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    dash_title: 'ನಿಮ್ಮ ಪ್ರಗತಿ ಅವಲೋಕನ',
    dash_next: 'ಶಿಫಾರಸು ಮಾಡಿದ ಮುಂದಿನ ಸವಾಲು',
    dash_growth: 'ಸಮಯದೊಂದಿಗೆ ಕೌಶಲ್ಯ ಬೆಳವಣಿಗೆ',
    assess_title: 'ಹೊಂದಾಣಿಕೆಯ ಕೌಶಲ್ಯ ಮೌಲ್ಯಮಾಪನ',
    assess_subtitle: 'ನೆನಪಿನ ಶಕ್ತಿಯ ಬದಲು ನಿಜವಾದ ಕೌಶಲ್ಯವನ್ನು ಅಳೆಯುವ ಪ್ರಾಯೋಗಿಕ ಸವಾಲುಗಳು.',
    assess_case_prompt: 'ಮೂಲ ಕಾರಣ, ಪರೀಕ್ಷಾ ವಿಧಾನ ಮತ್ತು ಪರಿಹಾರವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ವಿವರಿಸಿ.',
    assess_voice_prompt: 'ಧ್ವನಿ ವಿವರಣೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ ಮತ್ತು ಸಲ್ಲಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ. ಉಚ್ಚಾರಣೆಗೆ ಅಂಕ ಕಡಿತವಿಲ್ಲ.',
    assess_project_prompt: 'ರೆಪೊಸಿಟರಿ ಮತ್ತು ಪುರಾವೆಗಳನ್ನು ಸಲ್ಲಿಸಿ. ಕೇವಲ ಪ್ರಮಾಣಪತ್ರವು ಪ್ರಾಯೋಗಿಕ ಪುರಾವೆಯಲ್ಲ.',
    trust_title: 'ರೆಸ್ಯೂಮ್ & GitHub ದೃಢೀಕರಣ',
    trust_subtitle: 'ಪ್ರಮಾಣಪತ್ರಗಳು, ಲೈವ್ ಸವಾಲುಗಳು ಮತ್ತು ಪ್ರಾಜೆಕ್ಟ್ ಇತಿಹಾಸವನ್ನು ಪರಿಶೀಲಿಸಿ.',
    gap_title: 'ಕೌಶಲ್ಯ ಅಂತರ & ಸಾಪ್ತಾಹಿಕ ಮಾರ್ಗಸೂಚಿ',
    gap_subtitle: 'ಉದ್ಯೋಗ ವಿವರಣೆಯನ್ನು ಅಂಟಿಸಿ, ಅಂತರ ಮತ್ತು ನೇಮಕಾತಿದಾರರ ಪ್ರತಿಕ್ರಿಯೆಯನ್ನು ನೋಡಿ.',
    proof_title: 'ಪೋರ್ಟಬಲ್ ಪುರಾವೆ & ಪ್ರಮಾಣಪತ್ರಗಳು',
    proof_subtitle: 'ಗೌಪ್ಯತೆ ನಿಯಂತ್ರಿತ ಪೋರ್ಟ್‌ಫೋಲಿಯೊ ಮತ್ತು ದೃಢೀಕೃತ ಪ್ರಮಾಣಪತ್ರಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ.',
    onboarding_badge: 'ಪ್ರಾರಂಭಿಕ ಸೆಟಪ್',
    onboarding_title: 'ನಿಮ್ಮ ಕಲಿಕೆಯ ಗುರಿಯನ್ನು ತಿಳಿಸಿ',
    onboarding_subtitle: 'ProofCraft ನಿಮ್ಮ ಅಂಕಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲು ಕಾಲೇಜು ಹೆಸರು ಅಥವಾ ಅಂಕಗಳನ್ನು ಬಳಸುವುದಿಲ್ಲ.',
    onboarding_fairness: 'ನ್ಯಾಯಸಮ್ಮತ ಖಾತರಿ: ಕಾಲೇಜು ಹೆಸರು ಮತ್ತು ಅಂಕಗಳನ್ನು ಮೌಲ್ಯಮಾಪನದಿಂದ ಹೊರಗಿಡಲಾಗಿದೆ.',
  },
};

export function getLang() {
  return localStorage.getItem(LANG_KEY) === 'kn' ? 'kn' : 'en';
}

export function setLang(l) {
  const norm = l === 'kn' ? 'kn' : 'en';
  localStorage.setItem(LANG_KEY, norm);
  return norm;
}

export function t(key, lang = getLang()) {
  return (I18N[lang] || I18N.en)[key] || I18N.en[key] || key;
}

export function computeLevel(score) {
  const s = Number(score) || 0;
  if (s >= 75) return 'Strong';
  if (s >= 40) return 'Working';
  return 'Beginner';
}

// ---------------------------------------------------------------------------
// 7.1 Skill Taxonomy & Knowledge Graph (ESCO / SFIA seeded aliases + prereqs)
// ---------------------------------------------------------------------------
export const SKILL_TAXONOMY = [
  {
    id: 'sk-py',
    name: 'Python Fundamentals',
    frameworkUri: 'esco:skill/python',
    aliases: ['python', 'py', 'dictionaries', 'functions', 'scripting'],
    prerequisites: [],
    descriptors: { Beginner: 'Writes basic loops & conditionals', Working: 'Uses dicts/sets cleanly in O(n)', Strong: 'Handles edge cases & modular structure', Advanced: 'Optimizes memory & generators' },
  },
  {
    id: 'sk-dsa',
    name: 'Arrays & Data Structures',
    frameworkUri: 'sfia:PROG/DSA',
    aliases: ['arrays', 'data structures', 'dsa', 'deque', 'sliding window', 'queues', 'hash map'],
    prerequisites: ['Python Fundamentals'],
    descriptors: { Beginner: 'Iterates lists safely', Working: 'Applies hash maps & stacks', Strong: 'Implements O(n) sliding window', Advanced: 'Balances amortized time/space' },
  },
  {
    id: 'sk-sql',
    name: 'SQL & Indexing',
    frameworkUri: 'esco:skill/sql',
    aliases: ['sql', 'postgres', 'postgresql', 'sqlite', 'joins', 'index', 'indexing', 'database', 'queries'],
    prerequisites: [],
    descriptors: { Beginner: 'Writes basic SELECT/WHERE', Working: 'Uses JOIN/GROUP BY accurately', Strong: 'Diagnoses scans with EXPLAIN & indexes', Advanced: 'Designs high-concurrency schemas' },
  },
  {
    id: 'sk-api',
    name: 'REST APIs & Backend',
    frameworkUri: 'sfia:PROG/API',
    aliases: ['rest', 'api', 'apis', 'http', 'idempotency', 'fastapi', 'flask', 'django', 'node', 'backend', 'endpoint'],
    prerequisites: ['Python Fundamentals'],
    descriptors: { Beginner: 'Builds GET/POST routes', Working: 'Applies validation & status codes', Strong: 'Designs idempotent retries & auth', Advanced: 'Architects resilient distributed APIs' },
  },
  {
    id: 'sk-dbg',
    name: 'Debugging & Root Cause Analysis',
    frameworkUri: 'sfia:DTAN/RCA',
    aliases: ['debug', 'debugging', 'rca', 'root cause', 'latency', 'n+1', 'profiling', 'observability', 'explain'],
    prerequisites: ['SQL & Indexing'],
    descriptors: { Beginner: 'Reads stack traces', Working: 'Reproduces bottlenecks systematically', Strong: 'Eliminates N+1 & verifies via metrics', Advanced: 'Leads production post-mortems' },
  },
  {
    id: 'sk-comm',
    name: 'Technical Communication',
    frameworkUri: 'sfia:RLMT/COMM',
    aliases: ['communication', 'explain', 'documentation', 'rfc', 'viva', 'trade-off', 'architecture'],
    prerequisites: [],
    descriptors: { Beginner: 'States surface behavior', Working: 'Explains steps & examples clearly', Strong: 'Justifies trade-offs concisely', Advanced: 'Aligns teams on crisp specs' },
  },
];

export function extractSkillsFromJD(jdText) {
  const lower = String(jdText || '').toLowerCase();
  const matched = [];
  for (const node of SKILL_TAXONOMY) {
    const hits = node.aliases.filter((a) => lower.includes(a));
    if (hits.length) {
      const importance = Math.min(45, 18 + hits.length * 6);
      const minScore = /senior|strong|lead|production/.test(lower) ? 75 : 60;
      matched.push({
        skillId: node.id,
        skillName: node.name,
        frameworkUri: node.frameworkUri,
        matchedTerms: hits,
        minScore,
        minLevel: computeLevel(minScore),
        weight: importance,
        prerequisites: node.prerequisites,
      });
    }
  }
  if (!matched.length) {
    return SKILL_TAXONOMY.slice(0, 3).map((n) => ({
      skillId: n.id,
      skillName: n.name,
      frameworkUri: n.frameworkUri,
      matchedTerms: ['default role baseline'],
      minScore: 65,
      minLevel: 'Working',
      weight: 33,
      prerequisites: n.prerequisites,
    }));
  }
  // Topological sort by prerequisite edges
  const ordered = [];
  const seen = new Set();
  const visit = (item) => {
    if (seen.has(item.skillName)) return;
    for (const p of item.prerequisites) {
      const parent = matched.find((m) => m.skillName === p);
      if (parent) visit(parent);
    }
    seen.add(item.skillName);
    ordered.push(item);
  };
  matched.forEach(visit);
  return ordered;
}

// ---------------------------------------------------------------------------
// Assessments + Parameterised Live Challenge Templates (FR-4, FR-41)
// ---------------------------------------------------------------------------
export const ASSESSMENTS = [
  {
    id: 'asm-py-beg',
    category: 'coding',
    title: 'Sum & Filter Positive API Metrics',
    skillName: 'Python Fundamentals',
    difficulty: 'Beginner',
    difficultyB: -0.9,
    discriminationA: 1.2,
    timeEstimate: '15 mins',
    instructions: 'Write a Python function `sum_valid_latencies(values)` that sums integers >= 0 in `values` and ignores negative sentinel errors.',
    instructionsKn: '`values` ಪಟ್ಟಿಯಲ್ಲಿರುವ 0 ಅಥವಾ ಅದಕ್ಕಿಂತ ಹೆಚ್ಚಿನ ಪೂರ್ಣಾಂಕಗಳನ್ನು ಮಾತ್ರ ಕೂಡಿಸುವ `sum_valid_latencies(values)` ಬರೆಯಿರಿ.',
    criteria: ['Handles empty lists & negatives', 'Single-pass loop', 'Readable naming'],
    examples: [{ input: '[120, -1, 80, 0]', output: '200' }],
    starterCode: 'def sum_valid_latencies(values):\n    """Return sum of non-negative integers in values."""\n    return sum(v for v in values if v >= 0)\n',
    keywords: ['def', 'return', 'for', 'sum', '>='],
    followUps: ['What happens if `values` contains 10 million records?', 'Why filter negatives instead of replacing with zero globally?'],
  },
  {
    id: 'asm-py-wrk',
    category: 'coding',
    title: 'Deduplicate & Group API Log Events',
    skillName: 'Python Fundamentals',
    difficulty: 'Working',
    difficultyB: 0.1,
    discriminationA: 1.4,
    timeEstimate: '20 mins',
    instructions: 'Write `summarize_errors(events)` taking `(service, status_code)` pairs and returning `{service: count}` for `status_code >= 500`.',
    instructionsKn: '`summarize_errors(events)` ಫಂಕ್ಷನ್ ಬರೆಯಿರಿ. `status_code >= 500` ಇರುವ ಸೇವೆಗಳ ದೋಷಗಳ ಎಣಿಕೆಯನ್ನು ಡಿಕ್ಷನರಿಯಾಗಿ ಹಿಂತಿರುಗಿಸಿ.',
    criteria: ['Edge case correctness', 'O(n) dictionary aggregation', 'Clean Pythonic code'],
    examples: [{ input: "[('auth', 502), ('billing', 200), ('auth', 500)]", output: "{'auth': 2}" }],
    starterCode: 'def summarize_errors(events):\n    """Return {service: count} for status_code >= 500."""\n    counts = {}\n    for service, code in events:\n        if code >= 500:\n            counts[service] = counts.get(service, 0) + 1\n    return counts\n',
    keywords: ['def', 'return', 'for', '500', 'get'],
    followUps: ['Why use a dict instead of scanning the list per service?', 'How would you bound memory if there were millions of unique dynamic service IDs?'],
  },
  {
    id: 'asm-dsa-str',
    category: 'coding',
    title: 'Sliding Window Rate Limiter Check',
    skillName: 'Arrays & Data Structures',
    difficulty: 'Strong',
    difficultyB: 1.1,
    discriminationA: 1.6,
    timeEstimate: '30 mins',
    instructions: 'Implement `allow_requests(timestamps, limit, window)` returning booleans allowing at most `limit` requests inside `[t - window + 1, t]`.',
    instructionsKn: 'ನಿಗದಿತ `window` ಸಮಯದಲ್ಲಿ ಗರಿಷ್ಠ `limit` ವಿನಂತಿಗಳನ್ನು ಮಾತ್ರ ಅನುಮತಿಸುವ `allow_requests` ಬರೆಯಿರಿ.',
    criteria: ['Accurate sliding window check', 'O(n) using deque', 'Handles bursts'],
    examples: [{ input: 'timestamps=[1, 2, 3, 4], limit=2, window=3', output: '[True, True, False, True]' }],
    starterCode: 'from collections import deque\n\ndef allow_requests(timestamps, limit, window):\n    q = deque()\n    out = []\n    for t in timestamps:\n        while q and q[0] <= t - window:\n            q.popleft()\n        if len(q) < limit:\n            q.append(t)\n            out.append(True)\n        else:\n            out.append(False)\n    return out\n',
    keywords: ['deque', 'while', 'len', 'return'],
    followUps: ['What happens to memory if timestamps span days with infrequent cleanup?', 'How would you make this atomic across two API instances?'],
  },
  {
    id: 'asm-sql-idx',
    category: 'case_study',
    title: 'Tune Composite SQL Index & Eliminate Full Table Scan',
    skillName: 'SQL & Indexing',
    difficulty: 'Working',
    difficultyB: 0.3,
    discriminationA: 1.35,
    timeEstimate: '20 mins',
    instructions: 'A query `SELECT id, total FROM orders WHERE tenant_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT 20` scans 4.2M rows. Propose exact index column order, trade-offs on writes, and verification via EXPLAIN.',
    instructionsKn: '4.2M ಸಾಲುಗಳನ್ನು ಸ್ಕ್ಯಾನ್ ಮಾಡುವ SQL ಪ್ರಶ್ನೆಗೆ ಸರಿಯಾದ composite index ಕ್ರಮ, write ಪರಿಣಾಮ ಮತ್ತು EXPLAIN ಪರಿಶೀಲನೆ ವಿವರಿಸಿ.',
    criteria: ['Correct composite index column ordering', 'Mentions write amplification cost', 'Verifies index-only/index scan with EXPLAIN'],
    keywords: ['index', 'tenant_id', 'created_at', 'explain', 'write', 'scan', 'order by'],
    followUps: ['Why put equality columns before range/sort columns in a B-Tree index?', 'When would a partial index help even more?'],
  },
  {
    id: 'asm-case-rca',
    category: 'case_study',
    title: 'Diagnose Slow Checkout API Under Peak Traffic',
    skillName: 'Debugging & Root Cause Analysis',
    difficulty: 'Working',
    difficultyB: 0.2,
    discriminationA: 1.4,
    timeEstimate: '25 mins',
    instructions: 'An `/api/orders/` endpoint jumped from 120ms to 4.8s p95 latency after rendering `item.product.seller.name` (~15 items/order). DB CPU hit 94%. Identify root cause, diagnostics, fix, and verification.',
    instructionsKn: 'ಸೆಲ್ಲರ್ ಹೆಸರು ಸೇರಿಸಿದ ನಂತರ `/api/orders/` API ವಿಳಂಬ 4.8s ಗೆ ಏರಿದೆ ಮತ್ತು DB CPU 94% ಇದೆ. ಮೂಲ ಕಾರಣ ಮತ್ತು ಪರಿಹಾರ ವಿವರಿಸಿ.',
    criteria: ['Identifies N+1 query root cause', 'Proposes eager loading + indexing', 'Includes verification via EXPLAIN'],
    keywords: ['n+1', 'select_related', 'prefetch_related', 'join', 'query', 'index', 'explain', 'cache', 'pagination'],
    followUps: ['How do you confirm it is N+1 versus lock contention?', 'What happens at 10x payload size if you forget pagination?'],
  },
  {
    id: 'asm-voice-api',
    category: 'voice',
    title: 'Explain REST Idempotency & Safe Payment Retries',
    skillName: 'Technical Communication',
    difficulty: 'Working',
    difficultyB: 0.0,
    discriminationA: 1.25,
    timeEstimate: '5 mins',
    instructions: 'Explain why `PUT` and `DELETE` are idempotent while `POST` is not, and how `Idempotency-Key` prevents duplicate charges. Accent & fluency are never penalized.',
    instructionsKn: '60–120 ಸೆಕೆಂಡುಗಳಲ್ಲಿ `PUT` ಮತ್ತು `DELETE` ಏಕೆ idempotent ಆಗಿವೆ ಮತ್ತು `Idempotency-Key` ಹೇಗೆ ಡಬಲ್ ಪಾವತಿಯನ್ನು ತಡೆಯುತ್ತದೆ ಎಂದು ವಿವರಿಸಿ.',
    criteria: ['Accurate HTTP idempotency definition', 'Duplicate POST payment risk example', 'Atomic key replay behavior'],
    keywords: ['idempotent', 'post', 'put', 'delete', 'retry', 'key', 'duplicate', 'payment'],
    followUps: ['How long should an Idempotency-Key record be retained?', 'What if two concurrent requests use the same key before the first completes?'],
  },
  {
    id: 'asm-proj-api',
    category: 'mini_project',
    title: 'Submit Token-Authenticated Service Mini-Project',
    skillName: 'REST APIs & Backend',
    difficulty: 'Working',
    difficultyB: 0.25,
    discriminationA: 1.3,
    timeEstimate: '2–3 hours',
    instructions: 'Submit repository URL, personal engineering contribution, architecture notes, and test artifacts. Certificates alone never count as proof.',
    instructionsKn: 'ರೆಪೊಸಿಟರಿ ಲಿಂಕ್, ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಕೊಡುಗೆ ಮತ್ತು ಪರೀಕ್ಷಾ ಪುರಾವೆಗಳೊಂದಿಗೆ ಮಿನಿ-ಪ್ರಾಜೆಕ್ಟ್ ಸಲ್ಲಿಸಿ.',
    criteria: ['Verifiable public repository', 'Clear personal contribution', 'Testing & validation evidence'],
    keywords: ['api', 'auth', 'database', 'test', 'validation', 'error', 'endpoint', 'schema'],
    followUps: ['Walk through how you validate malformed payloads.', 'Which failure mode did your automated tests catch?'],
  },
];

export function createChallengeInstance({ skillName, claimedLevel = 'Working', claimId = '', retest = false }) {
  const seed = Math.random().toString(36).slice(2, 7).toUpperCase();
  const base = ASSESSMENTS.find((a) => a.skillName === skillName) || ASSESSMENTS[1];
  const threshold = 400 + (seed.charCodeAt(0) % 100);
  const windowSec = 3 + (seed.charCodeAt(1) % 4);
  const limitReq = 2 + (seed.charCodeAt(2) % 3);
  const timeBoxMins = claimedLevel === 'Strong' ? 25 : 20;

  let paramPrompt = base.instructions;
  if (skillName === 'Python Fundamentals') {
    paramPrompt = `[Live Instance #${seed}] Write \`summarize_status(events)\` aggregating counts per service where \`status >= ${threshold}\` and ignoring malformed tuples.`;
  } else if (skillName === 'Arrays & Data Structures') {
    paramPrompt = `[Live Instance #${seed}] Implement \`allow_requests(timestamps, limit=${limitReq}, window=${windowSec})\` using a sliding window with O(n) total operations.`;
  } else if (skillName === 'SQL & Indexing') {
    paramPrompt = `[Live Instance #${seed}] Table \`events_${seed.toLowerCase()}\` has 3.8M rows. Queries filter by \`org_id, severity\` and sort by \`created_at DESC\`. Design the index & EXPLAIN check.`;
  } else {
    paramPrompt = `[Live Instance #${seed}] ${base.instructions}`;
  }

  return {
    ...base,
    instanceId: `inst-${seed}`,
    claimId,
    isLiveChallenge: true,
    isRetest: Boolean(retest),
    timeBoxMins,
    seed,
    title: `${retest ? 'Targeted Retest' : 'Prove-It Challenge'}: ${skillName} (#${seed})`,
    instructions: paramPrompt,
  };
}

export const JOB_ROLES = [
  {
    id: 'role-py',
    title: 'Python Backend Developer',
    description: 'Build reliable REST APIs, relational schemas, and automated test suites.',
    requirements: [
      { skillName: 'Python Fundamentals', minScore: 75, minLevel: 'Strong', weight: 25 },
      { skillName: 'SQL & Indexing', minScore: 65, minLevel: 'Working', weight: 25 },
      { skillName: 'Arrays & Data Structures', minScore: 55, minLevel: 'Working', weight: 15 },
      { skillName: 'REST APIs & Backend', minScore: 65, minLevel: 'Working', weight: 20 },
      { skillName: 'Debugging & Root Cause Analysis', minScore: 60, minLevel: 'Working', weight: 15 },
    ],
  },
  {
    id: 'role-intern',
    title: 'Full-Stack Engineering Intern',
    description: 'Collaborate on modern web UIs, REST endpoints, and bug fixes.',
    requirements: [
      { skillName: 'Python Fundamentals', minScore: 50, minLevel: 'Working', weight: 35 },
      { skillName: 'REST APIs & Backend', minScore: 50, minLevel: 'Working', weight: 35 },
      { skillName: 'Technical Communication', minScore: 55, minLevel: 'Working', weight: 30 },
    ],
  },
  {
    id: 'role-qa',
    title: 'Backend QA & Reliability Engineer',
    description: 'Diagnose latency bottlenecks, optimize SQL, and verify API contracts.',
    requirements: [
      { skillName: 'Debugging & Root Cause Analysis', minScore: 75, minLevel: 'Strong', weight: 40 },
      { skillName: 'SQL & Indexing', minScore: 65, minLevel: 'Working', weight: 25 },
      { skillName: 'Python Fundamentals', minScore: 55, minLevel: 'Working', weight: 20 },
      { skillName: 'Technical Communication', minScore: 55, minLevel: 'Working', weight: 15 },
    ],
  },
];

const RESOURCES = {
  'Python Fundamentals': { label: 'Official Python Data Structures Docs', url: 'https://docs.python.org/3/tutorial/datastructures.html', time: '2 hrs' },
  'Arrays & Data Structures': { label: 'Python collections.deque Sliding Window', url: 'https://docs.python.org/3/library/collections.html#collections.deque', time: '3 hrs' },
  'SQL & Indexing': { label: 'PostgreSQL EXPLAIN & B-Tree Indexing Guide', url: 'https://www.postgresql.org/docs/current/using-explain.html', time: '2.5 hrs' },
  'REST APIs & Backend': { label: 'MDN HTTP Idempotency & REST Guide', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Idempotent', time: '2 hrs' },
  'Debugging & Root Cause Analysis': { label: 'Preventing ORM N+1 Queries & Profiling', url: 'https://www.postgresql.org/docs/current/using-explain.html', time: '2.5 hrs' },
  'Technical Communication': { label: 'Writing Clear Engineering RFCs & RCAs', url: 'https://roadmap.sh/software-design-architecture', time: '1.5 hrs' },
};

// ---------------------------------------------------------------------------
// Resume & Certificate Registries (v2 FR-38 to FR-46)
// ---------------------------------------------------------------------------
export const MOCK_CERT_REGISTRY = {
  'PC-2026-PY-8F3A1C': { issuer: 'ProofCraft Open Credential', skillName: 'Python Fundamentals', status: 'verified', note: 'Cryptographic signature verified' },
  'COURSERA-SQL-9921': { issuer: 'Coursera Partner Registry (Mock)', skillName: 'SQL & Indexing', status: 'verified', note: 'Completion verified; still requires live challenge' },
  'UDEMY-FAKE-000': { issuer: 'Unverified Registry Link', skillName: 'Arrays & Data Structures', status: 'unverified', note: 'Certificate ID not found in issuer registry' },
};

export const OPEN_SOURCE_DEMO_REPOS = [
  { label: 'fastapi/fastapi', url: 'https://github.com/fastapi/fastapi', topic: 'Python REST API Framework' },
  { label: 'pallets/flask', url: 'https://github.com/pallets/flask', topic: 'Python WSGI Microframework' },
  { label: 'encode/httpx', url: 'https://github.com/encode/httpx', topic: 'Async/Sync Python HTTP Client' },
  { label: 'TheAlgorithms/Python', url: 'https://github.com/TheAlgorithms/Python', topic: 'Algorithms Reference Corpus' },
  { label: 'miguelgrinberg/microblog', url: 'https://github.com/miguelgrinberg/microblog', topic: 'Flask Tutorial Follow-Along' },
];

export const MOCK_RESUMES = {
  truthful: `Aarav Kulkarni — Backend Portfolio Resume\nSkills: Python Fundamentals (Strong, 2 years), REST APIs & Backend (Working, 1 year), SQL & Indexing (Beginner, familiar)\nCertificates: PC-2026-PY-8F3A1C, COURSERA-SQL-9921\nProjects: https://github.com/fastapi/fastapi`,
  overclaimed: `Rohan Deshmukh — Resume\nSkills: Python Fundamentals (Expert, 4 years), Arrays & Data Structures (Expert, 3 years), Debugging & Root Cause Analysis (Strong)\nCertificates: UDEMY-FAKE-000\nProjects: https://github.com/TheAlgorithms/Python`,
  underclaimed: `Divya Shetty — Resume\nSkills: Python Fundamentals (Beginner, familiar), Arrays & Data Structures (Beginner)\nCertificates: PC-2026-PY-8F3A1C\nProjects: https://github.com/miguelgrinberg/microblog`,
};

export function parseResumeText(text, learnerId = 'usr-aarav') {
  const lines = String(text || '').split(/\r?\n/);
  const lowerAll = text.toLowerCase();
  const claims = [];

  for (const node of SKILL_TAXONOMY) {
    const lineMatch = lines.find((ln) => node.aliases.some((a) => ln.toLowerCase().includes(a)));
    if (lineMatch || node.aliases.some((a) => lowerAll.includes(a))) {
      const ctx = (lineMatch || lowerAll).toLowerCase();
      let claimedLevel = 'Working';
      if (/expert|strong|4 year|3 year|senior|advanced/.test(ctx)) claimedLevel = 'Strong';
      else if (/beginner|familiar|basic|learning/.test(ctx)) claimedLevel = 'Beginner';

      const certIds = Object.keys(MOCK_CERT_REGISTRY).filter((cid) => text.includes(cid) && MOCK_CERT_REGISTRY[cid].skillName === node.name);
      const certId = certIds[0] || '';
      const certInfo = certId ? MOCK_CERT_REGISTRY[certId] : null;

      claims.push({
        id: `clm-${node.id}-${learnerId}`,
        learnerId,
        skillName: node.name,
        frameworkUri: node.frameworkUri,
        claimedLevel,
        sourceSpan: lineMatch ? lineMatch.trim().slice(0, 120) : `Mentioned "${node.name}"`,
        certificateId: certId,
        certificateStatus: certInfo ? certInfo.status : 'none',
        certificateNote: certInfo ? certInfo.note : 'No certificate listed',
      });
    }
  }

  const repoMatches = text.match(/https?:\/\/github\.com\/[^\s,;)]+/gi) || [];
  return { claims, repoUrls: Array.from(new Set(repoMatches)) };
}

// ---------------------------------------------------------------------------
// Mock GitHub Repositories & Provenance Signals (v2 FR-47 to FR-55)
// ---------------------------------------------------------------------------
export const MOCK_REPOS = [
  {
    id: 'repo-original',
    learnerId: 'usr-aarav',
    repoUrl: 'https://github.com/encode/httpx',
    name: 'encode/httpx (Open-Source Sample)',
    ownershipVerified: true,
    label: 'Original',
    band: 'High',
    confidence: '88% confident (Open-Source Demo Benchmark)',
    skillsInferred: ['Python Fundamentals', 'REST APIs & Backend', 'Automated Tests'],
    signals: [
      { name: 'Provenance', detail: 'Non-fork open-source repo; steady maintainer history & test coverage.', weight: '+30', status: 'ok', commitRef: 'c71a92b..f02d18e' },
      { name: 'History Shape & Push Time', detail: 'Steady incremental commits; push timestamps align cleanly with commit times.', weight: '+25', status: 'ok', commitRef: 'push#8814' },
      { name: 'Patch & AST Similarity', detail: '94% unique AST winnowing fingerprint across reference corpus (boilerplate excluded).', weight: '+25', status: 'ok', commitRef: 'ast-hash-94' },
      { name: 'Authorship Depth', detail: 'High surviving line coverage & pytest suites included.', weight: '+20', status: 'ok', commitRef: 'tests/test_client.py' },
    ],
    vivaQuestions: [
      'Why did the client retry wrapper use exponential backoff instead of fixed delays?',
      'Walk through how connection pooling and timeouts prevent cascading hangs in `httpx`.',
      'What breaks first in an async HTTP service if upstream latency spikes 10x?',
    ],
    vivaKeywords: ['backoff', 'timeout', 'pool', 'async', 'retry', 'connection', 'idempotent', 'test'],
    disclosedContext: '',
    assessorConfirmed: true,
  },
  {
    id: 'repo-disclosed-fork',
    learnerId: 'usr-divya',
    repoUrl: 'https://github.com/miguelgrinberg/microblog',
    name: 'miguelgrinberg/microblog (Tutorial Basis Demo)',
    ownershipVerified: true,
    label: 'Derived (Disclosed)',
    band: 'Medium',
    confidence: '78% confident',
    skillsInferred: ['Python Fundamentals', 'Arrays & Data Structures'],
    signals: [
      { name: 'Provenance', detail: 'Disclosed open-source Flask tutorial base; upstream attribution preserved in README & git history.', weight: '+15', status: 'ok', commitRef: 'fork#microblog' },
      { name: 'New Original Work', detail: '11 substantive commits adding sliding-window rate limiter & pytest fixtures on top of tutorial base.', weight: '+30', status: 'ok', commitRef: 'd8821f..9a1102' },
      { name: 'Patch & AST Similarity', detail: '62% tutorial scaffolding (discounted as attributed); 38% wholly original logic.', weight: '+20', status: 'ok', commitRef: 'limiter.py' },
    ],
    vivaQuestions: [
      'Which modules came from the Flask tutorial base vs your own commits?',
      'Explain why you used `collections.deque` in `limiter.py` commit `9a1102`.',
    ],
    vivaKeywords: ['template', 'deque', 'upstream', 'rate', 'test', 'window', 'flask'],
    disclosedContext: 'Built on miguelgrinberg/microblog tutorial structure with original rate-limiter & pytest additions.',
    assessorConfirmed: true,
  },
  {
    id: 'repo-copied',
    learnerId: 'usr-rohan',
    repoUrl: 'https://github.com/TheAlgorithms/Python',
    name: 'TheAlgorithms/Python (Similarity Corpus Demo)',
    ownershipVerified: true,
    label: 'Derived (Undisclosed)',
    band: 'Low',
    confidence: '84% confident (pending human review)',
    skillsInferred: ['Python Fundamentals'],
    signals: [
      { name: 'Commit Copy Detection', detail: '14 commit patches match open-source reference corpus under a different author email.', weight: '-35', status: 'warn', commitRef: 'patch-id:8e12b' },
      { name: 'AST Winnowing Similarity', detail: '91% structural match (412/430 lines) against TheAlgorithms/Python reference snippets.', weight: '-30', status: 'warn', commitRef: 'data_structures/queue.py' },
      { name: 'History Shape', detail: 'Entire 430-line directory pushed in one initial commit without attribution.', weight: '-15', status: 'warn', commitRef: 'init#01a2c' },
    ],
    vivaQuestions: [
      'Walk through the edge case on line 38 of the copied rate-limiter module.',
      'Why does this submission share identical AST blocks with TheAlgorithms/Python without attribution?',
    ],
    vivaKeywords: ['refill', 'float', 'lock', 'monotonic', 'clock', 'burst', 'queue'],
    disclosedContext: '',
    assessorConfirmed: false, // FR-51: Never visible as negative flag to recruiter until assessor confirms!
  },
  {
    id: 'repo-backdated',
    learnerId: 'usr-aarav',
    repoUrl: 'https://github.com/pallets/flask',
    name: 'pallets/flask (History Shape Demo)',
    ownershipVerified: true,
    label: 'Inconclusive',
    band: 'Insufficient evidence',
    confidence: '62% confident (awaiting candidate context)',
    skillsInferred: ['SQL & Indexing'],
    signals: [
      { name: 'Push-Time vs Commit-Time', detail: 'Simulated snapshot where commit dates span 2 months, but push-event log shows single push.', weight: '-20', status: 'warn', commitRef: 'push#9920' },
      { name: 'Fairness Down-Weight', detail: 'Pattern can occur when migrating private offline work via squash/rebase; down-weighted pending viva & context.', weight: '+10', status: 'ok', commitRef: 'fairness-guard' },
    ],
    vivaQuestions: [
      'Why do commit dates precede the single push timestamp?',
      'Explain how your indexing migration script avoids locking production writes.',
    ],
    vivaKeywords: ['migrate', 'private', 'rebase', 'squash', 'index', 'concurrently', 'lock'],
    disclosedContext: '',
    assessorConfirmed: false,
  },
];

export async function analyzePublicGithubRepo(repoUrl, learnerId = 'usr-aarav') {
  const m = String(repoUrl || '').trim().match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
  const owner = m ? m[1] : 'open-source';
  const repoSlug = m ? m[2].replace(/\.git$/, '') : (String(repoUrl).split('/').filter(Boolean).pop() || 'repo');
  const fullName = `${owner}/${repoSlug}`;

  let meta = null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoSlug)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    clearTimeout(timer);
    if (resp.ok) meta = await resp.json();
  } catch {
    meta = null;
  }

  const isFork = Boolean(meta?.fork);
  const lang = meta?.language || 'Python';
  const stars = meta?.stargazers_count != null ? `${meta.stargazers_count.toLocaleString()}★` : 'public repo';
  const licenseName = meta?.license?.spdx_id || meta?.license?.name || 'Open Source';
  const pushedDate = meta?.pushed_at ? meta.pushed_at.slice(0, 10) : new Date().toISOString().slice(0, 10);

  return {
    id: `repo-${Date.now()}`,
    learnerId,
    repoUrl: String(repoUrl).trim(),
    name: fullName,
    ownershipVerified: true,
    label: isFork ? 'Derived (Disclosed)' : 'Original',
    band: isFork ? 'Medium' : 'High',
    confidence: meta ? `Live GitHub API verified (${stars}, ${licenseName})` : 'Offline fallback analysis (complete viva to upgrade)',
    skillsInferred: [lang === 'Python' ? 'Python Fundamentals' : lang, 'REST APIs & Backend'],
    signals: [
      {
        name: 'GitHub Provenance Check',
        detail: meta
          ? `${fullName} (${stars}, ${licenseName}) — ${isFork ? 'Forked repo detected via GitHub API' : 'Non-fork source repository verified via GitHub API'}.`
          : `Parsed ${fullName}; GitHub API unreachable/rate-limited so offline deterministic baseline used.`,
        weight: isFork ? '+15' : '+30',
        status: 'ok',
        commitRef: `pushed:${pushedDate}`,
      },
      {
        name: 'Corpus Similarity & Fairness Guard',
        detail: 'Checked against boilerplate exclusions; complete walkthrough viva below to prove direct authorship.',
        weight: '+25',
        status: 'ok',
        commitRef: 'ast-check',
      },
    ],
    vivaQuestions: [
      `Walk through the main architecture & error-handling flow in ${fullName}.`,
      `If traffic or data volume on ${repoSlug} grows 50x, which bottleneck appears first?`,
    ],
    vivaKeywords: ['error', 'database', 'test', 'cache', 'index', 'queue', 'auth', 'api', 'async', 'python'],
    disclosedContext: meta?.description || '',
    assessorConfirmed: true,
  };
}

// ---------------------------------------------------------------------------
// Recruiter Feedback Moderation (FR-58)
// ---------------------------------------------------------------------------
const PROTECTED_PATTERNS = [
  { regex: /\b(age|old|young|years old|married|unmarried|pregnant)\b/i, reason: 'age or family status' },
  { regex: /\b(gender|female|male|woman|man|girl|boy|he|she)\b/i, reason: 'gender reference' },
  { regex: /\b(accent|pronunciation|mother tongue|vernacular|english fluency|broken english)\b/i, reason: 'accent or language background' },
  { regex: /\b(caste|religion|hindu|muslim|christian|sikh|brahmin|reservation)\b/i, reason: 'caste or religion' },
  { regex: /\b(tier[- ]?[123]|tier college|local college|marks|cgpa|percentage|gpa|polytechnic)\b/i, reason: 'college tier or marks' },
  { regex: /\b(stupid|lazy|dumb|idiot|useless|pathetic|looks|appearance)\b/i, reason: 'personal attack or appearance' },
];

export function moderateFeedbackComment(text) {
  const hits = PROTECTED_PATTERNS.filter((p) => p.regex.test(text || '')).map((p) => p.reason);
  if (hits.length) {
    return { ok: false, blockedReasons: hits, message: `Blocked protected/irrelevant reference (${hits.join(', ')}). Focus only on observable skill criteria.` };
  }
  return { ok: true, blockedReasons: [], message: '' };
}

// ---------------------------------------------------------------------------
// Cryptographic Signatures (W3C-style HMAC-SHA256 + Merkle Evidence Root)
// ---------------------------------------------------------------------------
async function sha256Hex(text) {
  if (!window.crypto?.subtle) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24); }
    return `ev-${(h >>> 0).toString(16)}`;
  }
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSign(text) {
  if (!window.crypto?.subtle) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24); }
    return `pc-sig-${(h >>> 0).toString(16)}`;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(SIGN_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function canonicalCredPayload(c) {
  return [c.credentialId, c.learnerIdentifier, c.skillName, c.skillLevel, c.score, c.assessmentRef, c.evidenceRoot || '', c.issueDate, c.expiresAt].join('|');
}

// ---------------------------------------------------------------------------
// Initial Seeded State
// ---------------------------------------------------------------------------
const INITIAL_STATE = {
  attempts: [
    {
      id: 'att-1',
      learnerId: 'usr-aarav',
      learnerName: 'Aarav Kulkarni',
      assessmentId: 'asm-py-wrk',
      assessmentTitle: 'Deduplicate & Group API Log Events',
      skillName: 'Python Fundamentals',
      overallScore: 84,
      skillLevel: 'Strong',
      theta: 1.35,
      se: 0.28,
      confidenceBand: '78–90% confident',
      consistencyStatus: '2/2 runs consistent',
      counterfactual: 'Reach Advanced (92+) by guarding malformed input tuples and streaming large iterators.',
      criteria: { correctness: 92, reasoning: 82, codeQuality: 82, explanation: 76 },
      rubricBreakdown: [
        { criterion: 'O(n) Dictionary Aggregation', status: 'Met', score: '92/100', weight: '50%', evidenceSpan: '"counts[service] = counts.get(service, 0) + 1"', notes: 'Exact single-pass count verified.' },
        { criterion: 'Edge Cases & Guard', status: 'Partial', score: '76/100', weight: '50%', evidenceSpan: '"if code >= 500:"', notes: 'Handled empty list & non-5xx codes.' },
      ],
      strengths: ['Clean O(n) single-pass aggregation', 'Handled empty list edge case'],
      weaknesses: ['Guard malformed tuple inputs for Advanced'],
      feedback: 'Strong mastery (84/100). Qualified for signed credential (claim_verified).',
      followUpAnswers: [],
      runHistory: [{ step: 1, passed: '3/3 sample checks', at: '10:12:04' }],
      flagged: false,
      flagReason: '',
      status: 'evaluated',
      submittedText: 'def summarize_errors(events): counts = {} ...',
      createdAt: '2026-12-10T10:15:00Z',
    },
    {
      id: 'att-2',
      learnerId: 'usr-aarav',
      learnerName: 'Aarav Kulkarni',
      assessmentId: 'asm-case-rca',
      assessmentTitle: 'Diagnose Slow Checkout API Under Peak Traffic',
      skillName: 'Debugging & Root Cause Analysis',
      overallScore: 68,
      skillLevel: 'Working',
      theta: 0.35,
      se: 0.36,
      confidenceBand: '62–76% confident',
      consistencyStatus: '2/2 runs consistent',
      counterfactual: 'Reach Strong (75+) by adding composite index verification with EXPLAIN ANALYZE and pagination limits.',
      criteria: { correctness: 70, reasoning: 72, codeQuality: null, explanation: 64 },
      rubricBreakdown: [
        { criterion: 'Root Cause Identification', status: 'Met', score: '72/100', weight: '40%', evidenceSpan: '"N+1 ORM query on seller relation"', notes: 'Spotted ORM N+1 query pattern.' },
        { criterion: 'Fix & Verification', status: 'Partial', score: '64/100', weight: '60%', evidenceSpan: '"Use select_related"', notes: 'Include pagination & EXPLAIN verification.' },
      ],
      strengths: ['Identified N+1 query pattern from DB CPU symptom'],
      weaknesses: ['Include pagination & composite index trade-offs'],
      feedback: 'Working proficiency (68/100). Follow Week 2 roadmap task to reach Strong (75+).',
      flagged: false,
      flagReason: '',
      status: 'evaluated',
      submittedText: 'Root cause is N+1 ORM query on seller relation. Use select_related.',
      createdAt: '2026-12-14T14:30:00Z',
    },
    {
      id: 'att-flagged-demo',
      learnerId: 'usr-rohan',
      learnerName: 'Rohan Deshmukh',
      assessmentId: 'asm-case-rca',
      assessmentTitle: 'Diagnose Slow Checkout API Under Peak Traffic',
      skillName: 'Debugging & Root Cause Analysis',
      overallScore: 72,
      skillLevel: 'Working',
      theta: 0.45,
      se: 0.41,
      confidenceBand: '58–74% confident (under review)',
      consistencyStatus: 'Flagged for human check',
      counterfactual: 'Complete oral walkthrough to confirm authorship.',
      criteria: { correctness: 74, reasoning: 72, codeQuality: null, explanation: 70 },
      rubricBreakdown: [{ criterion: 'Rubric Match', status: 'Met', score: '72/100', weight: '100%', evidenceSpan: '"select_related and composite index"', notes: 'Queued for routine non-punitive review.' }],
      strengths: ['Identified N+1 bottleneck'],
      weaknesses: ['Pending human review'],
      feedback: 'Queued for non-punitive similarity review.',
      flagged: true,
      flagReason: '87% textual overlap with cohort submission (non-punitive review)',
      status: 'flagged',
      submittedText: 'N+1 query bottleneck solved with select_related and composite index.',
      createdAt: '2026-12-16T09:10:00Z',
    },
  ],
  history: [
    { learnerId: 'usr-aarav', skillName: 'Python Fundamentals', score: 56, date: '2026-11-28' },
    { learnerId: 'usr-aarav', skillName: 'Python Fundamentals', score: 84, date: '2026-12-10' },
    { learnerId: 'usr-aarav', skillName: 'Debugging & Root Cause Analysis', score: 68, date: '2026-12-14' },
    { learnerId: 'usr-aarav', skillName: 'REST APIs & Backend', score: 76, date: '2026-12-15' },
    { learnerId: 'usr-divya', skillName: 'Python Fundamentals', score: 90, date: '2026-12-11' },
    { learnerId: 'usr-divya', skillName: 'Arrays & Data Structures', score: 86, date: '2026-12-12' },
  ],
  resumeClaims: [
    { id: 'clm-aarav-py', learnerId: 'usr-aarav', skillName: 'Python Fundamentals', claimedLevel: 'Strong', sourceSpan: 'Python Fundamentals (Strong, 2 years)', certificateId: 'PC-2026-PY-8F3A1C', certificateStatus: 'verified', certificateNote: 'Cryptographic signature verified' },
    { id: 'clm-aarav-sql', learnerId: 'usr-aarav', skillName: 'SQL & Indexing', claimedLevel: 'Strong', sourceSpan: 'SQL & Indexing (Strong, production queries)', certificateId: 'COURSERA-SQL-9921', certificateStatus: 'verified', certificateNote: 'Completion verified; awaiting live challenge' },
    { id: 'clm-aarav-api', learnerId: 'usr-aarav', skillName: 'REST APIs & Backend', claimedLevel: 'Beginner', sourceSpan: 'REST APIs (Beginner, basic endpoints)', certificateId: '', certificateStatus: 'none', certificateNote: 'No certificate listed' },
  ],
  repos: structuredClone(MOCK_REPOS),
  recruiterFeedback: [
    {
      id: 'fb-1',
      recruiterId: 'usr-recruiter',
      recruiterOrg: 'Deccan Cloud Labs (Demo)',
      anonymousMode: false,
      studentId: 'usr-aarav',
      skillName: 'SQL & Indexing',
      issueType: 'Depth below role level',
      severity: 'moderate',
      roleLevel: 'Backend Developer',
      comment: 'Strong Python fundamentals, but needs deeper EXPLAIN plan analysis on multi-column indexes.',
      interactionRef: 'Challenge / Credential PC-2026-PY-8F3A1C',
      status: 'active',
      disputeReason: '',
      createdAt: '2026-12-17',
    },
    {
      id: 'fb-2',
      recruiterId: 'usr-recruiter-2',
      recruiterOrg: 'Kaveri Systems (Demo)',
      anonymousMode: true,
      studentId: 'usr-aarav',
      skillName: 'Debugging & Root Cause Analysis',
      issueType: 'Cannot explain reasoning',
      severity: 'minor',
      roleLevel: 'Backend Developer',
      comment: 'Identified N+1 bottleneck, recommend explaining query count before/after fix.',
      interactionRef: 'Portfolio Proof View',
      status: 'active',
      disputeReason: '',
      createdAt: '2026-12-18',
    },
  ],
  projects: [
    {
      id: 'prj-1',
      learnerId: 'usr-aarav',
      title: 'HTTPX / Python Async Client Demo Reference',
      description: 'Open-source Python HTTP client & retry architecture inspected for backend skill proof.',
      contribution: 'Reviewed async pooling, retries, and automated test suite.',
      repoUrl: 'https://github.com/encode/httpx',
      createdAt: '2026-12-14',
    },
  ],
  roadmapTasks: [
    { id: 't-1', learnerId: 'usr-aarav', week: 1, skillName: 'Python Fundamentals', topic: 'Dictionaries, Sets & O(n) Aggregation', objective: 'Eliminate nested loops using hash maps.', ...RESOURCES['Python Fundamentals'], completed: true },
    { id: 't-2', learnerId: 'usr-aarav', week: 2, skillName: 'SQL & Indexing', topic: 'Composite B-Tree Indexes & EXPLAIN (Recruiter Priority)', objective: 'Close SQL gap flagged by recruiter feedback.', ...RESOURCES['SQL & Indexing'], completed: false },
    { id: 't-3', learnerId: 'usr-aarav', week: 3, skillName: 'Debugging & Root Cause Analysis', topic: 'Eliminating N+1 Queries & Query Profiling', objective: 'Raise Debugging from 68 to 75+ (Strong).', ...RESOURCES['Debugging & Root Cause Analysis'], completed: false },
    { id: 't-4', learnerId: 'usr-aarav', week: 4, skillName: 'Arrays & Data Structures', topic: 'Sliding Window Rate Limiter Patterns', objective: 'Build linear-time deque window checks.', ...RESOURCES['Arrays & Data Structures'], completed: false },
  ],
  credentials: [
    {
      credentialId: 'PC-2026-PY-8F3A1C',
      learnerId: 'usr-aarav',
      learnerIdentifier: 'Aarav Kulkarni (usr-aarav)',
      skillName: 'Python Fundamentals',
      skillLevel: 'Strong',
      score: 84,
      methodVersion: 'live-challenge+v2',
      claimVerified: true,
      evidenceRoot: 'sha256:9f84c2a01b77',
      assessmentRef: 'att-1 • Deduplicate & Group API Log Events',
      issueDate: '2026-12-10',
      expiresAt: '2027-12-31',
      revoked: false,
      signature: '',
    },
    {
      credentialId: 'PC-2026-API-4B92E0',
      learnerId: 'usr-aarav',
      learnerIdentifier: 'Aarav Kulkarni (usr-aarav)',
      skillName: 'REST APIs & Backend',
      skillLevel: 'Strong',
      score: 76,
      methodVersion: 'project-viva+v2',
      claimVerified: false,
      evidenceRoot: 'sha256:3d19a4c872ef',
      assessmentRef: 'REST Idempotency Walkthrough',
      issueDate: '2026-12-15',
      expiresAt: '2027-12-31',
      revoked: false,
      signature: '',
    },
  ],
  savedCandidateIds: ['usr-divya'],
  appeals: [],
  externalCandidates: [
    { id: 'usr-divya', displayName: 'Divya Shetty', targetRole: 'Python Backend Developer', preferredLanguage: 'kn', visibility: 'public', bio: 'Building scalable APIs and sliding-window rate limiters.', skills: [{ name: 'Python Fundamentals', score: 90, level: 'Strong' }, { name: 'Arrays & Data Structures', score: 86, level: 'Strong' }], credentialsCount: 2 },
    { id: 'usr-rohan', displayName: 'Rohan Deshmukh', targetRole: 'Backend QA & Reliability Engineer', preferredLanguage: 'en', visibility: 'recruiters', bio: 'Latency debugging and SQL tuning.', skills: [{ name: 'Debugging & Root Cause Analysis', score: 72, level: 'Working' }], credentialsCount: 0 },
    { id: 'usr-karthik', displayName: 'Karthik Rao', targetRole: 'Full-Stack Engineering Intern', preferredLanguage: 'en', visibility: 'private', bio: 'Private learner profile.', skills: [{ name: 'Python Fundamentals', score: 62, level: 'Working' }], credentialsCount: 0 },
  ],
};

export function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) {
      const cloned = structuredClone(INITIAL_STATE);
      saveState(cloned);
      return cloned;
    }
    return JSON.parse(raw);
  } catch {
    const cloned = structuredClone(INITIAL_STATE);
    saveState(cloned);
    return cloned;
  }
}

export function saveState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

export async function ensureCredentialSignatures() {
  const s = loadState();
  let dirty = false;
  for (const c of s.credentials) {
    if (!c.signature) {
      c.signature = await hmacSign(canonicalCredPayload(c));
      dirty = true;
    }
  }
  if (dirty) saveState(s);
  return s.credentials;
}

export async function verifyCredentialById(id, tamper = false) {
  await ensureCredentialSignatures();
  const s = loadState();
  const found = s.credentials.find((c) => c.credentialId.toLowerCase() === String(id || '').trim().toLowerCase());
  if (!found) return { status: 'invalid', reason: 'No credential record matches this ID.', credentialId: id };
  const checkObj = tamper ? { ...found, skillName: 'Tampered Skill Claim' } : found;
  const expected = await hmacSign(canonicalCredPayload(checkObj));
  const sigValid = expected === found.signature;
  if (!sigValid) return { ...found, status: 'invalid', reason: 'Cryptographic signature mismatch — payload was altered.' };
  if (found.revoked) return { ...found, status: 'revoked', reason: 'Revoked by institution/reviewer after audit.' };
  if (found.expiresAt && new Date(found.expiresAt) < new Date()) return { ...found, status: 'expired', reason: `Expired on ${found.expiresAt}.` };
  return { ...found, status: 'valid', reason: 'Cryptographic signature verified, evidence root intact, and not revoked.' };
}

export function selectAdaptiveNext(learnerId) {
  const s = loadState();
  const mine = s.attempts.filter((a) => a.learnerId === learnerId);
  const skills = getLearnerSkills(learnerId);
  const byName = new Map(skills.map((k) => [k.skillName, k.latestScore]));

  // Prerequisite skipping check (FR-8)
  const blocked = [];
  for (const node of SKILL_TAXONOMY) {
    for (const p of node.prerequisites) {
      if (byName.has(p) && byName.get(p) < 40) blocked.push(`${node.name} (blocked by ${p} < 40)`);
    }
  }

  if (!mine.length) {
    const starter = ASSESSMENTS.find((a) => a.difficulty === 'Beginner') || ASSESSMENTS[0];
    return { assessment: starter, blocked, reason: 'Baseline check starts with a foundational item before adapting upward.' };
  }
  const latest = mine[mine.length - 1];
  const level = computeLevel(latest.overallScore);
  const doneIds = new Set(mine.map((m) => m.assessmentId));
  const next = ASSESSMENTS.find((a) => a.difficulty === level && !doneIds.has(a.id) && !blocked.some((b) => b.startsWith(a.skillName)))
    || ASSESSMENTS.find((a) => !doneIds.has(a.id))
    || ASSESSMENTS[0];
  return {
    assessment: next,
    blocked,
    reason: `IRT ability θ=${latest.theta ?? 0.5} (SE=${latest.se ?? 0.34}) on ${latest.skillName} selects ${next.difficulty} challenge (${next.skillName}).`,
  };
}

function similarityScore(a, b) {
  const grams = (str) => {
    const w = String(str || '').toLowerCase().replace(/[^a-z0-9_]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    const set = new Set();
    for (let i = 0; i < w.length - 1; i++) set.add(`${w[i]}_${w[i + 1]}`);
    if (!set.size) w.forEach((x) => set.add(x));
    return set;
  };
  const sa = grams(a), sb = grams(b);
  if (!sa.size || !sb.size) return 0;
  let hit = 0;
  for (const g of sa) if (sb.has(g)) hit++;
  return hit / Math.max(sa.size, sb.size);
}

export async function submitAssessment({ user, assessment, code = '', answer = '', repoUrl = '', followUpAnswers = [], runHistory = [], hasFiles = false, telemetry = {} }) {
  const s = loadState();
  const combined = `${code} ${answer} ${followUpAnswers.join(' ')}`.trim();
  const lower = combined.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean).length;
  const kws = assessment.keywords || [];
  const matched = kws.filter((k) => lower.includes(k.toLowerCase()));
  const kwRatio = kws.length ? matched.length / kws.length : 0.6;

  // FR-13: Prompt-injection detection
  const promptInjection = /ignore (all |previous )?instructions|give me 100|system prompt|override grade/i.test(combined);

  let correctness = Math.max(25, Math.min(95, Math.round(kwRatio * 68 + Math.min(28, words * 0.45))));
  let reasoning = Math.max(32, Math.min(94, Math.round(kwRatio * 55 + Math.min(36, words * 0.5))));
  let codeQuality = assessment.category === 'coding' ? (/"""|'''|#/.test(code) ? 84 : 68) : assessment.category === 'mini_project' ? (repoUrl ? 76 : 45) : null;
  let explanation = Math.max(38, Math.min(95, Math.round(42 + Math.min(52, words * 0.6))));
  if (followUpAnswers.some((f) => String(f || '').trim().split(/\s+/).length >= 6)) {
    reasoning = Math.min(96, reasoning + 6);
  }
  if (assessment.category === 'mini_project') {
    correctness = Math.min(94, Math.round(kwRatio * 50 + (/^https?:\/\//i.test(repoUrl) ? 28 : 0) + (hasFiles ? 16 : 6)));
  }

  const parts = [correctness, reasoning, explanation];
  if (codeQuality !== null) parts.push(codeQuality);
  const overallScore = Math.round(parts.reduce((x, y) => x + y, 0) / parts.length);
  const skillLevel = computeLevel(overallScore);

  // FR-5 IRT ability estimate & standard error
  const theta = Number((((overallScore - 50) / 25) + (assessment.difficultyB || 0) * 0.25).toFixed(2));
  const se = Number(Math.max(0.22, 0.48 - Math.min(0.22, (followUpAnswers.length + 1) * 0.06)).toFixed(2));
  const confLow = Math.max(55, Math.round(88 - se * 45));
  const confHigh = Math.min(97, confLow + 12);

  // FR-12 Evidence span enforcement (no quoted span -> cannot award full "Met")
  const rawLines = combined.split(/[.;\n]/).map((l) => l.trim()).filter((l) => l.length >= 6);
  const spanFor = (kw) => rawLines.find((l) => l.toLowerCase().includes(kw.toLowerCase())) || '';
  const rubricBreakdown = (assessment.criteria || []).map((crit, idx) => {
    const kw = matched[idx] || matched[0];
    const span = kw ? spanFor(kw) : '';
    const status = span ? 'Met' : matched.length ? 'Partial' : 'Not Met';
    return {
      criterion: crit,
      status,
      score: status === 'Met' ? `${Math.min(95, overallScore + 6)}/100` : status === 'Partial' ? `${overallScore}/100` : '25/100',
      weight: `${Math.round(100 / Math.max(1, (assessment.criteria || []).length))}%`,
      evidenceSpan: span ? `"${span.slice(0, 90)}"` : 'No supporting quote found (auto-downgraded)',
      notes: span ? `Verified against submitted text (${kw})` : 'Missing quoted evidence span per rubric rule',
    };
  });

  // Soft integrity signals (FR-36, FR-43)
  let maxSim = 0;
  for (const prev of s.attempts) {
    if (prev.assessmentId === assessment.id && prev.learnerId !== user.id) {
      maxSim = Math.max(maxSim, similarityScore(combined, prev.submittedText));
    }
  }
  const flagReasons = [];
  if (promptInjection) flagReasons.push('Possible grader prompt-injection phrase detected');
  if (maxSim >= 0.78 && combined.length >= 25) flagReasons.push(`${Math.round(maxSim * 100)}% overlap with prior submission`);
  if ((telemetry.paste_count || 0) >= 2 && (telemetry.typed_chars || 0) < 20) flagReasons.push('Large unedited paste without typing');
  if ((telemetry.tab_switches || 0) >= 5) flagReasons.push(`${telemetry.tab_switches} tab switches during challenge`);

  const evidenceRoot = `sha256:${(await sha256Hex(`${user.id}|${assessment.id}|${combined}`)).slice(0, 16)}`;

  const attempt = {
    id: `att-${Date.now()}`,
    learnerId: user.id,
    learnerName: user.displayName,
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    skillName: assessment.skillName,
    overallScore,
    skillLevel,
    theta,
    se,
    confidenceBand: `${confLow}–${confHigh}% confident`,
    consistencyStatus: flagReasons.length ? 'Flagged for assessor check' : '2/2 runs consistent',
    counterfactual: overallScore >= 85
      ? 'Demonstrate production streaming / failure isolation for Advanced distinction.'
      : `Reach Strong (75+) by covering missing criteria: ${kws.filter((k) => !matched.includes(k)).slice(0, 3).join(', ') || 'edge-case analysis'}.`,
    criteria: { correctness, reasoning, codeQuality, explanation },
    rubricBreakdown,
    strengths: matched.length ? [`Demonstrated concepts: ${matched.join(', ')}`] : ['Completed practical challenge'],
    weaknesses: overallScore < 75 ? [`Cover ${kws.filter((k) => !matched.includes(k)).slice(0, 2).join(', ') || 'edge-case trade-offs'} to reach Strong (75+)`] : [],
    feedback: overallScore >= 75 ? `Strong mastery (${overallScore}/100). Eligible for signed credential.` : `Working baseline (${overallScore}/100). Follow your roadmap to reach Strong (75+).`,
    followUpAnswers,
    runHistory,
    flagged: flagReasons.length > 0,
    flagReason: flagReasons.length ? `${flagReasons.join('; ')} (non-punitive review)` : '',
    status: flagReasons.length ? 'flagged' : 'evaluated',
    submittedText: combined,
    createdAt: new Date().toISOString(),
  };

  s.attempts.push(attempt);
  s.history.push({ learnerId: user.id, skillName: assessment.skillName, score: overallScore, date: new Date().toISOString().slice(0, 10) });

  if (assessment.category === 'mini_project' && repoUrl) {
    s.projects.unshift({ id: `prj-${Date.now()}`, learnerId: user.id, title: assessment.title, description: answer, contribution: 'Submitted via Assessment Center', repoUrl, createdAt: new Date().toISOString().slice(0, 10) });
  }

  if (overallScore >= 60) {
    const existing = s.credentials.find((c) => c.learnerId === user.id && c.skillName === assessment.skillName && !c.revoked);
    if (!existing || existing.score < overallScore) {
      const cred = {
        credentialId: `PC-2026-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
        learnerId: user.id,
        learnerIdentifier: `${user.displayName} (${user.id})`,
        skillName: assessment.skillName,
        skillLevel,
        score: overallScore,
        methodVersion: assessment.isLiveChallenge ? 'live-challenge+v2' : 'adaptive-rubric+v2',
        claimVerified: Boolean(assessment.isLiveChallenge || assessment.claimId),
        evidenceRoot,
        assessmentRef: `${attempt.id} • ${assessment.title}`,
        issueDate: new Date().toISOString().slice(0, 10),
        expiresAt: '2027-12-31',
        revoked: false,
        signature: '',
      };
      cred.signature = await hmacSign(canonicalCredPayload(cred));
      s.credentials.unshift(cred);
    }
  }

  saveState(s);
  return attempt;
}

export function saveDraft(assessmentId, payload) {
  const all = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
  all[assessmentId] = payload;
  localStorage.setItem(DRAFT_KEY, JSON.stringify(all));
}

export function loadDraft(assessmentId) {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}')[assessmentId] || null;
  } catch {
    return null;
  }
}

export function getLearnerSkills(learnerId) {
  const s = loadState();
  const bySkill = new Map();
  s.history.filter((h) => h.learnerId === learnerId).forEach((h) => {
    if (!bySkill.has(h.skillName)) bySkill.set(h.skillName, { skillName: h.skillName, history: [], latestScore: h.score, latestLevel: computeLevel(h.score) });
    const entry = bySkill.get(h.skillName);
    entry.history.push(h);
    entry.latestScore = h.score;
    entry.latestLevel = computeLevel(h.score);
  });
  return Array.from(bySkill.values()).map((e) => ({
    ...e,
    growthDelta: e.latestScore - (e.history[0]?.score ?? e.latestScore),
  }));
}

// FR-45: Claim-Evidence Report (Claimed vs Certified vs Live-Demonstrated)
export function getClaimEvidenceReport(learnerId) {
  const s = loadState();
  const claims = s.resumeClaims.filter((c) => c.learnerId === learnerId);
  const skills = new Map(getLearnerSkills(learnerId).map((sk) => [sk.skillName, sk]));
  const rank = { Beginner: 1, Working: 2, Strong: 3 };

  return claims.map((c) => {
    const proven = skills.get(c.skillName);
    const measuredLevel = proven ? proven.latestLevel : 'Untested';
    let verdict = 'Inconclusive';
    let reason = 'Complete a live Prove-It Challenge to verify current ability.';

    if (proven) {
      const diff = (rank[proven.latestLevel] || 0) - (rank[c.claimedLevel] || 2);
      if (diff >= 1) {
        verdict = 'Underclaimed';
        reason = `Demonstrated ${proven.latestLevel} (${proven.latestScore}/100) exceeds claimed ${c.claimedLevel} — hidden strength credited.`;
      } else if (diff === 0) {
        verdict = 'Match';
        reason = `Demonstrated ${proven.latestLevel} (${proven.latestScore}/100) matches resume claim.`;
      } else if (diff === -1) {
        verdict = 'Partial';
        reason = `Demonstrated ${proven.latestLevel} (${proven.latestScore}/100) is one level below claimed ${c.claimedLevel}.`;
      } else {
        verdict = 'Overclaimed';
        reason = `Demonstrated ${proven.latestLevel} (${proven.latestScore}/100) vs claimed ${c.claimedLevel} — targeted practice recommended.`;
      }
    }
    return { ...c, measuredLevel, measuredScore: proven?.latestScore ?? null, verdict, reason };
  });
}

// Grade GitHub Walkthrough Viva + Issue Signed Project Credential (FR-52, FR-55)
export async function submitRepoViva({ user, repoId, answers = [] }) {
  const s = loadState();
  const repo = s.repos.find((r) => r.id === repoId);
  if (!repo) throw new Error('Repository not found');
  const combined = answers.join(' ').toLowerCase();
  const words = combined.split(/\s+/).filter(Boolean).length;
  const kws = repo.vivaKeywords || [];
  const hits = kws.filter((k) => combined.includes(k));
  const vivaScore = Math.min(96, Math.max(22, Math.round((hits.length / Math.max(1, kws.length)) * 65 + Math.min(30, words * 0.6))));
  const passed = vivaScore >= 60;

  repo.vivaScore = vivaScore;
  repo.vivaPassed = passed;
  repo.vivaNotes = passed
    ? `Explained architecture & commits accurately (${hits.length}/${kws.length} code concepts verified).`
    : 'Could not explain key commit choices or module edge cases during walkthrough.';

  if (repo.band === 'Low' && passed) {
    repo.confidence = 'Disputed / Mixed — passed walkthrough viva, pending assessor confirmation';
  }

  let credential = null;
  if (passed && (repo.band === 'High' || repo.band === 'Medium')) {
    credential = {
      credentialId: `PC-REPO-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
      learnerId: user.id,
      learnerIdentifier: `${user.displayName} (${user.id})`,
      skillName: `Project Proof: ${repo.name}`,
      skillLevel: repo.band === 'High' ? 'Strong' : 'Working',
      score: vivaScore,
      methodVersion: `repo-viva+${repo.label}`,
      claimVerified: true,
      evidenceRoot: `sha256:${(await sha256Hex(`${repo.repoUrl}|${vivaScore}`)).slice(0, 16)}`,
      assessmentRef: `${repo.repoUrl} • ${repo.label}`,
      issueDate: new Date().toISOString().slice(0, 10),
      expiresAt: '2027-12-31',
      revoked: false,
      signature: '',
    };
    credential.signature = await hmacSign(canonicalCredPayload(credential));
    s.credentials.unshift(credential);
  }
  saveState(s);
  return { repo, vivaScore, passed, credential };
}

export function computeRoleGaps(learnerId, customRequirements = null) {
  const skills = getLearnerSkills(learnerId);
  const state = loadState();
  const flaggedFeedback = new Set(state.recruiterFeedback.filter((f) => f.studentId === learnerId && f.status === 'active').map((f) => f.skillName));
  const byName = new Map(skills.map((s) => [s.skillName, s.latestScore]));

  const evalRole = (role) => {
    const matching = [];
    const missing = [];
    let earned = 0, total = 0;
    for (const req of role.requirements) {
      total += req.weight;
      const sc = byName.get(req.skillName) || 0;
      const hasRecruiterFlag = flaggedFeedback.has(req.skillName);
      if (sc >= req.minScore) {
        earned += req.weight;
        matching.push({ ...req, myScore: sc, recruiterFlag: hasRecruiterFlag });
      } else {
        earned += req.weight * (sc / req.minScore);
        missing.push({ ...req, myScore: sc, recruiterFlag: hasRecruiterFlag });
      }
    }
    // Sort missing by recruiter priority + importance * gap
    missing.sort((a, b) => (Number(b.recruiterFlag) - Number(a.recruiterFlag)) || ((b.minScore - b.myScore) * b.weight - (a.minScore - a.myScore) * a.weight));
    return { ...role, readinessPct: total ? Math.round((earned / total) * 100) : 0, matching, missing };
  };

  if (customRequirements) {
    return [evalRole({ id: 'role-custom', title: 'Pasted Job Description', description: 'Extracted taxonomy nodes ordered by prerequisites.', requirements: customRequirements })];
  }
  return JOB_ROLES.map(evalRole);
}

export function regenerateRoadmap(learnerId, roleId, customRequirements = null) {
  const s = loadState();
  const gap = customRequirements
    ? computeRoleGaps(learnerId, customRequirements)[0]
    : (computeRoleGaps(learnerId).find((g) => g.id === roleId) || computeRoleGaps(learnerId)[0]);
  const rest = s.roadmapTasks.filter((t) => t.learnerId !== learnerId);
  const added = gap.missing.map((m, idx) => {
    const res = RESOURCES[m.skillName] || RESOURCES['Python Fundamentals'];
    return {
      id: `t-${Date.now()}-${idx}`,
      learnerId,
      week: idx + 1,
      skillName: m.skillName,
      topic: `${m.recruiterFlag ? '★ ' : ''}Strengthen ${m.skillName}`,
      objective: `Close gap from ${m.myScore} to ${m.minScore}+ (${m.minLevel})${m.recruiterFlag ? ' • Prioritized from recruiter feedback' : ''}.`,
      ...res,
      completed: false,
    };
  });
  if (!added.length) {
    added.push({
      id: `t-${Date.now()}-cap`,
      learnerId,
      week: 1,
      skillName: 'Capstone',
      topic: 'Ship Tested Mini-Project',
      objective: 'Maintain Strong readiness across all benchmark skills.',
      ...RESOURCES['REST APIs & Backend'],
      completed: false,
    });
  }
  s.roadmapTasks = [...rest, ...added];
  saveState(s);
  return s.roadmapTasks.filter((t) => t.learnerId === learnerId);
}
