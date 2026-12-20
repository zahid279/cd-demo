import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser } from '../services/authService';
import {
  analyzePublicGithubRepo,
  getClaimEvidenceReport,
  loadState,
  MOCK_RESUMES,
  OPEN_SOURCE_DEMO_REPOS,
  parseResumeText,
  saveState,
  submitRepoViva,
  t,
} from '../services/craftService';

export default function ResumeGitHub({ lang, onLangChange }) {
  const user = getStoredUser() || { id: 'usr-aarav', displayName: 'Aarav Kulkarni' };
  const navigate = useNavigate();
  const [tab, setTab] = useState('resume');
  const [resumeText, setResumeText] = useState(MOCK_RESUMES.truthful);
  const [confirmed, setConfirmed] = useState(true);
  const [newRepoUrl, setNewRepoUrl] = useState('');
  const [vivaRepoId, setVivaRepoId] = useState('');
  const [vivaAnswers, setVivaAnswers] = useState({});
  const [vivaResult, setVivaResult] = useState(null);
  const [disputeId, setDisputeId] = useState('');
  const [disputeNote, setDisputeNote] = useState('');
  const [, setTick] = useState(0);

  const s = loadState();
  const report = getClaimEvidenceReport(user.id);
  const myRepos = s.repos.filter((r) => r.learnerId === user.id || r.learnerId === 'usr-aarav' || s.repos.length > 0);
  const activeVivaRepo = s.repos.find((r) => r.id === vivaRepoId);

  const handleParseResume = () => {
    const parsed = parseResumeText(resumeText, user.id);
    const next = loadState();
    const others = next.resumeClaims.filter((c) => c.learnerId !== user.id);
    next.resumeClaims = [...others, ...parsed.claims];
    saveState(next);
    setConfirmed(false);
    setTick((x) => x + 1);
  };

  const handleFileUpload = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => '');
    if (text) setResumeText(text.slice(0, 4000));
  };

  const updateClaimLevel = (claimId, nextLevel) => {
    const next = loadState();
    next.resumeClaims = next.resumeClaims.map((c) => (c.id === claimId ? { ...c, claimedLevel: nextLevel } : c));
    saveState(next);
    setTick((x) => x + 1);
  };

  const [analyzing, setAnalyzing] = useState(false);
  const handleLinkRepo = async (e, overrideUrl = '') => {
    if (e) e.preventDefault();
    const url = (overrideUrl || newRepoUrl).trim();
    if (!url) return;
    setAnalyzing(true);
    try {
      const analyzed = await analyzePublicGithubRepo(url, user.id);
      const next = loadState();
      next.repos.unshift(analyzed);
      saveState(next);
      setNewRepoUrl('');
      setTick((x) => x + 1);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmitViva = async (e) => {
    e.preventDefault();
    if (!activeVivaRepo) return;
    const answers = activeVivaRepo.vivaQuestions.map((_, i) => vivaAnswers[i] || '');
    const res = await submitRepoViva({ user, repoId: activeVivaRepo.id, answers });
    setVivaResult(res);
    setTick((x) => x + 1);
  };

  const handleSubmitContext = (e) => {
    e.preventDefault();
    const next = loadState();
    next.repos = next.repos.map((r) => (r.id === disputeId ? { ...r, disclosedContext: disputeNote, assessorConfirmed: false } : r));
    saveState(next);
    setDisputeId('');
    setDisputeNote('');
    setTick((x) => x + 1);
  };

  const verdictPill = (v) => {
    if (v === 'Match' || v === 'Underclaimed') return 'pill pill-strong';
    if (v === 'Overclaimed') return 'pill pill-danger';
    if (v === 'Partial') return 'pill pill-working';
    return 'pill pill-beginner';
  };

  const bandPill = (b) => {
    if (b === 'High') return 'pill pill-strong';
    if (b === 'Medium') return 'pill pill-working';
    if (b === 'Low') return 'pill pill-danger';
    return 'pill pill-beginner';
  };

  return (
    <Layout title="Resume & GitHub" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="between">
          <div>
            <h1>{t('trust_title', lang)}</h1>
            <p className="sm muted" style={{ marginTop: 4 }}>{t('trust_subtitle', lang)}</p>
          </div>
          <div className="row">
            <button type="button" className={`btn btn-sm ${tab === 'resume' ? 'btn-primary' : ''}`} onClick={() => setTab('resume')}>Resume Claims & Certs</button>
            <button type="button" className={`btn btn-sm ${tab === 'github' ? 'btn-primary' : ''}`} onClick={() => setTab('github')}>GitHub Authenticity & Viva</button>
          </div>
        </div>

        {tab === 'resume' ? (
          <div className="stack-lg">
            <div className="card stack" style={{ gap: 12 }}>
              <div className="between">
                <h3>1. Resume Intake & Claim Extraction</h3>
                <div className="row xs">
                  <button type="button" className="btn btn-sm" onClick={() => setResumeText(MOCK_RESUMES.truthful)}>Load Truthful Mock</button>
                  <button type="button" className="btn btn-sm" onClick={() => setResumeText(MOCK_RESUMES.overclaimed)}>Load Overclaimed Mock</button>
                  <button type="button" className="btn btn-sm" onClick={() => setResumeText(MOCK_RESUMES.underclaimed)}>Load Underclaimed Mock</button>
                </div>
              </div>
              <textarea rows={4} className="input mono xs" value={resumeText} onChange={(e) => setResumeText(e.target.value)} />
              <div className="between">
                <label className="xs muted">Upload `.txt` / `.md`: <input type="file" accept=".txt,.md" onChange={handleFileUpload} style={{ width: 'auto' }} /></label>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleParseResume}>Extract Claim Register</button>
              </div>
            </div>

            {!confirmed && (
              <div className="banner banner-info between">
                <span className="xs"><strong>Confirm Extracted Claims:</strong> Adjust any claimed level before testing.</span>
                <button type="button" className="btn btn-sm btn-primary" onClick={() => setConfirmed(true)}>Confirm Register</button>
              </div>
            )}

            <div className="card stack" style={{ gap: 12 }}>
              <div className="between">
                <h3>2. Claim vs Certificate vs Live Challenge Report</h3>
                <span className="xs muted">Certificates never replace live problem-solving.</span>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Claimed Skill</th>
                    <th>Claimed Level</th>
                    <th>Certificate Check</th>
                    <th>Measured Level</th>
                    <th>Claim Verdict</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {report.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.skillName}</strong>
                        <div className="xs muted">{c.sourceSpan}</div>
                      </td>
                      <td>
                        <select style={{ width: 'auto', padding: '4px 8px' }} value={c.claimedLevel} onChange={(e) => updateClaimLevel(c.id, e.target.value)}>
                          <option>Beginner</option>
                          <option>Working</option>
                          <option>Strong</option>
                        </select>
                      </td>
                      <td className="xs">
                        {c.certificateId ? (
                          <div>
                            <span className={`pill ${c.certificateStatus === 'verified' ? 'pill-strong' : 'pill-danger'}`}>{c.certificateStatus}</span>
                            <div className="muted" style={{ marginTop: 2 }}>{c.certificateId}</div>
                          </div>
                        ) : <span className="muted">None listed</span>}
                      </td>
                      <td className="xs">
                        {c.measuredScore !== null ? <strong>{c.measuredLevel} ({c.measuredScore}/100)</strong> : <span className="muted">Untested</span>}
                      </td>
                      <td>
                        <span className={verdictPill(c.verdict)}>{c.verdict}</span>
                        <div className="xs muted" style={{ marginTop: 3 }}>{c.reason}</div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => navigate(`/assess?live=1&skill=${encodeURIComponent(c.skillName)}&claimed=${encodeURIComponent(c.claimedLevel)}&claimId=${encodeURIComponent(c.id)}`)}
                        >
                          Prove-It Challenge →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="stack-lg">
            <div className="card stack" style={{ gap: 10 }}>
              <form onSubmit={(e) => handleLinkRepo(e)} className="row">
                <input className="input" style={{ flex: 1 }} value={newRepoUrl} onChange={(e) => setNewRepoUrl(e.target.value)} placeholder="https://github.com/fastapi/fastapi (live public metadata check)" />
                <button type="submit" disabled={analyzing} className="btn btn-primary btn-sm">{analyzing ? 'Analyzing...' : 'Link & Analyze Repo'}</button>
              </form>
              <div className="row xs muted">
                <span>Free Open-Source Demo Repos:</span>
                {OPEN_SOURCE_DEMO_REPOS.map((r) => (
                  <button key={r.label} type="button" disabled={analyzing} className="btn btn-sm mono" onClick={() => handleLinkRepo(null, r.url)} title={r.topic}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="banner xs">
              <strong>Fairness Guardrail:</strong> Small projects, squash/rebase workflows, and disclosed forks are never penalized. Any Low rating stays hidden from recruiters until an assessor reviews your context & walkthrough viva.
            </div>

            <div className="grid-2">
              {myRepos.map((repo) => (
                <article key={repo.id} className="card stack" style={{ gap: 10 }}>
                  <div className="between">
                    <div>
                      <h3>{repo.name}</h3>
                      <a href={repo.repoUrl} target="_blank" rel="noopener" className="xs mono" style={{ color: 'var(--primary)' }}>{repo.repoUrl} ↗</a>
                    </div>
                    <div className="row">
                      <span className={bandPill(repo.band)}>{repo.band}</span>
                      <span className="pill">{repo.label}</span>
                    </div>
                  </div>
                  <div className="xs muted">{repo.confidence} • Skills: {repo.skillsInferred.join(', ')}</div>

                  <div className="stack" style={{ gap: 6 }}>
                    {repo.signals.map((sig, i) => (
                      <div key={i} className="xs" style={{ padding: 8, borderRadius: 8, background: 'var(--muted)' }}>
                        <div className="between">
                          <strong>{sig.name} ({sig.weight})</strong>
                          <span className="mono muted">{sig.commitRef}</span>
                        </div>
                        <div className="muted">{sig.detail}</div>
                      </div>
                    ))}
                  </div>

                  {repo.disclosedContext && (
                    <div className="banner banner-info xs"><strong>Candidate Context:</strong> {repo.disclosedContext}</div>
                  )}
                  {repo.vivaScore != null && (
                    <div className={`banner xs ${repo.vivaPassed ? 'banner-ok' : 'banner-warn'}`}>
                      <strong>Walkthrough Viva: {repo.vivaScore}/100</strong> — {repo.vivaNotes}
                    </div>
                  )}

                  <div className="between">
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => { setVivaRepoId(repo.id); setVivaAnswers({}); setVivaResult(null); }}>
                      Take Walkthrough Viva
                    </button>
                    {(repo.band === 'Low' || repo.band === 'Insufficient evidence') && (
                      <button type="button" className="btn btn-sm" onClick={() => { setDisputeId(repo.id); setDisputeNote(repo.disclosedContext || ''); }}>
                        Add Context / Dispute
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      {activeVivaRepo && (
        <div className="modal-bg">
          <form onSubmit={handleSubmitViva} className="card stack" style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="between">
              <h2>Project Walkthrough Viva: {activeVivaRepo.name}</h2>
              <button type="button" className="btn btn-sm" onClick={() => setVivaRepoId('')}>✕</button>
            </div>
            <p className="xs muted">Explain your own code & commit decisions. Strong explanations prove authorship and earn a signed project credential.</p>
            {activeVivaRepo.vivaQuestions.map((q, idx) => (
              <div key={idx} className="stack" style={{ gap: 4 }}>
                <label className="xs" style={{ fontWeight: 700 }}>{idx + 1}. {q}</label>
                <textarea rows={2} required className="input" value={vivaAnswers[idx] || ''} onChange={(e) => setVivaAnswers((prev) => ({ ...prev, [idx]: e.target.value }))} placeholder="Explain your implementation reasoning..." />
              </div>
            ))}
            {vivaResult && (
              <div className={`banner xs ${vivaResult.passed ? 'banner-ok' : 'banner-warn'}`}>
                <strong>Score: {vivaResult.vivaScore}/100</strong> — {vivaResult.repo.vivaNotes}
                {vivaResult.credential && <div>Issued Credential: <span className="mono">{vivaResult.credential.credentialId}</span></div>}
              </div>
            )}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setVivaRepoId('')}>Close</button>
              <button type="submit" className="btn btn-sm btn-primary">Grade Walkthrough</button>
            </div>
          </form>
        </div>
      )}

      {disputeId && (
        <div className="modal-bg">
          <form onSubmit={handleSubmitContext} className="card stack" style={{ width: '100%', maxWidth: 460 }}>
            <h2>Explain Project History</h2>
            <p className="xs muted">e.g., migrated private repo, tutorial follow-along, team project, or squash-merge.</p>
            <textarea rows={4} required className="input" value={disputeNote} onChange={(e) => setDisputeNote(e.target.value)} placeholder="Describe attribution or git history context..." />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-sm" onClick={() => setDisputeId('')}>Cancel</button>
              <button type="submit" className="btn btn-sm btn-primary">Send for Assessor Review</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
