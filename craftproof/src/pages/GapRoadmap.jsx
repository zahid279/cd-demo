import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser } from '../services/authService';
import {
  computeRoleGaps,
  extractSkillsFromJD,
  getLearnerSkills,
  JOB_ROLES,
  loadState,
  regenerateRoadmap,
  saveState,
  t,
} from '../services/craftService';

const SAMPLE_JD = 'Looking for a Backend Developer skilled in Python, REST APIs with idempotency keys, SQL indexing & EXPLAIN optimization, arrays/queues, and debugging production N+1 latency bottlenecks.';

export default function GapRoadmap({ lang, onLangChange }) {
  const user = getStoredUser() || { id: 'usr-aarav', targetRoleId: 'role-py', selfDeclaredSkills: [] };
  const navigate = useNavigate();
  const [roleId, setRoleId] = useState(user.targetRoleId || 'role-py');
  const [jdText, setJdText] = useState('');
  const [customReqs, setCustomReqs] = useState(null);
  const [disputeTarget, setDisputeTarget] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [, setTick] = useState(0);

  const state = loadState();
  const skills = getLearnerSkills(user.id);
  const gaps = computeRoleGaps(user.id, customReqs);
  const selectedGap = customReqs ? gaps[0] : (gaps.find((g) => g.id === roleId) || gaps[0]);
  const tasks = state.roadmapTasks.filter((tk) => tk.learnerId === user.id);
  const doneCount = tasks.filter((tk) => tk.completed).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  const feedbackList = state.recruiterFeedback.filter((f) => f.studentId === user.id && f.status !== 'dismissed');
  const skillCounts = feedbackList.reduce((acc, f) => {
    acc[f.skillName] = (acc[f.skillName] || 0) + 1;
    return acc;
  }, {});

  const handleExtractJD = () => {
    const reqs = extractSkillsFromJD(jdText || SAMPLE_JD);
    setCustomReqs(reqs);
    regenerateRoadmap(user.id, 'role-custom', reqs);
    setTick((x) => x + 1);
  };

  const toggleTask = (tid) => {
    const next = loadState();
    next.roadmapTasks = next.roadmapTasks.map((tk) => (tk.id === tid ? { ...tk, completed: !tk.completed } : tk));
    saveState(next);
    setTick((x) => x + 1);
  };

  const handleRegen = () => {
    setCustomReqs(null);
    regenerateRoadmap(user.id, roleId, null);
    setTick((x) => x + 1);
  };

  const submitDispute = (e) => {
    e.preventDefault();
    const next = loadState();
    next.recruiterFeedback = next.recruiterFeedback.map((f) => (f.id === disputeTarget ? { ...f, status: 'disputed', disputeReason } : f));
    saveState(next);
    setDisputeTarget('');
    setDisputeReason('');
    setTick((x) => x + 1);
  };

  return (
    <Layout title="Gap & Roadmap" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="between">
          <div>
            <h1>{t('gap_title', lang)}</h1>
            <p className="sm muted" style={{ marginTop: 4 }}>{t('gap_subtitle', lang)}</p>
          </div>
          <div className="row">
            <select style={{ width: 'auto' }} value={roleId} onChange={(e) => { setRoleId(e.target.value); setCustomReqs(null); }}>
              {JOB_ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRegen}>Generate Roadmap</button>
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="between">
            <h3>Paste Any Job Description (Taxonomy & Prerequisite Extraction)</h3>
            <button type="button" className="btn btn-sm" onClick={() => setJdText(SAMPLE_JD)}>Fill Sample JD</button>
          </div>
          <div className="row">
            <input className="input" style={{ flex: 1 }} value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="Paste role requirements (e.g. Python, SQL indexing, REST APIs, debugging)..." />
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExtractJD}>Extract & Map Gaps</button>
          </div>
          {customReqs && (
            <div className="row xs">
              <span className="muted">Prerequisite order:</span>
              {customReqs.map((r) => <span key={r.skillId} className="pill pill-working">{r.skillName} ({r.frameworkUri})</span>)}
            </div>
          )}
        </div>

        <div className="grid-2">
          <div className="card stack" style={{ gap: 10 }}>
            <div className="between"><h3>Demonstrated Skills (Assessed)</h3><span className="pill pill-strong">Verified</span></div>
            {skills.map((s) => (
              <div key={s.skillName} style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 10 }}>
                <div className="between sm"><strong>{s.skillName}</strong><span className={`pill pill-${s.latestLevel.toLowerCase()}`}>{s.latestScore}/100 ({s.latestLevel})</span></div>
                <div className="progress-track" style={{ margin: '6px 0' }}><div className="progress-fill" style={{ width: `${s.latestScore}%` }} /></div>
                <div className="xs muted">Growth: {s.growthDelta >= 0 ? '+' : ''}{s.growthDelta} pts</div>
              </div>
            ))}
          </div>

          <div className="card stack" style={{ gap: 10 }}>
            <div className="between"><h3>Self-Declared vs Role Benchmark</h3><span className="pill">Unverified Claims</span></div>
            <div className="row">{(user.selfDeclaredSkills || []).map((sk) => <span key={sk} className="pill">{sk}</span>)}</div>
            {selectedGap && (
              <div className="stack" style={{ gap: 6, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <div className="between"><strong className="sm">{selectedGap.title}</strong><strong style={{ color: 'var(--primary)' }}>{selectedGap.readinessPct}% Ready</strong></div>
                <div className="xs"><strong>Matching:</strong> {selectedGap.matching.map((m) => m.skillName).join(', ') || 'None'}</div>
                <div className="xs" style={{ color: 'var(--amber)' }}><strong>Missing / Gap:</strong> {selectedGap.missing.map((m) => `${m.skillName} (${m.myScore}/${m.minScore})`).join(', ') || 'None'}</div>
                <div className="xs muted">Ordered by prerequisite graph & recruiter gap priority.</div>
              </div>
            )}
          </div>
        </div>

        <div className="card stack" style={{ gap: 12 }}>
          <div className="between">
            <div><h2>What Recruiters Are Telling You</h2><p className="xs muted">Feedback never alters credentials directly — it raises roadmap priority & unlocks a targeted retest.</p></div>
            <span className="pill">{feedbackList.length} note(s)</span>
          </div>
          {feedbackList.length ? (
            <div className="grid-2">
              {feedbackList.map((f) => {
                const aggReady = (skillCounts[f.skillName] || 0) >= 3;
                return (
                  <div key={f.id} className="card stack" style={{ padding: 14, gap: 8 }}>
                    <div className="between">
                      <strong>{f.skillName}</strong>
                      <span className={`pill ${f.severity === 'major' ? 'pill-danger' : 'pill-working'}`}>{f.severity} • {f.issueType}</span>
                    </div>
                    <p className="xs">{f.comment}</p>
                    <div className="xs muted">
                      Source: {f.anonymousMode ? 'Verified Recruiter (Anonymous)' : f.recruiterOrg} • {aggReady ? `${skillCounts[f.skillName]} recruiters flagged this` : 'Aggregate count visible at 3+ recruiters (k-anonymity)'}
                    </div>
                    <div className="between">
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate(`/assess?retest=1&skill=${encodeURIComponent(f.skillName)}`)}>
                        Take Targeted Retest →
                      </button>
                      {f.status === 'disputed'
                        ? <span className="pill pill-working">Disputed (In Review)</span>
                        : <button type="button" className="btn btn-sm" onClick={() => { setDisputeTarget(f.id); setDisputeReason(''); }}>Dispute</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className="xs muted">No recruiter skill-gap feedback recorded yet.</p>}
        </div>

        <div className="card stack" style={{ gap: 12 }}>
          <div className="between">
            <div><h2>Weekly Learning Plan (Free Resources)</h2><p className="xs muted">Shortest path from your current abilities to {selectedGap?.title}</p></div>
            <div style={{ textAlign: 'right', minWidth: 140 }}>
              <div style={{ fontSize: '1.35rem', fontWeight: 900, color: 'var(--emerald)' }}>{pct}%</div>
              <div className="progress-track"><div className="progress-fill" style={{ width: `${pct}%`, background: 'var(--emerald)' }} /></div>
            </div>
          </div>

          {tasks.map((tk) => (
            <div key={tk.id} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', padding: 12, borderRadius: 10, background: 'var(--muted)' }}>
              <input type="checkbox" checked={tk.completed} onChange={() => toggleTask(tk.id)} style={{ width: 16, height: 16, marginTop: 3, cursor: 'pointer' }} />
              <div style={{ flex: 1 }}>
                <div className="between">
                  <strong className="sm" style={tk.completed ? { textDecoration: 'line-through', opacity: 0.6 } : {}}>{`Week ${tk.week}: ${tk.topic}`}</strong>
                  <span className="xs muted">{tk.time}</span>
                </div>
                <div className="xs muted">{tk.objective}</div>
                <a href={tk.url} target="_blank" rel="noopener" className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>Free Resource: {tk.label} ↗</a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {disputeTarget && (
        <div className="modal-bg">
          <form onSubmit={submitDispute} className="card stack" style={{ width: '100%', maxWidth: 440 }}>
            <h2>Dispute Recruiter Feedback</h2>
            <p className="xs muted">An assessor reviews disputed items against your challenge evidence.</p>
            <textarea rows={4} required className="input" value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} placeholder="Explain why this feedback lacks evidence..." />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setDisputeTarget('')}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-primary">Send Dispute</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
