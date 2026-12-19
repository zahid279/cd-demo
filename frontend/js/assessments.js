/**
 * SkillProof AI — Skill Assessment Center & Adaptive Engine Logic
 * Handles Coding (CodeMirror + Demo Evaluator), Case Study, Voice (MediaRecorder + Web Speech API),
 * and Mini-Project submissions, plus transparent rubric scoring.
 */

import { ENDPOINTS } from './config.js';
import {
  apiRequest,
  computeDemoHmac,
  canonicalCredentialPayload,
  escapeHtml,
  getSkillLevel,
  levelBadgeClass,
  showToast,
} from './api.js';
import { getCurrentUser } from './auth.js';
import { applyTranslations, getPreferredLanguage } from './i18n.js';

let allAssessments = [];
let thresholds = null;
let activeAssessment = null;
let activeCategory = 'all';
let codeEditor = null;

// Voice state
let mediaRecorder = null;
let audioChunks = [];
let recordedBlob = null;
let speechRecognition = null;
let liveTranscript = '';

function selectAdaptiveRecommendation(assessments, attempts, th) {
  if (!assessments.length) return null;
  if (!attempts.length) {
    return {
      assessment: assessments.find((a) => a.difficulty === 'Beginner') || assessments[0],
      reason: 'Starting baseline: no prior attempts recorded yet.',
    };
  }
  const last = attempts[attempts.length - 1];
  const level = getSkillLevel(last.overall_score, th);
  let targetDiff = 'Working';
  if (level === 'Beginner') targetDiff = 'Beginner';
  else if (level === 'Strong') targetDiff = 'Strong';

  const completedIds = new Set(attempts.map((a) => a.assessment_id));
  const candidate =
    assessments.find((a) => a.difficulty === targetDiff && !completedIds.has(a.id)) ||
    assessments.find((a) => !completedIds.has(a.id)) ||
    assessments[0];

  return {
    assessment: candidate,
    reason: `Based on your recent ${last.skill_name} score (${last.overall_score}/100 — ${level}), the adaptive engine recommends a ${candidate.difficulty}-level challenge next. Speed alone is never used to score ability.`,
  };
}

function evaluatePythonDemo(code, assessment) {
  const clean = (code || '').trim();
  const hasDef = /def\s+[a-zA-Z_]\w*\s*\(/.test(clean);
  const hasReturn = /\breturn\b/.test(clean);
  const hasLoopOrComp = /\bfor\b|\bwhile\b|\[.*for.*\]|\{.*for.*\}/.test(clean);

  const results = (assessment.test_cases || []).map((tc, idx) => {
    // Transparent deterministic demo heuristic (never pretends to be real container execution)
    const passed = hasDef && hasReturn && (hasLoopOrComp || idx === 2);
    return {
      name: tc.name,
      passed,
      expected: tc.expected,
      actual: passed ? tc.expected : 'Demo Evaluator: Incomplete function logic or missing return/iteration',
      stderr: hasDef ? '' : 'Syntax/Structure check: Expected a Python function definition.',
    };
  });

  return {
    sandbox_mode: 'demo',
    notice: 'Demo Evaluator Active: Isolated Docker/nsjail execution service is offline, so deterministic structural checks are shown instead of claiming live sandbox execution.',
    results,
  };
}

function evaluateTextByRubric(textCombined, keywords = []) {
  const lower = textCombined.toLowerCase();
  const words = lower.split(/\s+/).filter(Boolean).length;
  const matched = keywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const kwRatio = keywords.length ? matched.length / keywords.length : 0.5;
  const depthScore = Math.min(40, Math.round((words / 85) * 40));
  const conceptScore = Math.round(kwRatio * 60);
  const total = Math.max(18, Math.min(95, depthScore + conceptScore));
  return { total, matched, words };
}

async function maybeIssueDemoCredential(state, attempt) {
  if (attempt.overall_score < 60) return;
  const existing = state.credentials.find(
    (c) => c.skill_name === attempt.skill_name && c.learner_id === attempt.learner_id && c.status === 'valid'
  );
  if (existing && attempt.skill_level !== 'Strong') return;

  const user = getCurrentUser();
  const cred = {
    id: `SP-2026-${attempt.skill_name.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')}-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
    learner_id: attempt.learner_id,
    learner_identifier: `${user?.display_name || user?.full_name || 'Learner'} (${attempt.learner_id})`,
    skill_name: attempt.skill_name,
    skill_level: attempt.skill_level,
    score: attempt.overall_score,
    assessment_reference: `${attempt.id} • ${attempt.assessment_title}`,
    issue_date: new Date().toISOString().slice(0, 10),
    expires_at: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    status: 'valid',
    algorithm: 'HMAC-SHA256 (Demo Signing Key)',
    signature: '',
  };
  cred.signature = await computeDemoHmac(canonicalCredentialPayload(cred));
  state.credentials.unshift(cred);
}

export async function initAssessmentCenter() {
  const user = getCurrentUser();
  const lang = user?.preferred_language || getPreferredLanguage();
  applyTranslations(document, lang);

  const data = await apiRequest(
    ENDPOINTS.assessments,
    { method: 'GET' },
    (state) => ({
      assessments: state.assessments,
      thresholds: state.thresholds,
      attempts: state.attempts,
    })
  );

  allAssessments = data.assessments || [];
  thresholds = data.thresholds;
  const adaptive = data.adaptive_recommendation || selectAdaptiveRecommendation(allAssessments, data.attempts || [], thresholds);

  renderAdaptiveBanner(adaptive);
  renderCatalog();
  bindCategoryTabs();

  const urlAssessmentId = new URLSearchParams(window.location.search).get('id');
  if (urlAssessmentId) {
    const found = allAssessments.find((a) => a.id === urlAssessmentId);
    if (found) openAssessmentWorkspace(found);
  }
}

function renderAdaptiveBanner(adaptive) {
  const box = document.getElementById('adaptive-banner');
  if (!box || !adaptive?.assessment) return;
  const a = adaptive.assessment;
  box.innerHTML = `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div class="space-y-1">
        <div class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <span class="w-2 h-2 rounded-full bg-indigo-600"></span>
          <span data-i18n="assess_adaptive_title">Adaptive Assessment Engine</span>
        </div>
        <h2 class="text-lg font-bold text-slate-900">Recommended Next: ${escapeHtml(a.title)}</h2>
        <p class="text-xs text-slate-600">${escapeHtml(adaptive.reason)}</p>
      </div>
      <button type="button" id="start-adaptive-btn" class="shrink-0 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">
        Start Recommended (${escapeHtml(a.difficulty)})
      </button>
    </div>
  `;
  document.getElementById('start-adaptive-btn')?.addEventListener('click', () => openAssessmentWorkspace(a));
}

function bindCategoryTabs() {
  document.querySelectorAll('[data-cat-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.getAttribute('data-cat-tab');
      document.querySelectorAll('[data-cat-tab]').forEach((b) => {
        const active = b.getAttribute('data-cat-tab') === activeCategory;
        b.className = `px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
          active
            ? 'bg-indigo-600 text-white border-indigo-600'
            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
        }`;
      });
      renderCatalog();
    });
  });
}

function categoryBadge(cat) {
  const map = {
    coding: { label: 'Coding Challenge', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    case_study: { label: 'Case Study', cls: 'bg-violet-50 text-violet-700 border-violet-200' },
    voice: { label: 'Voice Explanation', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    mini_project: { label: 'Mini Project', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  };
  return map[cat] || { label: cat, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function renderCatalog() {
  const grid = document.getElementById('assessment-grid');
  if (!grid) return;
  const lang = getCurrentUser()?.preferred_language || getPreferredLanguage();
  const filtered = activeCategory === 'all' ? allAssessments : allAssessments.filter((a) => a.category === activeCategory);

  grid.innerHTML = filtered
    .map((a) => {
      const cat = categoryBadge(a.category);
      const instr = lang === 'kn' && a.instructions_kn ? a.instructions_kn : a.instructions;
      return `
        <article class="sp-card sp-card-hover p-5 flex flex-col justify-between gap-4">
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${cat.cls}">${cat.label}</span>
              <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${levelBadgeClass(a.difficulty)}">${escapeHtml(a.difficulty)}</span>
            </div>
            <div>
              <h3 class="font-bold text-base text-slate-900">${escapeHtml(a.title)}</h3>
              <div class="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                <span>Skill: <strong class="text-slate-700">${escapeHtml(a.skill_name)}</strong></span>
                <span>Est: <strong class="text-slate-700">${escapeHtml(a.time_estimate)}</strong></span>
              </div>
            </div>
            <p class="text-xs text-slate-600 line-clamp-3">${escapeHtml(instr)}</p>
            <div class="pt-1">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Evaluation Criteria</div>
              <ul class="space-y-1 text-xs text-slate-600">
                ${(a.evaluation_criteria || []).map((c) => `<li>• ${escapeHtml(c)}</li>`).join('')}
              </ul>
            </div>
          </div>
          <button type="button" data-start-id="${escapeHtml(a.id)}" class="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 transition">
            Start Assessment →
          </button>
        </article>
      `;
    })
    .join('');

  grid.querySelectorAll('[data-start-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = allAssessments.find((a) => a.id === btn.getAttribute('data-start-id'));
      if (found) openAssessmentWorkspace(found);
    });
  });
}

function openAssessmentWorkspace(assessment) {
  activeAssessment = assessment;
  const ws = document.getElementById('assessment-workspace');
  const catalogSection = document.getElementById('catalog-section');
  catalogSection.classList.add('hidden');
  ws.classList.remove('hidden');

  const lang = getCurrentUser()?.preferred_language || getPreferredLanguage();
  const instr = lang === 'kn' && assessment.instructions_kn ? assessment.instructions_kn : assessment.instructions;
  const cat = categoryBadge(assessment.category);

  ws.innerHTML = `
    <div class="sp-card p-6 space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <button type="button" id="back-to-catalog" class="text-xs font-semibold text-indigo-600 hover:underline mb-1">← Back to Assessment Center</button>
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${cat.cls}">${cat.label}</span>
            <span class="px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${levelBadgeClass(assessment.difficulty)}">${escapeHtml(assessment.difficulty)}</span>
            <span class="text-xs text-slate-500">Skill: <strong>${escapeHtml(assessment.skill_name)}</strong> • Est: ${escapeHtml(assessment.time_estimate)}</span>
          </div>
          <h2 class="mt-2 text-xl font-extrabold text-slate-900">${escapeHtml(assessment.title)}</h2>
        </div>
      </div>

      <div class="grid lg:grid-cols-12 gap-6">
        <div class="lg:col-span-5 space-y-4">
          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="text-xs font-bold uppercase tracking-wider text-slate-600" data-i18n="assess_instructions">Instructions</div>
            <p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(instr)}</p>
          </div>
          ${
            assessment.examples?.length
              ? `<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div class="text-xs font-bold uppercase tracking-wider text-slate-600" data-i18n="assess_coding_examples">Input / Output Examples</div>
                  ${assessment.examples
                    .map(
                      (ex) => `<div class="text-xs font-mono bg-white p-2.5 rounded border border-slate-200">
                        <div><span class="text-slate-400">Input:</span> ${escapeHtml(ex.input)}</div>
                        <div><span class="text-slate-400">Output:</span> ${escapeHtml(ex.output)}</div>
                      </div>`
                    )
                    .join('')}
                </div>`
              : ''
          }
          ${
            assessment.constraints?.length
              ? `<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div class="text-xs font-bold uppercase tracking-wider text-slate-600" data-i18n="assess_coding_constraints">Constraints</div>
                  <ul class="text-xs text-slate-600 space-y-1">${assessment.constraints.map((c) => `<li>• ${escapeHtml(c)}</li>`).join('')}</ul>
                </div>`
              : ''
          }
          <div class="p-4 rounded-xl border border-slate-200 space-y-1.5">
            <div class="text-xs font-bold uppercase tracking-wider text-slate-600" data-i18n="assess_criteria">Evaluation Criteria</div>
            <ul class="text-xs text-slate-600 space-y-1">${(assessment.evaluation_criteria || []).map((c) => `<li>✓ ${escapeHtml(c)}</li>`).join('')}</ul>
          </div>
        </div>

        <div class="lg:col-span-7" id="workspace-interactive-pane"></div>
      </div>
    </div>
  `;

  document.getElementById('back-to-catalog')?.addEventListener('click', () => {
    ws.classList.add('hidden');
    catalogSection.classList.remove('hidden');
    codeEditor = null;
  });

  applyTranslations(ws, lang);

  if (assessment.category === 'coding') mountCodingPane(assessment);
  else if (assessment.category === 'case_study') mountCaseStudyPane(assessment);
  else if (assessment.category === 'voice') mountVoicePane(assessment);
  else if (assessment.category === 'mini_project') mountMiniProjectPane(assessment);
}

function mountCodingPane(assessment) {
  const pane = document.getElementById('workspace-interactive-pane');
  pane.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <label class="text-xs font-semibold text-slate-600" for="code-lang">Language:</label>
          <select id="code-lang" class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold">
            <option value="python" selected>Python 3 (Isolated Sandbox / Demo)</option>
          </select>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" id="run-code-btn" class="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-100">▶ Run Tests</button>
          <button type="button" id="submit-code-btn" class="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Submit Solution</button>
        </div>
      </div>

      <textarea id="code-editor-textarea">${escapeHtml(assessment.starter_code || '')}</textarea>

      <div id="code-test-results" class="hidden rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"></div>
    </div>
  `;

  const ta = document.getElementById('code-editor-textarea');
  if (window.CodeMirror) {
    codeEditor = window.CodeMirror.fromTextArea(ta, {
      mode: 'python',
      theme: 'dracula',
      lineNumbers: true,
      indentUnit: 4,
      tabSize: 4,
    });
  }

  const getCode = () => (codeEditor ? codeEditor.getValue() : ta.value);

  document.getElementById('run-code-btn').addEventListener('click', async () => {
    const code = getCode();
    const res = await apiRequest(
      ENDPOINTS.assessmentRun(assessment.id),
      { method: 'POST', body: { language: 'python', code } },
      () => evaluatePythonDemo(code, assessment)
    );
    const out = document.getElementById('code-test-results');
    out.classList.remove('hidden');
    out.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="text-xs font-bold text-slate-800">Test Case Results</div>
        <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-semibold">${
          res.sandbox_mode === 'isolated' ? 'Isolated Sandbox' : 'Demo Evaluator (No Live Sandbox)'
        }</span>
      </div>
      ${res.notice ? `<p class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">${escapeHtml(res.notice)}</p>` : ''}
      <div class="space-y-2">
        ${(res.results || [])
          .map(
            (r) => `<div class="p-2.5 rounded-lg bg-white border ${r.passed ? 'border-emerald-200' : 'border-rose-200'} text-xs">
              <div class="flex items-center justify-between font-semibold">
                <span>${escapeHtml(r.name)}</span>
                <span class="${r.passed ? 'text-emerald-600' : 'text-rose-600'}">${r.passed ? 'PASS' : 'FAIL'}</span>
              </div>
              <div class="text-slate-500 font-mono mt-1">Expected: ${escapeHtml(r.expected)} | Got: ${escapeHtml(r.actual)}</div>
            </div>`
          )
          .join('')}
      </div>
    `;
  });

  document.getElementById('submit-code-btn').addEventListener('click', async () => {
    const code = getCode();
    const res = await apiRequest(
      ENDPOINTS.assessmentSubmit(assessment.id),
      { method: 'POST', body: { category: 'coding', language: 'python', code } },
      async (state, persist) => {
        const evalRes = evaluatePythonDemo(code, assessment);
        const passed = evalRes.results.filter((r) => r.passed).length;
        const totalTests = evalRes.results.length || 1;
        const correctness = Math.round((passed / totalTests) * 100);
        const hasDoc = /"""|'''|#/.test(code) ? 80 : 62;
        const overall = Math.round(correctness * 0.6 + hasDoc * 0.4);
        const level = getSkillLevel(overall, state.thresholds);

        const attempt = {
          id: `att-${Date.now()}`,
          learner_id: getCurrentUser()?.id || 'usr-learner-01',
          assessment_id: assessment.id,
          assessment_title: assessment.title,
          category: 'coding',
          skill_name: assessment.skill_name,
          submitted_at: new Date().toISOString(),
          overall_score: overall,
          skill_level: level,
          evaluation_mode: 'rule_based_demo',
          verification_status: 'Demo Evaluator (Not Externally Executed)',
          criteria: {
            correctness,
            logical_reasoning: Math.min(95, correctness + 2),
            problem_solving: overall,
            code_quality: hasDoc,
            explanation_quality: null,
          },
          rubric_breakdown: [
            { criterion: 'Test Case Pass Rate (Demo Evaluator)', score: `${passed}/${totalTests}`, weight: '60%', notes: evalRes.notice },
            { criterion: 'Code Structure & Comments', score: `${hasDoc}/100`, weight: '40%', notes: 'Checked function definition, returns, and docstrings/comments.' },
          ],
          strengths: passed === totalTests ? ['Passed all demo test cases'] : ['Submitted structured Python function'],
          weaknesses: passed < totalTests ? ['Some test cases failed or logic incomplete'] : ['Run against live isolated backend sandbox once connected'],
          next_steps: ['Review detailed rubric breakdown', 'Proceed to next adaptive challenge or roadmap task'],
        };
        state.attempts.push(attempt);
        state.scoreHistory.push({ date: new Date().toISOString().slice(0, 10), skill: assessment.skill_name, score: overall });
        await maybeIssueDemoCredential(state, attempt);
        persist(state);
        return { attempt_id: attempt.id, result: attempt };
      }
    );
    showToast('Coding assessment evaluated!', 'success');
    window.location.href = `assessment-result.html?attempt=${encodeURIComponent(res.attempt_id)}`;
  });
}

function mountCaseStudyPane(assessment) {
  const pane = document.getElementById('workspace-interactive-pane');
  pane.innerHTML = `
    <form id="case-study-form" class="space-y-4">
      <p class="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg p-3" data-i18n="assess_case_prompt"></p>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">1. Problem Understanding & Root Cause</label>
        <textarea id="cs-root" rows="3" required placeholder="What is actually causing the bottleneck?" class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">2. Diagnostic Approach</label>
        <textarea id="cs-approach" rows="2" required placeholder="How would you confirm this root cause in production/staging?" class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">3. Proposed Solution & Architectural Justification</label>
        <textarea id="cs-solution" rows="3" required placeholder="Describe the concrete fix, trade-offs, and verification plan..." class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>
      <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700" data-i18n="assess_submit_btn">Submit for Evaluation</button>
    </form>
  `;

  document.getElementById('case-study-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      category: 'case_study',
      root_cause: document.getElementById('cs-root').value.trim(),
      approach: document.getElementById('cs-approach').value.trim(),
      solution: document.getElementById('cs-solution').value.trim(),
    };
    const res = await apiRequest(
      ENDPOINTS.assessmentSubmit(assessment.id),
      { method: 'POST', body: payload },
      async (state, persist) => {
        const combined = `${payload.root_cause} ${payload.approach} ${payload.solution}`;
        const evalOut = evaluateTextByRubric(combined, assessment.rubric_keywords || []);
        const level = getSkillLevel(evalOut.total, state.thresholds);
        const attempt = {
          id: `att-${Date.now()}`,
          learner_id: getCurrentUser()?.id || 'usr-learner-01',
          assessment_id: assessment.id,
          assessment_title: assessment.title,
          category: 'case_study',
          skill_name: assessment.skill_name,
          submitted_at: new Date().toISOString(),
          overall_score: evalOut.total,
          skill_level: level,
          evaluation_mode: 'rule_based_demo',
          verification_status: 'Rule-Based Rubric Demo (No LLM Key Required)',
          criteria: {
            correctness: evalOut.total,
            logical_reasoning: Math.min(96, evalOut.total + 4),
            problem_solving: evalOut.total,
            code_quality: null,
            explanation_quality: Math.max(25, evalOut.total - 3),
          },
          rubric_breakdown: [
            { criterion: 'Key Technical Concepts Covered', score: `${evalOut.matched.length}/${(assessment.rubric_keywords || []).length} concepts`, weight: '60%', notes: `Detected: ${evalOut.matched.join(', ') || 'none'}` },
            { criterion: 'Reasoning & Justification Depth', score: `${evalOut.words} words`, weight: '40%', notes: 'Evaluated structural clarity of root cause, approach, and trade-offs.' },
          ],
          strengths: evalOut.matched.length ? [`Identified key concepts: ${evalOut.matched.join(', ')}`] : ['Submitted structured engineering response'],
          weaknesses: evalOut.total < 75 ? ['Expand on query profiling, indexing, and measurable verification trade-offs'] : [],
          next_steps: ['Check SQL & Query Profiling tasks in your Learning Roadmap'],
        };
        state.attempts.push(attempt);
        state.scoreHistory.push({ date: new Date().toISOString().slice(0, 10), skill: assessment.skill_name, score: evalOut.total });
        await maybeIssueDemoCredential(state, attempt);
        persist(state);
        return { attempt_id: attempt.id, result: attempt };
      }
    );
    showToast('Case study evaluated!', 'success');
    window.location.href = `assessment-result.html?attempt=${encodeURIComponent(res.attempt_id)}`;
  });
}

function mountVoicePane(assessment) {
  const pane = document.getElementById('workspace-interactive-pane');
  const hasSpeechApi = !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  pane.innerHTML = `
    <div class="space-y-4">
      <p class="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3" data-i18n="assess_voice_prompt"></p>
      <div class="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <strong>Speech-to-Text Notice:</strong> ${
          hasSpeechApi
            ? 'Browser Web Speech API live preview is available here. If backend STT service is unconfigured, audio is stored and fallback transcript notes are used.'
            : 'Browser Web Speech API is unavailable here. Transcription requires a configured backend Speech-to-Text service; you can still record/preview audio and add optional transcript notes.'
        }
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <button type="button" id="voice-rec-btn" class="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700">● Start Recording</button>
        <button type="button" id="voice-stop-btn" disabled class="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-40">■ Stop</button>
        <span id="voice-status" class="text-xs font-medium text-slate-500">Idle</span>
      </div>

      <audio id="voice-preview" controls class="hidden w-full"></audio>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Transcription Preview / Fallback Notes</label>
        <textarea id="voice-transcript" rows="4" placeholder="Live speech transcription appears here when supported, or type a summary if STT is unconfigured..." class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>

      <button type="button" id="submit-voice-btn" class="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Submit Voice Assessment</button>
    </div>
  `;

  const recBtn = document.getElementById('voice-rec-btn');
  const stopBtn = document.getElementById('voice-stop-btn');
  const statusEl = document.getElementById('voice-status');
  const audioEl = document.getElementById('voice-preview');
  const transcriptEl = document.getElementById('voice-transcript');

  recBtn.addEventListener('click', async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunks = [];
      recordedBlob = null;
      liveTranscript = '';
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunks.push(e.data);
      };
      mediaRecorder.onstop = () => {
        recordedBlob = new Blob(audioChunks, { type: 'audio/webm' });
        audioEl.src = URL.createObjectURL(recordedBlob);
        audioEl.classList.remove('hidden');
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorder.start();

      if (hasSpeechApi) {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        speechRecognition = new SR();
        speechRecognition.continuous = true;
        speechRecognition.interimResults = true;
        speechRecognition.onresult = (event) => {
          let txt = '';
          for (let i = 0; i < event.results.length; i++) {
            txt += event.results[i][0].transcript + ' ';
          }
          liveTranscript = txt.trim();
          transcriptEl.value = liveTranscript;
        };
        speechRecognition.start();
      }

      recBtn.disabled = true;
      stopBtn.disabled = false;
      statusEl.textContent = 'Recording...';
    } catch {
      showToast('Microphone permission denied or unavailable. You can still test fallback notes.', 'warning');
    }
  });

  stopBtn.addEventListener('click', () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
    if (speechRecognition) {
      try { speechRecognition.stop(); } catch {}
    }
    recBtn.disabled = false;
    stopBtn.disabled = true;
    statusEl.textContent = 'Recording ready for preview';
  });

  document.getElementById('submit-voice-btn').addEventListener('click', async () => {
    const transcript = transcriptEl.value.trim();
    if (!recordedBlob && !transcript) {
      return showToast('Please record an audio explanation (or provide transcript notes if microphone/STT is unavailable).', 'warning');
    }
    const formData = new FormData();
    formData.append('category', 'voice');
    formData.append('transcript', transcript);
    if (recordedBlob) formData.append('audio', recordedBlob, 'explanation.webm');

    const res = await apiRequest(
      ENDPOINTS.assessmentSubmit(assessment.id),
      { method: 'POST', body: formData, isFormData: true },
      async (state, persist) => {
        const hasText = transcript.length > 0;
        const evalOut = hasText
          ? evaluateTextByRubric(transcript, assessment.rubric_keywords || [])
          : { total: 35, matched: [], words: 0 };
        const level = getSkillLevel(evalOut.total, state.thresholds);
        const attempt = {
          id: `att-${Date.now()}`,
          learner_id: getCurrentUser()?.id || 'usr-learner-01',
          assessment_id: assessment.id,
          assessment_title: assessment.title,
          category: 'voice',
          skill_name: assessment.skill_name,
          submitted_at: new Date().toISOString(),
          overall_score: evalOut.total,
          skill_level: level,
          evaluation_mode: 'rule_based_demo',
          verification_status: hasText ? 'Transcript Demo Evaluator' : 'Audio Captured — Needs Backend STT Service',
          criteria: {
            correctness: evalOut.total,
            logical_reasoning: evalOut.total,
            problem_solving: evalOut.total,
            code_quality: null,
            explanation_quality: evalOut.total,
          },
          rubric_breakdown: [
            { criterion: 'Spoken Concept Coverage', score: `${evalOut.matched.length}/${(assessment.rubric_keywords || []).length}`, weight: '60%', notes: hasText ? `Keywords: ${evalOut.matched.join(', ') || 'none'}` : 'External speech-to-text service required to transcribe audio.' },
            { criterion: 'Clarity & Structure', score: `${evalOut.words} words`, weight: '40%', notes: recordedBlob ? 'Audio blob captured successfully.' : 'Text fallback used.' },
          ],
          strengths: recordedBlob ? ['Audio explanation captured and previewed'] : ['Submitted structured explanation notes'],
          weaknesses: !hasText ? ['Configure backend Speech-to-Text service for full automated voice transcription'] : [],
          next_steps: ['Practice explaining HTTP idempotency keys with concrete examples'],
        };
        state.attempts.push(attempt);
        state.scoreHistory.push({ date: new Date().toISOString().slice(0, 10), skill: assessment.skill_name, score: evalOut.total });
        await maybeIssueDemoCredential(state, attempt);
        persist(state);
        return { attempt_id: attempt.id, result: attempt };
      }
    );
    showToast('Voice explanation submitted!', 'success');
    window.location.href = `assessment-result.html?attempt=${encodeURIComponent(res.attempt_id)}`;
  });
}

function mountMiniProjectPane(assessment) {
  const pane = document.getElementById('workspace-interactive-pane');
  pane.innerHTML = `
    <form id="project-form" class="space-y-4">
      <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" data-i18n="assess_project_prompt"></div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Project Title</label>
        <input id="prj-title" type="text" required placeholder="e.g., Rate-Limited Invoice API" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Project Description & Architecture</label>
        <textarea id="prj-desc" rows="3" required placeholder="Explain what the project solves, endpoints, and data model..." class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Your Personal Contribution</label>
        <textarea id="prj-contrib" rows="2" required placeholder="Specifically describe what you designed, coded, and tested..." class="w-full rounded-lg border border-slate-300 p-3 text-sm"></textarea>
      </div>
      <div class="grid sm:grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Repository URL</label>
          <input id="prj-repo" type="url" required placeholder="https://github.com/username/repo" class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Screenshots / Supporting Files</label>
          <input id="prj-files" type="file" multiple accept=".png,.jpg,.jpeg,.pdf,.txt,.md" class="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold" />
        </div>
      </div>
      <button type="submit" class="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700">Submit Project Evidence</button>
    </form>
  `;

  document.getElementById('project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('prj-title').value.trim();
    const desc = document.getElementById('prj-desc').value.trim();
    const contrib = document.getElementById('prj-contrib').value.trim();
    const repo = document.getElementById('prj-repo').value.trim();
    const files = Array.from(document.getElementById('prj-files').files || []);

    const fd = new FormData();
    fd.append('category', 'mini_project');
    fd.append('title', title);
    fd.append('description', desc);
    fd.append('contribution', contrib);
    fd.append('repo_url', repo);
    files.forEach((f) => fd.append('files', f));

    const res = await apiRequest(
      ENDPOINTS.assessmentSubmit(assessment.id),
      { method: 'POST', body: fd, isFormData: true },
      async (state, persist) => {
        const hasRepo = /^https?:\/\//i.test(repo);
        const hasFiles = files.length > 0;
        const textScore = evaluateTextByRubric(`${desc} ${contrib}`, ['api', 'test', 'auth', 'database', 'validation', 'error']).total;
        const overall = Math.min(92, Math.round(textScore * 0.65 + (hasRepo ? 20 : 0) + (hasFiles ? 15 : 5)));
        const level = getSkillLevel(overall, state.thresholds);

        state.projects.unshift({
          id: `prj-${Date.now()}`,
          title,
          description: desc,
          contribution: contrib,
          repo_url: repo,
          evidence_files: files.map((f) => f.name),
          submitted_at: new Date().toISOString().slice(0, 10),
        });

        const attempt = {
          id: `att-${Date.now()}`,
          learner_id: getCurrentUser()?.id || 'usr-learner-01',
          assessment_id: assessment.id,
          assessment_title: assessment.title,
          category: 'mini_project',
          skill_name: assessment.skill_name,
          submitted_at: new Date().toISOString(),
          overall_score: overall,
          skill_level: level,
          evaluation_mode: 'rule_based_demo',
          verification_status: 'Evidence Logged (Pending Independent Code Review)',
          criteria: {
            correctness: overall,
            logical_reasoning: overall,
            problem_solving: overall,
            code_quality: hasRepo ? 72 : 45,
            explanation_quality: textScore,
          },
          rubric_breakdown: [
            { criterion: 'Repository & Supporting Artifacts', score: hasRepo ? 'Repo Linked' : 'Missing', weight: '35%', notes: `Uploaded files: ${files.map((f) => f.name).join(', ') || 'None'}` },
            { criterion: 'Contribution & Architecture Clarity', score: `${textScore}/100`, weight: '65%', notes: 'Certificates alone are excluded; evaluated technical breakdown.' },
          ],
          strengths: ['Provided concrete repository URL and personal engineering contribution'],
          weaknesses: !hasFiles ? ['Attach screenshots or test output logs for stronger recruiter evidence'] : [],
          next_steps: ['Verify your portfolio visibility settings before sharing with recruiters'],
        };
        state.attempts.push(attempt);
        state.scoreHistory.push({ date: new Date().toISOString().slice(0, 10), skill: assessment.skill_name, score: overall });
        await maybeIssueDemoCredential(state, attempt);
        persist(state);
        return { attempt_id: attempt.id, result: attempt };
      }
    );
    showToast('Mini-project evidence submitted!', 'success');
    window.location.href = `assessment-result.html?attempt=${encodeURIComponent(res.attempt_id)}`;
  });
}
