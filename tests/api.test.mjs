import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { routeApi } from '../src/routes.mjs';
import { renderQrSvg } from '../public/js/qr.js';

let server;
let baseUrl;

test.before(async () => {
  server = http.createServer(async (req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1');
    await routeApi(req, res, u);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server?.close();
});

async function loginAs(email) {
  const jar = new Map();
  const grab = (res) => {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const [kv] = c.split(';');
      const idx = kv.indexOf('=');
      if (idx > 0) jar.set(kv.slice(0, idx).trim(), kv.slice(idx + 1).trim());
    }
  };
  const cookieHeader = () => Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');

  const cRes = await fetch(`${baseUrl}/api/auth/csrf`);
  grab(cRes);
  const { csrfToken } = await cRes.json();

  const lRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(), 'X-CSRFToken': csrfToken },
    body: JSON.stringify({ email, password: 'DemoPassword123!' }),
  });
  grab(lRes);
  assert.equal(lRes.status, 200);
  return { cookieHeader, csrfToken };
}

test('health, Ed25519 verification + tamper detection, and inline SVG QR', async () => {
  const h = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
  assert.equal(h.status, 'ok');

  const valid = await fetch(`${baseUrl}/api/verify/PC-2026-PY-8F3A1C`).then((r) => r.json());
  assert.equal(valid.status, 'valid');

  const tampered = await fetch(`${baseUrl}/api/verify/PC-2026-PY-8F3A1C?tamper=1`).then((r) => r.json());
  assert.equal(tampered.status, 'invalid');

  const svg = renderQrSvg('http://127.0.0.1:3000/verify.html?id=PC-2026-PY-8F3A1C', 82);
  assert.ok(svg.startsWith('<svg') && svg.includes('<rect'));
});

test('learner dashboard, python runner, unified gap+roadmap, and anti-cheat similarity flag', async () => {
  const s = await loginAs('aarav@proofcraft.demo');
  const dash = await fetch(`${baseUrl}/api/learner/dashboard`, { headers: { Cookie: s.cookieHeader() } });
  assert.equal(dash.status, 200);

  const gapRm = await fetch(`${baseUrl}/api/learner/roadmap`, { headers: { Cookie: s.cookieHeader() } }).then((r) => r.json());
  assert.ok(Array.isArray(gapRm.demonstrated_skills) && Array.isArray(gapRm.job_gaps));

  const code = 'def summarize_errors(events):\n    c = {}\n    for svc, st in events:\n        if st >= 500:\n            c[svc] = c.get(svc, 0) + 1\n    return c\n';
  const run = await fetch(`${baseUrl}/api/assessments/2/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: s.cookieHeader(), 'X-CSRFToken': s.csrfToken },
    body: JSON.stringify({ code }),
  }).then((r) => r.json());
  assert.equal(run.passed_cases, 2);

  // Trigger non-punitive paste telemetry review flag
  const sub = await fetch(`${baseUrl}/api/assessments/2/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: s.cookieHeader(), 'X-CSRFToken': s.csrfToken },
    body: JSON.stringify({ code, answer: 'O(n) dictionary count', telemetry: { paste_count: 3, typed_chars: 0, tab_switches: 1 } }),
  }).then((r) => r.json());
  const att = await fetch(`${baseUrl}/api/attempts/${sub.attempt_id}`, { headers: { Cookie: s.cookieHeader() } }).then((r) => r.json());
  assert.equal(att.flagged, true);
});

test('recruiter blind review, growth history, privacy 403, and moderation queue', async () => {
  const s = await loginAs('recruiter1@proofcraft.demo');
  const blind = await fetch(`${baseUrl}/api/recruiter/candidates?blind=1`, { headers: { Cookie: s.cookieHeader() } }).then((r) => r.json());
  assert.ok(blind.candidates.length >= 2);
  assert.ok(blind.candidates.every((c) => c.display_name.startsWith('Candidate #') && Array.isArray(c.growth_history)));

  const priv = await fetch(`${baseUrl}/api/portfolios/4`, { headers: { Cookie: s.cookieHeader() } });
  assert.equal(priv.status, 403);

  const q = await fetch(`${baseUrl}/api/review/queue`, { headers: { Cookie: s.cookieHeader() } }).then((r) => r.json());
  assert.ok(q.flagged.length >= 1);
  const rev = await fetch(`${baseUrl}/api/review/flagged/${q.flagged[0].id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: s.cookieHeader(), 'X-CSRFToken': s.csrfToken },
    body: JSON.stringify({ decision: 'approve' }),
  });
  assert.equal(rev.status, 200);
});
