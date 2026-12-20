import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { loginAccount, loginDemoPreset } from '../services/authService';

export default function Login({ lang, onLangChange }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const goHome = (u) => {
    if (u.role === 'recruiter') navigate('/recruiter');
    else if (u.onboardingCompleted === false) navigate('/onboarding');
    else navigate('/dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const u = await loginAccount({ email, password });
      goHome(u);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDemo = async (demoEmail) => {
    const u = await loginDemoPreset(demoEmail);
    if (onLangChange && u.preferredLanguage) onLangChange(u.preferredLanguage);
    goHome(u);
  };

  return (
    <Layout title="Login" lang={lang} onLangChange={onLangChange} hideSidebar>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
        <div className="stack" style={{ width: '100%', maxWidth: 420 }}>
          <div className="card stack" style={{ gap: 14 }}>
            <div><h1>Sign in</h1><p className="sm muted" style={{ marginTop: 4 }}>Access your ProofCraft workspace.</p></div>
            {error && <div className="banner banner-err">{error}</div>}
            <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
              <div><label className="xs" style={{ fontWeight: 700 }}>Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><label className="xs" style={{ fontWeight: 700 }}>Password</label><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Login</button>
            </form>
            <p className="xs muted" style={{ textAlign: 'center' }}>New here? <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 700 }}>Create account</Link></p>
          </div>

          <div className="card stack" style={{ gap: 10 }}>
            <div className="between xs"><strong>1-Click Demo Access</strong><span className="pill pill-beginner">Demo Mode</span></div>
            <div className="grid-3" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => handleDemo('aarav@proofcraft.demo')}>Learner (EN)</button>
              <button type="button" className="btn btn-sm" onClick={() => handleDemo('divya@proofcraft.demo')}>Learner (ಕನ್ನಡ)</button>
              <button type="button" className="btn btn-sm" onClick={() => handleDemo('recruiter1@proofcraft.demo')}>Recruiter</button>
            </div>
            <div className="xs muted" style={{ textAlign: 'center', paddingTop: 4 }}>
              Employer checking a badge? <Link to="/verify" style={{ color: 'var(--primary)', fontWeight: 700 }}>Verify Credential →</Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
