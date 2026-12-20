import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import GrowthChart from '../components/GrowthChart';
import { getStoredUser } from '../services/authService';
import { computeLevel, getLearnerSkills, loadState, selectAdaptiveNext, t } from '../services/craftService';

export default function Dashboard({ lang, onLangChange }) {
  const user = getStoredUser() || { id: 'usr-aarav', displayName: 'Aarav Kulkarni' };
  const state = loadState();
  const skills = getLearnerSkills(user.id);
  const avg = skills.length ? Math.round(skills.reduce((s, x) => s + x.latestScore, 0) / skills.length) : 0;
  const attempts = state.attempts.filter((a) => a.learnerId === user.id);
  const tasks = state.roadmapTasks.filter((tk) => tk.learnerId === user.id);
  const doneTasks = tasks.filter((tk) => tk.completed).length;
  const rmPct = tasks.length ? Math.round((doneTasks / tasks.length) * 100) : 0;
  const creds = state.credentials.filter((c) => c.learnerId === user.id && !c.revoked).length;
  const adaptive = selectAdaptiveNext(user.id);
  const points = state.history.filter((h) => h.learnerId === user.id).map((h) => ({ score: h.score, label: h.date.slice(5) }));

  return (
    <Layout title="Overview" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="between">
          <div>
            <h1>{t('dash_title', lang)} — {user.displayName}</h1>
            <p className="sm muted" style={{ marginTop: 4 }}>Zero college or marks used in scoring.</p>
          </div>
          <Link to="/assess" className="btn btn-primary">+ Assess Skill</Link>
        </div>

        <div className="grid-4">
          <div className="card"><div className="xs muted">Overall Score</div><div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{avg}/100</div><div className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>{computeLevel(avg)}</div></div>
          <div className="card"><div className="xs muted">Skills Proven</div><div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{skills.length}</div><div className="xs muted">{attempts.length} attempt(s)</div></div>
          <div className="card"><div className="xs muted">Roadmap Progress</div><div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{rmPct}%</div><div className="xs muted">{doneTasks}/{tasks.length} tasks</div></div>
          <div className="card"><div className="xs muted">Credentials</div><div style={{ fontSize: '1.55rem', fontWeight: 800 }}>{creds}</div><div className="xs" style={{ color: 'var(--emerald)', fontWeight: 700 }}>Signed proof</div></div>
        </div>

        <div className="grid-2">
          <div className="card stack" style={{ gap: 10 }}>
            <div className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>{t('dash_next', lang)}</div>
            <h2>{adaptive.assessment.title}</h2>
            <p className="xs muted">{adaptive.assessment.skillName} • <strong>{adaptive.assessment.difficulty}</strong> • {adaptive.assessment.timeEstimate}</p>
            <p className="xs muted">{adaptive.reason}</p>
            <div><Link to={`/assess?id=${adaptive.assessment.id}`} className="btn btn-primary btn-sm">Start Challenge →</Link></div>
          </div>

          <div className="card stack" style={{ gap: 10 }}>
            <div className="between">
              <h3>{t('dash_growth', lang)}</h3>
              <Link to="/roadmap" className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>Gap & Roadmap →</Link>
            </div>
            <GrowthChart points={points} height={150} />
          </div>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <div className="between">
            <h3>Recent Assessments</h3>
            <Link to="/proof" className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>Portable Proof →</Link>
          </div>
          {attempts.slice().reverse().map((a) => (
            <div key={a.id} className="between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div><strong className="sm">{a.assessmentTitle}</strong><div className="xs muted">{a.skillName}</div></div>
              <div className="row">
                <span className={`pill pill-${a.skillLevel.toLowerCase()}`}>{a.overallScore}/100 ({a.skillLevel})</span>
                <Link to={`/result?attempt=${a.id}`} className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>Why? →</Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
