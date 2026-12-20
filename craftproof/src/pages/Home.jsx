import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { t } from '../services/craftService';

export default function Home({ lang, onLangChange }) {
  return (
    <Layout lang={lang} onLangChange={onLangChange} hideSidebar>
      <div className="stack-lg" style={{ paddingTop: 36, paddingBottom: 48 }}>
        <section className="grid-2" style={{ alignItems: 'center', gap: 28 }}>
          <div className="stack">
            <span className="pill pill-working" style={{ width: 'fit-content' }}>CodeBharat 2026 • Problem #3</span>
            <h1 style={{ fontSize: '2.3rem', lineHeight: 1.12 }}>{t('hero_title', lang)}</h1>
            <p className="muted" style={{ fontSize: '1.02rem', lineHeight: 1.6 }}>{t('hero_sub', lang)}</p>
            <div className="row" style={{ paddingTop: 6 }}>
              <Link to="/register" className="btn btn-primary">{t('hero_cta1', lang)}</Link>
              <a href="#journey" className="btn">{t('hero_cta2', lang)}</a>
            </div>
            <div className="grid-4 xs" style={{ paddingTop: 12 }}>
              <div className="card" style={{ padding: 12 }}><strong>4 Modes</strong><div className="muted">Code, Case, Voice, Project</div></div>
              <div className="card" style={{ padding: 12 }}><strong>Zero Bias</strong><div className="muted">No college or marks</div></div>
              <div className="card" style={{ padding: 12 }}><strong>Signed QR</strong><div className="muted">Verifiable in seconds</div></div>
              <div className="card" style={{ padding: 12 }}><strong>Low-End Ready</strong><div className="muted">Offline drafts & EN/ಕನ್ನಡ</div></div>
            </div>
          </div>

          <div className="card stack" style={{ background: 'var(--muted)' }}>
            <div className="between">
              <div><div className="xs muted"><strong>LIVE PROOF SNAPSHOT</strong></div><h3>Python Backend Readiness</h3></div>
              <span className="pill pill-strong">Strong: 84/100</span>
            </div>
            <div className="card stack" style={{ padding: 12, gap: 8 }}>
              <div className="between sm"><span>Python Fundamentals (Coding)</span><strong style={{ color: 'var(--emerald)' }}>84/100</strong></div>
              <div className="between sm"><span>Slow API Root Cause (Case)</span><strong style={{ color: 'var(--primary)' }}>68/100</strong></div>
              <div className="between sm"><span>Gap: Debugging & SQL</span><span className="pill pill-beginner">In Roadmap</span></div>
            </div>
            <div className="between xs muted">
              <span className="mono">PC-2026-PY-8F3A1C</span>
              <Link to="/verify?id=PC-2026-PY-8F3A1C" style={{ color: 'var(--primary)', fontWeight: 700 }}>Verify Proof →</Link>
            </div>
          </div>
        </section>

        <section id="journey" className="stack">
          <h2>One End-to-End Journey</h2>
          <div className="grid-4">
            <div className="card stack" style={{ gap: 8 }}><span className="pill pill-working" style={{ width: 'fit-content' }}>1. Assess</span><p className="xs muted">Adaptive code, case, voice, or project challenges in English & ಕನ್ನಡ.</p></div>
            <div className="card stack" style={{ gap: 8 }}><span className="pill pill-strong" style={{ width: 'fit-content' }}>2. Map the Gap</span><p className="xs muted">Compare skills to job roles and follow a free weekly roadmap.</p></div>
            <div className="card stack" style={{ gap: 8 }}><span className="pill pill-working" style={{ width: 'fit-content' }}>3. Portable Proof</span><p className="xs muted">Tamper-evident credentials & QR verified in seconds.</p></div>
            <div className="card stack" style={{ gap: 8 }}><span className="pill pill-beginner" style={{ width: 'fit-content' }}>4. Close the Loop</span><p className="xs muted">Recruiters discover talent blindly by ability & growth over time.</p></div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
