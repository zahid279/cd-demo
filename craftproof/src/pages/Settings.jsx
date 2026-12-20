import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser, logoutAccount, updateAccountProfile } from '../services/authService';

export default function Settings({ lang, onLangChange }) {
  const user = getStoredUser() || { displayName: '', email: '', visibility: 'public' };
  const [name, setName] = useState(user.displayName || '');
  const [prefLang, setPrefLang] = useState(user.preferredLanguage || lang);
  const [visibility, setVisibility] = useState(user.visibility || 'public');
  const [savedMsg, setSavedMsg] = useState('');
  const navigate = useNavigate();

  const save = async (e) => {
    e.preventDefault();
    await updateAccountProfile({ displayName: name, preferredLanguage: prefLang, visibility });
    onLangChange?.(prefLang);
    setSavedMsg('Settings saved!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  return (
    <Layout title="Settings" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg" style={{ maxWidth: 640 }}>
        <h1>Settings</h1>
        {savedMsg && <div className="banner banner-ok">{savedMsg}</div>}
        <form onSubmit={save} className="card stack" style={{ gap: 12 }}>
          <div><label className="xs" style={{ fontWeight: 700 }}>Display Name</label><input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="xs" style={{ fontWeight: 700 }}>Email</label><input className="input" disabled value={user.email || ''} /></div>
          <div className="grid-2">
            <div><label className="xs" style={{ fontWeight: 700 }}>Language</label><select value={prefLang} onChange={(e) => setPrefLang(e.target.value)}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option></select></div>
            {user.role === 'learner' && (
              <div><label className="xs" style={{ fontWeight: 700 }}>Portfolio Visibility</label><select value={visibility} onChange={(e) => setVisibility(e.target.value)}><option value="public">Public</option><option value="recruiters">Recruiters Only</option><option value="private">Private</option></select></div>
            )}
          </div>
          <div><button type="submit" className="btn btn-primary btn-sm">Save Settings</button></div>
        </form>

        <div className="card between">
          <span className="xs muted">End your ProofCraft session on this device.</span>
          <button type="button" className="btn btn-sm btn-danger" onClick={async () => { await logoutAccount(); navigate('/login'); }}>Logout</button>
        </div>
      </div>
    </Layout>
  );
}
