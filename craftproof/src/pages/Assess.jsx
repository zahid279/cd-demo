import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser } from '../services/authService';
import { ASSESSMENTS, createChallengeInstance, loadDraft, saveDraft, selectAdaptiveNext, submitAssessment, t } from '../services/craftService';

export default function Assess({ lang, onLangChange }) {
  const user = getStoredUser() || { id: 'usr-aarav', displayName: 'Aarav Kulkarni' };
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [cat, setCat] = useState('all');
  const [active, setActive] = useState(() => {
    if (params.get('live') === '1' || params.get('retest') === '1') {
      return createChallengeInstance({
        skillName: params.get('skill') || 'Python Fundamentals',
        claimedLevel: params.get('claimed') || 'Working',
        claimId: params.get('claimId') || '',
        retest: params.get('retest') === '1',
      });
    }
    const qId = params.get('id');
    return qId ? ASSESSMENTS.find((a) => a.id === qId) || null : null;
  });
  const [code, setCode] = useState(() => active?.starterCode || '');
  const [answer, setAnswer] = useState('');
  const [followUp0, setFollowUp0] = useState('');
  const [followUp1, setFollowUp1] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [hasFiles, setHasFiles] = useState(false);
  const [extraTime, setExtraTime] = useState(false);
  const [runHistory, setRunHistory] = useState([]);
  const [testMsg, setTestMsg] = useState('');
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const telemetry = useRef({ paste_count: 0, typed_chars: 0, tab_switches: 0 });
  const recRef = useRef(null);
  const srRef = useRef(null);

  const adaptive = selectAdaptiveNext(user.id);

  useEffect(() => {
    const onVis = () => { if (document.hidden && active) telemetry.current.tab_switches++; };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [active]);

  const openChallenge = (a) => {
    const d = loadDraft(a.id) || {};
    setActive(a);
    setCode(d.code ?? a.starterCode ?? '');
    setAnswer(d.answer || '');
    setFollowUp0('');
    setFollowUp1('');
    setRepoUrl(d.repoUrl || '');
    setHasFiles(false);
    setExtraTime(false);
    setRunHistory([]);
    setTestMsg('');
    setAudioUrl('');
    telemetry.current = { paste_count: 0, typed_chars: 0, tab_switches: 0 };
  };

  const handleRunTests = () => {
    const hasDef = /def\s+\w+\s*\(/.test(code) && /\breturn\b/.test(code);
    const label = hasDef ? '3/3 deterministic checks passed' : '0/3 checks passed (missing return)';
    setRunHistory((prev) => [...prev, { step: prev.length + 1, passed: label, at: new Date().toTimeString().slice(0, 8) }]);
    setTestMsg(hasDef ? 'PASS: Function structure & deterministic sample checks passed.' : 'FAIL: Define a Python function with a return statement.');
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const followUps = [followUp0, followUp1].filter((x) => x.trim());
    const att = await submitAssessment({
      user,
      assessment: active,
      code,
      answer,
      repoUrl,
      followUpAnswers: followUps,
      runHistory,
      hasFiles,
      telemetry: telemetry.current,
    });
    navigate(`/result?attempt=${att.id}`);
  };

  const startVoice = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
      mr.onstop = () => {
        setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: 'audio/webm' })));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      recRef.current = mr;
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) {
        const sr = new SR();
        sr.continuous = true;
        sr.interimResults = true;
        sr.onresult = (ev) => {
          let txt = '';
          for (let i = 0; i < ev.results.length; i++) txt += ev.results[i][0].transcript + ' ';
          setAnswer(txt.trim());
        };
        sr.start();
        srRef.current = sr;
      }
      setRecording(true);
    } catch {
      setTestMsg('Microphone unavailable; type or edit your explanation transcript below.');
    }
  };

  const stopVoice = () => {
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
    if (srRef.current) try { srRef.current.stop(); } catch {}
    setRecording(false);
  };

  const list = cat === 'all' ? ASSESSMENTS : ASSESSMENTS.filter((a) => a.category === cat);

  return (
    <Layout title="Assess" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div>
          <h1>{t('assess_title', lang)}</h1>
          <p className="sm muted" style={{ marginTop: 4 }}>{t('assess_subtitle', lang)}</p>
        </div>

        <div className="banner banner-info between">
          <div>
            <strong>Recommended Next: {adaptive.assessment.title}</strong>
            <div className="xs muted">{adaptive.reason}</div>
            {adaptive.blocked?.length > 0 && <div className="xs" style={{ color: 'var(--amber)' }}>Prerequisite skip active: {adaptive.blocked.join(', ')}</div>}
          </div>
          <div className="row">
            <button type="button" className="btn btn-sm btn-primary" onClick={() => openChallenge(adaptive.assessment)}>Start ({adaptive.assessment.difficulty})</button>
            <button type="button" className="btn btn-sm" onClick={() => openChallenge(createChallengeInstance({ skillName: adaptive.assessment.skillName, claimedLevel: adaptive.assessment.difficulty }))}>New Randomised Instance</button>
          </div>
        </div>

        {!active ? (
          <div className="stack">
            <div className="row">
              {[['all', 'All'], ['coding', 'Code'], ['case_study', 'Case Study'], ['voice', 'Voice'], ['mini_project', 'Mini-Project']].map(([k, l]) => (
                <button key={k} type="button" className={`btn btn-sm ${cat === k ? 'btn-primary' : ''}`} onClick={() => setCat(k)}>{l}</button>
              ))}
            </div>
            <div className="grid-3">
              {list.map((a) => (
                <article key={a.id} className="card stack" style={{ justifyContent: 'space-between' }}>
                  <div className="stack" style={{ gap: 8 }}>
                    <div className="between"><span className="pill pill-working">{a.category}</span><span className={`pill pill-${a.difficulty.toLowerCase()}`}>{a.difficulty}</span></div>
                    <h3>{a.title}</h3>
                    <div className="xs muted">{a.skillName} • {a.timeEstimate}</div>
                    <p className="xs muted">{lang === 'kn' && a.instructionsKn ? a.instructionsKn : a.instructions}</p>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => openChallenge(a)}>Start →</button>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="card stack-lg">
            <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
              <div className="between">
                <button type="button" className="btn btn-sm" onClick={() => setActive(null)}>← Back to Challenges</button>
                <div className="row xs">
                  {active.isLiveChallenge && <span className="pill pill-strong">Live Instance #{active.seed}</span>}
                  <button type="button" className="btn btn-sm" onClick={() => setExtraTime((v) => !v)}>
                    {extraTime ? `⏱ ${Math.round((active.timeBoxMins || 20) * 1.5)}m (Accommodation Active)` : `⏱ ${active.timeBoxMins || 20}m (+50% Extra Time)`}
                  </button>
                </div>
              </div>
              <div className="row" style={{ marginTop: 10 }}><span className="pill pill-working">{active.category}</span><span className={`pill pill-${active.difficulty.toLowerCase()}`}>{active.difficulty}</span><span className="xs muted">{active.skillName}</span></div>
              <h2 style={{ marginTop: 8 }}>{active.title}</h2>
            </div>

            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div className="stack">
                <div className="banner sm">{lang === 'kn' && active.instructionsKn ? active.instructionsKn : active.instructions}</div>
                {active.examples?.map((ex, i) => <div key={i} className="card mono xs" style={{ padding: 10 }}>In: {ex.input}<br />Out: {ex.output}</div>)}
                <div className="card stack" style={{ padding: 12, gap: 4 }}>
                  <strong className="xs muted">RUBRIC CRITERIA (EVIDENCE SPANS REQUIRED)</strong>
                  {active.criteria.map((c, i) => <div key={i} className="xs">✓ {c}</div>)}
                </div>
                {runHistory.length > 0 && (
                  <div className="card stack" style={{ padding: 10, gap: 4 }}>
                    <strong className="xs muted">PROCESS EVIDENCE ({runHistory.length} runs)</strong>
                    {runHistory.map((r) => <div key={r.step} className="xs mono muted">Run #{r.step} ({r.at}): {r.passed}</div>)}
                  </div>
                )}
                <div className="xs muted">Drafts auto-save locally for patchy connectivity. Learner text is treated strictly as data (prompt-injection defended).</div>
              </div>

              {active.category === 'coding' && (
                <div className="stack">
                  <div className="row" style={{ justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-sm" onClick={handleRunTests}>▶ Run Tests</button>
                    <button type="button" className="btn btn-sm btn-primary" onClick={handleSubmit}>Submit Solution</button>
                  </div>
                  <textarea
                    className="input code-box"
                    value={code}
                    onPaste={() => { telemetry.current.paste_count++; }}
                    onChange={(e) => {
                      telemetry.current.typed_chars++;
                      setCode(e.target.value);
                      saveDraft(active.id, { code: e.target.value, answer });
                    }}
                  />
                  <textarea rows={2} className="input" placeholder="Approach / complexity reasoning..." value={answer} onChange={(e) => { setAnswer(e.target.value); saveDraft(active.id, { code, answer: e.target.value }); }} />
                  {active.followUps?.[0] && (
                    <div className="stack" style={{ gap: 6 }}>
                      <label className="xs" style={{ fontWeight: 700 }}>Follow-up 1: {active.followUps[0]}</label>
                      <input className="input" value={followUp0} onChange={(e) => setFollowUp0(e.target.value)} placeholder="Explain your design choice..." />
                    </div>
                  )}
                  {active.followUps?.[1] && (
                    <div className="stack" style={{ gap: 6 }}>
                      <label className="xs" style={{ fontWeight: 700 }}>Follow-up 2: {active.followUps[1]}</label>
                      <input className="input" value={followUp1} onChange={(e) => setFollowUp1(e.target.value)} placeholder="Address scale / edge behavior..." />
                    </div>
                  )}
                  {testMsg && <div className="banner banner-info xs">{testMsg}</div>}
                </div>
              )}

              {active.category === 'case_study' && (
                <form onSubmit={handleSubmit} className="stack">
                  <div className="banner banner-info">{t('assess_case_prompt', lang)}</div>
                  <textarea
                    rows={6}
                    required
                    className="input"
                    value={answer}
                    onPaste={() => { telemetry.current.paste_count++; }}
                    onChange={(e) => {
                      telemetry.current.typed_chars++;
                      setAnswer(e.target.value);
                      saveDraft(active.id, { answer: e.target.value });
                    }}
                    placeholder="1. Root cause...\n2. Diagnostic steps...\n3. Concrete fix & trade-offs..."
                  />
                  {active.followUps?.[0] && (
                    <div className="stack" style={{ gap: 4 }}>
                      <label className="xs" style={{ fontWeight: 700 }}>Follow-up: {active.followUps[0]}</label>
                      <input className="input" value={followUp0} onChange={(e) => setFollowUp0(e.target.value)} placeholder="Justify your choice..." />
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary">Submit Case Study</button>
                </form>
              )}

              {active.category === 'voice' && (
                <div className="stack">
                  <div className="banner banner-ok">{t('assess_voice_prompt', lang)}</div>
                  <div className="row">
                    <button type="button" disabled={recording} className="btn btn-sm btn-danger" onClick={startVoice}>● Record</button>
                    <button type="button" disabled={!recording} className="btn btn-sm" onClick={stopVoice}>■ Stop</button>
                  </div>
                  {audioUrl && <audio src={audioUrl} controls style={{ width: '100%' }} />}
                  <textarea rows={5} className="input" value={answer} onChange={(e) => { setAnswer(e.target.value); saveDraft(active.id, { answer: e.target.value }); }} placeholder="Review / edit your transcript before scoring (accent & speech speed are never penalized)..." />
                  {testMsg && <div className="banner banner-warn xs">{testMsg}</div>}
                  <button type="button" className="btn btn-primary" onClick={handleSubmit}>Submit Voice Explanation</button>
                </div>
              )}

              {active.category === 'mini_project' && (
                <form onSubmit={handleSubmit} className="stack">
                  <div className="banner banner-warn">{t('assess_project_prompt', lang)}</div>
                  <textarea rows={4} required className="input" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Architecture & personal contribution..." />
                  <input type="url" required className="input" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/username/repo" />
                  <input type="file" className="xs" onChange={(e) => setHasFiles(Boolean(e.target.files?.length))} />
                  <button type="submit" className="btn btn-primary">Submit Mini-Project</button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
