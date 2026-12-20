import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { getStoredUser } from './services/authService';
import { getLang, setLang } from './services/craftService';

import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import Assess from './pages/Assess';
import Result from './pages/Result';
import GapRoadmap from './pages/GapRoadmap';
import PortableProof from './pages/PortableProof';
import ResumeGitHub from './pages/ResumeGitHub';
import Recruiter from './pages/Recruiter';
import Verify from './pages/Verify';
import Settings from './pages/Settings';

function Protected({ roles, children }) {
  const user = getStoredUser();
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'recruiter' ? '/recruiter' : '/dashboard'} replace />;
  }
  return children;
}

function RootEntry({ lang, onLangChange }) {
  const user = getStoredUser();
  if (user) {
    return <Navigate to={user.role === 'recruiter' ? '/recruiter' : '/dashboard'} replace />;
  }
  return <Login lang={lang} onLangChange={onLangChange} />;
}

export default function App() {
  const [lang, setAppLang] = useState(() => getStoredUser()?.preferredLanguage || getLang());

  const handleLang = (next) => {
    setAppLang(setLang(next));
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootEntry lang={lang} onLangChange={handleLang} />} />
        <Route path="/login" element={<Login lang={lang} onLangChange={handleLang} />} />
        <Route path="/register" element={<Register lang={lang} onLangChange={handleLang} />} />
        <Route path="/verify" element={<Verify lang={lang} onLangChange={handleLang} />} />
        <Route path="/onboarding" element={<Protected roles={['learner']}><Onboarding lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/dashboard" element={<Protected roles={['learner']}><Dashboard lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/assess" element={<Protected roles={['learner']}><Assess lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/trust" element={<Protected roles={['learner']}><ResumeGitHub lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/result" element={<Protected roles={['learner', 'recruiter']}><Result lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/roadmap" element={<Protected roles={['learner']}><GapRoadmap lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/proof" element={<Protected roles={['learner', 'recruiter']}><PortableProof lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/recruiter" element={<Protected roles={['recruiter']}><Recruiter lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="/settings" element={<Protected><Settings lang={lang} onLangChange={handleLang} /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
