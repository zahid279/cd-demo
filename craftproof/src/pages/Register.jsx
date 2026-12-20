import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { registerAccount } from '../services/authService';

export default function Register({ lang, onLangChange }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState('learner');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2) return setError('Please enter your full name.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    try {
      const u = await registerAccount({ fullName, email, password, role });
      navigate(u.role === 'recruiter' ? '/recruiter' : '/onboarding');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Layout title="Register" lang={lang} onLangChange={onLangChange} hideSidebar>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '32px 0' }}>
        <div className="card stack" style={{ width: '100%', maxWidth: 420 }}>
          <div><h1>Create Account</h1><p className="sm muted" style={{ marginTop: 4 }}>Join as a Learner or Recruiter.</p></div>
          {error && <div className="banner banner-err">{error}</div>}
          <form onSubmit={handleSubmit} className="stack" style={{ gap: 12 }}>
            <div><label className="xs" style={{ fontWeight: 700 }}>Full Name</label><input className="input" required value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
            <div><label className="xs" style={{ fontWeight: 700 }}>Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div><label className="xs" style={{ fontWeight: 700 }}>Password</label><input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
              <div><label className="xs" style={{ fontWeight: 700 }}>Confirm</label><input className="input" type="password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
            </div>
            <div className="grid-2" style={{ gap: 10 }}>
              <label className="card row xs" style={{ padding: 10, cursor: 'pointer' }}><input type="radio" name="role" checked={role === 'learner'} onChange={() => setRole('learner')} style={{ width: 'auto' }} /><strong>Learner</strong></label>
              <label className="card row xs" style={{ padding: 10, cursor: 'pointer' }}><input type="radio" name="role" checked={role === 'recruiter'} onChange={() => setRole('recruiter')} style={{ width: 'auto' }} /><strong>Recruiter</strong></label>
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Create Account</button>
          </form>
          <p className="xs muted" style={{ textAlign: 'center' }}>Already registered? <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 700 }}>Login</Link></p>
        </div>
      </div>
    </Layout>
  );
}
