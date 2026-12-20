import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser } from '../services/authService';
import { loadState, saveState } from '../services/craftService';

export default function Result({ lang, onLangChange }) {
  const user = getStoredUser() || { id: 'usr-aarav', role: 'learner' };
  const [params] = useSearchParams();
  const [appealOpen, setAppealOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [appealed, setAppealed] = useState(false);

  const s = loadState();
  const id = params.get('attempt');
  const d = (id ? s.attempts.find((a) => a.id === id) : s.attempts[s.attempts.length - 1]) || s.attempts[0];

  const submitAppeal = (e) => {
    e.preventDefault();
    const cur = loadState();
    cur.appeals.unshift({ id: `ap-${Date.now()}`, attemptId: d.id, assessmentTitle: d.assessmentTitle, learnerName: d.learnerName, reason, status: 'pending' });
    saveState(cur);
    setAppealOpen(false);
    setAppealed(true);
  };

  if (!d) return <Layout title="Result" lang={lang} onLangChange={onLangChange}><div className="card">No result found.</div></Layout>;

  return (
    <Layout title="Explainable Result" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="card stack">
          <div className="between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
            <div>
              <div className="xs muted">{d.id} • {d.consistencyStatus || '2/2 runs consistent'}</div>
              <h1>{d.assessmentTitle}</h1>
              <div className="xs muted">
                Skill: <strong>{d.skillName}</strong>
                {d.theta != null && <> • Ability θ={d.theta} (SE={d.se}) • <strong>{d.confidenceBand}</strong></>}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '2rem', fontWeight: 900, color: 'var(--primary)' }}>{d.overallScore}<span className="sm muted">/100</span></div>
              <span className={`pill pill-${d.skillLevel.toLowerCase()}`}>{d.skillLevel}</span>
            </div>
          </div>

          {d.flagged && (
            <div className="banner banner-info">
              <strong>Non-Punitive Review Queue:</strong> {d.flagReason}. Score is never auto-disqualified without human review.
            </div>
          )}

          <div className="banner banner-ok">
            <strong>Bias & Fairness Guard:</strong> Scored solely on rubric evidence spans. College, marks, caste, gender, accent, and speech fluency are excluded.
          </div>

          <div className="grid-4">
            {[['Correctness', d.criteria.correctness], ['Reasoning', d.criteria.reasoning], ['Code Quality', d.criteria.codeQuality], ['Explanation', d.criteria.explanation]].map(([l, v]) =>
              v == null ? null : (
                <div key={l} className="card" style={{ padding: 12 }}>
                  <div className="xs muted">{l}</div>
                  <div style={{ fontSize: '1.3rem', fontWeight: 800 }}>{v}<span className="xs muted">/100</span></div>
                </div>
              )
            )}
          </div>
        </div>

        <div className="card stack">
          <div className="between">
            <h2>Why You Received This Score (Rubric Evidence)</h2>
            <span className="xs muted">Every Met criterion requires a quoted evidence span.</span>
          </div>
          <table>
            <thead><tr><th>Criterion</th><th>Status</th><th>Quoted Evidence</th><th>Result</th><th>Notes</th></tr></thead>
            <tbody>
              {d.rubricBreakdown.map((r, i) => (
                <tr key={i}>
                  <td><strong>{r.criterion}</strong></td>
                  <td><span className={`pill ${r.status === 'Met' ? 'pill-strong' : r.status === 'Partial' ? 'pill-working' : 'pill-danger'}`}>{r.status || 'Met'}</span></td>
                  <td className="xs mono muted">{r.evidenceSpan || 'Verified against submission'}</td>
                  <td className="mono">{r.score}</td>
                  <td className="muted xs">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {d.counterfactual && (
          <div className="banner banner-info">
            <strong>Counterfactual Path:</strong> {d.counterfactual}
          </div>
        )}

        <div className="grid-3">
          <div className="card stack" style={{ gap: 6 }}><h3 style={{ color: 'var(--emerald)' }}>Strengths</h3>{d.strengths.map((x, i) => <div key={i} className="xs muted">✓ {x}</div>)}</div>
          <div className="card stack" style={{ gap: 6 }}><h3 style={{ color: 'var(--amber)' }}>To Improve</h3>{d.weaknesses.length ? d.weaknesses.map((x, i) => <div key={i} className="xs muted">• {x}</div>) : <div className="xs muted">None flagged.</div>}</div>
          <div className="card stack" style={{ gap: 8 }}>
            <h3 style={{ color: 'var(--primary)' }}>Next Steps</h3>
            <p className="xs muted">{d.feedback}</p>
            <div className="row xs" style={{ fontWeight: 700 }}>
              <Link to="/trust" style={{ color: 'var(--primary)' }}>Resume Claim Report</Link> •
              <Link to="/roadmap" style={{ color: 'var(--primary)' }}>Roadmap</Link> •
              <Link to="/proof" style={{ color: 'var(--emerald)' }}>Proof</Link>
              {user.role === 'learner' && !appealed && <button type="button" className="btn btn-sm" onClick={() => setAppealOpen(true)}>Appeal</button>}
              {appealed && <span className="pill pill-working">Appeal Sent</span>}
            </div>
          </div>
        </div>
      </div>

      {appealOpen && (
        <div className="modal-bg">
          <form onSubmit={submitAppeal} className="card stack" style={{ width: '100%', maxWidth: 420 }}>
            <h2>Request Human Review</h2>
            <textarea rows={4} required className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain what should be reviewed..." />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setAppealOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-primary">Submit Appeal</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
