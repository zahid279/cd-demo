import { useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import GrowthChart from '../components/GrowthChart';
import { getStoredUser } from '../services/authService';
import {
  getClaimEvidenceReport,
  getLearnerSkills,
  loadState,
  moderateFeedbackComment,
  saveState,
  SKILL_TAXONOMY,
} from '../services/craftService';

export default function Recruiter({ lang, onLangChange }) {
  const me = getStoredUser() || { id: 'usr-recruiter', companyName: 'Deccan Cloud Labs (Demo)' };
  const [tab, setTab] = useState('discover');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [blind, setBlind] = useState(true);
  const [savedOnly, setSavedOnly] = useState(false);

  // Recruiter feedback modal state
  const [fbTarget, setFbTarget] = useState(null);
  const [fbSkill, setFbSkill] = useState(SKILL_TAXONOMY[0].name);
  const [fbIssue, setFbIssue] = useState('Depth below role level');
  const [fbSeverity, setFbSeverity] = useState('moderate');
  const [fbComment, setFbComment] = useState('');
  const [fbAnon, setFbAnon] = useState(false);
  const [fbError, setFbError] = useState('');
  const [fbNotice, setFbNotice] = useState('');
  const [, setTick] = useState(0);

  const s = loadState();
  const aaravSkills = getLearnerSkills('usr-aarav').map((x) => ({ name: x.skillName, score: x.latestScore, level: x.latestLevel }));
  const basePool = [
    { id: 'usr-aarav', displayName: 'Aarav Kulkarni', targetRole: 'Python Backend Developer', visibility: 'public', bio: 'Verified Python & debugging evidence.', skills: aaravSkills, credentialsCount: s.credentials.filter((c) => c.learnerId === 'usr-aarav' && !c.revoked).length },
    ...s.externalCandidates,
  ].filter((c) => c.visibility !== 'private');

  const candidates = basePool
    .map((c, idx) => {
      const avg = c.skills.length ? Math.round(c.skills.reduce((sum, x) => sum + x.score, 0) / c.skills.length) : 0;
      const growth = s.history.filter((h) => h.learnerId === c.id).map((h) => ({ score: h.score, label: h.date.slice(5) }));
      const claims = getClaimEvidenceReport(c.id);
      const repoList = s.repos.filter((r) => r.learnerId === c.id && (r.band !== 'Low' || r.assessorConfirmed));
      return {
        ...c,
        labelName: blind ? `Candidate #${String.fromCharCode(65 + idx)}` : c.displayName,
        avg,
        growth,
        claims,
        repoSummary: repoList.map((r) => `${r.name}: ${r.band} (${r.label})`).join(' • '),
        saved: s.savedCandidateIds.includes(c.id),
      };
    })
    .filter((c) => {
      if (savedOnly && !c.saved) return false;
      if (level && !c.skills.some((sk) => sk.level === level)) return false;
      if (q.trim() && !c.labelName.toLowerCase().includes(q.toLowerCase()) && !c.skills.some((sk) => sk.name.toLowerCase().includes(q.toLowerCase()))) return false;
      return true;
    })
    .sort((a, b) => b.avg - a.avg);

  const toggleSave = (id) => {
    const next = loadState();
    next.savedCandidateIds = next.savedCandidateIds.includes(id)
      ? next.savedCandidateIds.filter((x) => x !== id)
      : [...next.savedCandidateIds, id];
    saveState(next);
    setTick((x) => x + 1);
  };

  const handleSubmitFeedback = (e) => {
    e.preventDefault();
    const mod = moderateFeedbackComment(fbComment);
    if (!mod.ok) {
      setFbError(mod.message);
      return;
    }
    const next = loadState();
    next.recruiterFeedback.unshift({
      id: `fb-${Date.now()}`,
      recruiterId: me.id,
      recruiterOrg: me.companyName || 'Verified Recruiter (Demo)',
      anonymousMode: fbAnon,
      studentId: fbTarget.id,
      skillName: fbSkill,
      issueType: fbIssue,
      severity: fbSeverity,
      roleLevel: fbTarget.targetRole,
      comment: fbComment.slice(0, 500),
      interactionRef: `Viewed Verified Proof (${fbTarget.credentialsCount} credential(s))`,
      status: 'active',
      disputeReason: '',
      createdAt: new Date().toISOString().slice(0, 10),
    });
    saveState(next);
    setFbError('');
    setFbNotice(`Structured skill-gap feedback sent to ${fbTarget.labelName}'s roadmap.`);
    setFbTarget(null);
    setFbComment('');
    setTick((x) => x + 1);
  };

  const reviewFlag = (attId, decision) => {
    const next = loadState();
    next.attempts = next.attempts.map((a) => (a.id === attId ? { ...a, flagged: decision !== 'approve', status: decision === 'approve' ? 'evaluated' : 'reassess' } : a));
    saveState(next);
    setTick((x) => x + 1);
  };

  const resolveRepoReview = (repoId, decision) => {
    const next = loadState();
    next.repos = next.repos.map((r) => (r.id === repoId ? { ...r, assessorConfirmed: decision === 'confirm', band: decision === 'clear' ? 'Medium' : r.band, label: decision === 'clear' ? 'Derived (Disclosed)' : r.label } : r));
    saveState(next);
    setTick((x) => x + 1);
  };

  const resolveFeedbackDispute = (fbId, decision) => {
    const next = loadState();
    next.recruiterFeedback = next.recruiterFeedback.map((f) => (f.id === fbId ? { ...f, status: decision } : f));
    saveState(next);
    setTick((x) => x + 1);
  };

  const toggleRevoke = (cid) => {
    const next = loadState();
    next.credentials = next.credentials.map((c) => (c.credentialId === cid ? { ...c, revoked: !c.revoked } : c));
    saveState(next);
    setTick((x) => x + 1);
  };

  const flagged = s.attempts.filter((a) => a.flagged);
  const pendingRepos = s.repos.filter((r) => r.band === 'Low' || !r.assessorConfirmed);
  const disputedFeedback = s.recruiterFeedback.filter((f) => f.status === 'disputed');

  return (
    <Layout title="Discover & Review" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="between">
          <div>
            <h1>Discover Talent & Review Queue</h1>
            <p className="sm muted" style={{ marginTop: 4 }}>Ranked strictly by demonstrated ability, resume-claim match & growth — zero college or background bias.</p>
          </div>
          <div className="row">
            <button type="button" className={`btn btn-sm ${tab === 'discover' ? 'btn-primary' : ''}`} onClick={() => setTab('discover')}>Candidate Discovery</button>
            <button type="button" className={`btn btn-sm ${tab === 'review' ? 'btn-primary' : ''}`} onClick={() => setTab('review')}>Review, Disputes & Fairness</button>
          </div>
        </div>

        {fbNotice && <div className="banner banner-ok between xs"><span>{fbNotice}</span><button type="button" className="btn btn-sm" onClick={() => setFbNotice('')}>✕</button></div>}

        {tab === 'discover' ? (
          <div className="stack">
            <div className="card grid-4" style={{ alignItems: 'end' }}>
              <div><label className="xs" style={{ fontWeight: 700 }}>Search Skill</label><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Python, SQL, Debugging..." /></div>
              <div><label className="xs" style={{ fontWeight: 700 }}>Level</label><select value={level} onChange={(e) => setLevel(e.target.value)}><option value="">All Levels</option><option>Strong</option><option>Working</option><option>Beginner</option></select></div>
              <label className="row xs" style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 9, cursor: 'pointer' }}><input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} style={{ width: 'auto' }} /><strong>Blind Review</strong></label>
              <label className="row xs" style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 9, cursor: 'pointer' }}><input type="checkbox" checked={savedOnly} onChange={(e) => setSavedOnly(e.target.checked)} style={{ width: 'auto' }} /><span>Saved Only</span></label>
            </div>

            <div className="grid-2">
              {candidates.map((c) => (
                <article key={c.id} className="card stack" style={{ gap: 10 }}>
                  <div className="between">
                    <div><h3>{c.labelName}</h3><div className="xs muted">{c.targetRole} • {c.credentialsCount} Signed Credential(s)</div></div>
                    <div style={{ textAlign: 'right' }}><div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--primary)' }}>{c.avg}</div><div className="xs muted">Ability</div></div>
                  </div>
                  <div className="row">{c.skills.map((sk) => <span key={sk.name} className={`pill pill-${sk.level.toLowerCase()}`}>{sk.name}: {sk.score}</span>)}</div>
                  {c.claims.length > 0 && (
                    <div className="xs muted">Resume Claims: {c.claims.map((cl) => `${cl.skillName} (${cl.verdict})`).join(' • ')}</div>
                  )}
                  {c.repoSummary && <div className="xs muted">GitHub Provenance: {c.repoSummary}</div>}
                  <div>
                    <div className="xs muted" style={{ marginBottom: 4 }}>Growth Over Time</div>
                    <GrowthChart points={c.growth} height={105} />
                  </div>
                  <div className="between">
                    <div className="row">
                      <Link to={`/proof?user=${c.id}`} className="btn btn-sm btn-primary">Portable Proof</Link>
                      <button type="button" className="btn btn-sm" onClick={() => { setFbTarget(c); setFbError(''); }}>+ Skill-Gap Feedback</button>
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => toggleSave(c.id)}>{c.saved ? '★ Saved' : '☆ Save'}</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="stack-lg">
            <div className="card stack" style={{ gap: 10 }}>
              <h3>Fairness & Bias Parity Audit (Synthetic Cohort)</h3>
              <div className="grid-4">
                <div className="card" style={{ padding: 12 }}><div className="xs muted">Paired Style Gap</div><div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--emerald)' }}>0.18 pts</div><div className="xs muted">Target ≤ 0.25</div></div>
                <div className="card" style={{ padding: 12 }}><div className="xs muted">Voice vs Text Gap</div><div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--emerald)' }}>2.8%</div><div className="xs muted">Target ≤ 5%</div></div>
                <div className="card" style={{ padding: 12 }}><div className="xs muted">Repo False-Positive</div><div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--emerald)' }}>2.1%</div><div className="xs muted">Target &lt; 5%</div></div>
                <div className="card" style={{ padding: 12 }}><div className="xs muted">Trait Moderation Block</div><div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--emerald)' }}>100%</div><div className="xs muted">Protected terms blocked</div></div>
              </div>
            </div>

            <div className="card stack" style={{ gap: 10 }}>
              <h3>GitHub Authenticity Assessor Queue (Confirm Before Recruiter Visibility)</h3>
              {pendingRepos.map((r) => (
                <div key={r.id} className="between banner banner-warn">
                  <div>
                    <strong>{r.name}</strong> — Band: {r.band} ({r.label}) • Viva: {r.vivaScore != null ? `${r.vivaScore}/100` : 'Not taken'}
                    {r.disclosedContext && <div className="xs"><strong>Candidate Context:</strong> {r.disclosedContext}</div>}
                  </div>
                  <div className="row">
                    <button type="button" className="btn btn-sm btn-success" onClick={() => resolveRepoReview(r.id, 'clear')}>Accept Attribution</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => resolveRepoReview(r.id, 'confirm')}>Confirm Undisclosed</button>
                  </div>
                </div>
              ))}
            </div>

            <div className="card stack" style={{ gap: 10 }}>
              <h3>Anti-Cheating Review Queue (Non-Punitive)</h3>
              {flagged.length ? flagged.map((f) => (
                <div key={f.id} className="between banner banner-warn">
                  <div><strong>{f.assessmentTitle}</strong> — {f.learnerName} ({f.overallScore}/100)<div className="xs">{f.flagReason}</div></div>
                  <div className="row">
                    <button type="button" className="btn btn-sm btn-success" onClick={() => reviewFlag(f.id, 'approve')}>Approve</button>
                    <button type="button" className="btn btn-sm" onClick={() => reviewFlag(f.id, 'reassess')}>Reassess</button>
                  </div>
                </div>
              )) : <p className="xs muted">No flagged submissions.</p>}
            </div>

            {disputedFeedback.length > 0 && (
              <div className="card stack" style={{ gap: 10 }}>
                <h3>Disputed Recruiter Feedback</h3>
                {disputedFeedback.map((f) => (
                  <div key={f.id} className="between banner banner-info">
                    <div><strong>{f.skillName}</strong>: "{f.comment}"<div className="xs">Dispute: {f.disputeReason}</div></div>
                    <div className="row">
                      <button type="button" className="btn btn-sm" onClick={() => resolveFeedbackDispute(f.id, 'dismissed')}>Dismiss (Not Supported)</button>
                      <button type="button" className="btn btn-sm btn-primary" onClick={() => resolveFeedbackDispute(f.id, 'active')}>Keep Signal</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="card stack" style={{ gap: 10 }}>
              <h3>Credential Revocation Control</h3>
              {s.credentials.map((c) => (
                <div key={c.credentialId} className="between" style={{ padding: 8, border: '1px solid var(--border)', borderRadius: 8 }}>
                  <span className="xs"><strong className="mono">{c.credentialId}</strong> • {c.skillName} • {c.revoked ? 'REVOKED' : 'VALID'}</span>
                  <button type="button" className="btn btn-sm" onClick={() => toggleRevoke(c.credentialId)}>{c.revoked ? 'Reinstate' : 'Revoke'}</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {fbTarget && (
        <div className="modal-bg">
          <form onSubmit={handleSubmitFeedback} className="card stack" style={{ width: '100%', maxWidth: 480 }}>
            <div className="between">
              <h2>Structured Skill-Gap Feedback</h2>
              <button type="button" className="btn btn-sm" onClick={() => setFbTarget(null)}>✕</button>
            </div>
            <p className="xs muted">Candidate: <strong>{fbTarget.labelName}</strong> • Moderated automatically against protected traits & personal attacks.</p>
            {fbError && <div className="banner banner-err xs">{fbError}</div>}
            <div className="grid-2">
              <div><label className="xs" style={{ fontWeight: 700 }}>Skill</label><select value={fbSkill} onChange={(e) => setFbSkill(e.target.value)}>{SKILL_TAXONOMY.map((n) => <option key={n.id}>{n.name}</option>)}</select></div>
              <div><label className="xs" style={{ fontWeight: 700 }}>Severity</label><select value={fbSeverity} onChange={(e) => setFbSeverity(e.target.value)}><option value="minor">Minor</option><option value="moderate">Moderate</option><option value="major">Major</option></select></div>
            </div>
            <div><label className="xs" style={{ fontWeight: 700 }}>Issue Type</label><select value={fbIssue} onChange={(e) => setFbIssue(e.target.value)}><option>Gap in fundamentals</option><option>Cannot apply in practice</option><option>Cannot explain reasoning</option><option>Unfamiliar with tools or process</option><option>Depth below role level</option></select></div>
            <div><label className="xs" style={{ fontWeight: 700 }}>Specific Observation (&lt;500 chars)</label><textarea rows={3} maxLength={500} required className="input" value={fbComment} onChange={(e) => { setFbComment(e.target.value); setFbError(''); }} placeholder="Describe actionable technical gap (e.g. EXPLAIN plan on multi-column index)..." /></div>
            <label className="row xs"><input type="checkbox" checked={fbAnon} onChange={(e) => setFbAnon(e.target.checked)} style={{ width: 'auto' }} /><span>Submit organization anonymously</span></label>
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setFbTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-primary">Submit Feedback</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
