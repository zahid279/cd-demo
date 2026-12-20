import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getStoredUser, logoutAccount, updateAccountProfile } from '../services/authService';
import { getLang, setLang, t } from '../services/craftService';

export default function Layout({ title = '', lang, onLangChange, children, hideSidebar = false }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [dark, setDark] = useState(() => localStorage.getItem('pc_theme') === 'dark');
  const location = useLocation();
  const navigate = useNavigate();
  const user = getStoredUser();
  const curLang = lang || getLang();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('pc_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const switchLang = async (next) => {
    const norm = setLang(next);
    if (user) await updateAccountProfile({ preferredLanguage: norm });
    if (onLangChange) onLangChange(norm);
  };

  const handleLogout = async () => {
    await logoutAccount();
    navigate('/');
  };

  const navItems = user?.role === 'recruiter'
    ? [
        ['/recruiter', 'Discover & Review'],
        ['/verify', 'Verify Credential'],
        ['/settings', 'Settings'],
      ]
    : [
        ['/dashboard', t('nav_overview', curLang)],
        ['/assess', t('nav_assess', curLang)],
        ['/trust', t('nav_trust', curLang)],
        ['/roadmap', t('nav_gap', curLang)],
        ['/proof', t('nav_proof', curLang)],
        ['/settings', t('nav_settings', curLang)],
      ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="row">
          {user && !hideSidebar && (
            <button type="button" className="btn btn-sm menu-toggle" onClick={() => setMenuOpen((v) => !v)} aria-label="Menu">☰</button>
          )}
          <Link to={user ? (user.role === 'recruiter' ? '/recruiter' : '/dashboard') : '/'} className="brand">
            <span className="brand-badge">PC</span>
            <span>ProofCraft</span>
          </Link>
          {title && <span className="muted xs">/ {title}</span>}
        </div>
        <div className="row">
          <span className={`pill ${online ? 'pill-strong' : 'pill-beginner'}`}>
            {online ? '● Online' : '● Offline (Drafts Saved)'}
          </span>
          <div className="row" style={{ gap: 4 }}>
            <button type="button" className={`btn btn-sm ${curLang === 'en' ? 'btn-primary' : ''}`} onClick={() => switchLang('en')}>EN</button>
            <button type="button" className={`btn btn-sm ${curLang === 'kn' ? 'btn-primary' : ''}`} onClick={() => switchLang('kn')}>ಕನ್ನಡ</button>
          </div>
          <button type="button" className="btn btn-sm" onClick={() => setDark((d) => !d)}>
            {dark ? 'Light' : 'Dark'}
          </button>
          {user ? (
            <button type="button" className="btn btn-sm" onClick={handleLogout}>Logout</button>
          ) : (
            <Link to="/verify" className="btn btn-sm">Verify Credential</Link>
          )}
        </div>
      </header>

      <div className="shell-body">
        {user && !hideSidebar && (
          <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
            <nav>
              {navItems.map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className={`nav-link ${location.pathname === to ? 'active' : ''}`}
                >
                  {label}
                </Link>
              ))}
            </nav>
            <div className="banner xs">
              <strong>Fairness Guard</strong>
              <br />
              Zero college, marks, gender, or accent bias.
            </div>
          </aside>
        )}
        <main className={hideSidebar || !user ? 'container' : 'main-pane'}>{children}</main>
      </div>
    </div>
  );
}
