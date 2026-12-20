import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { getStoredUser, updateAccountProfile } from '../services/authService';
import { JOB_ROLES, t } from '../services/craftService';

export default function Onboarding({ lang, onLangChange }) {
  const user = getStoredUser() || {};
  const [displayName, setDisplayName] = useState(user.displayName || user.fullName || '');
  const [educationLevel, setEducationLevel] = useState(user.educationLevel || '');
  const [targetRoleId, setTargetRoleId] = useState(user.targetRoleId || 'role-py');
  const [prefLang, setPrefLang] = useState(user.preferredLanguage || lang);
  const [selfSkills, setSelfSkills] = useState((user.selfDeclaredSkills || []).join(', '));
  const [goals, setGoals] = useState(user.learningGoals || '');
  const navigate = useNavigate();

  const save = async (skip) => {
    await updateAccountProfile({
      displayName: displayName.trim() || user.fullName || 'Learner',
      educationLevel: skip ? '' : educationLevel,
      targetRoleId,
      preferredLanguage: prefLang,
      selfDeclaredSkills: skip ? [] : selfSkills.split(',').map((s) => s.trim()).filter(Boolean),
      learningGoals: skip ? '' : goals.trim(),
      onboardingCompleted: true,
    });
    if (onLangChange) onLangChange(prefLang);
    navigate('/dashboard');
  };

  return (
    <Layout title="Onboarding" lang={prefLang} onLangChange={(l) => { setPrefLang(l); onLangChange?.(l); }} hideSidebar>
      <div style={{ maxWidth: 680, margin: '24px auto' }} className="card stack">
        <div>
          <span className="pill pill-working">{t('onboarding_badge', prefLang)}</span>
          <h1 style={{ marginTop: 8 }}>{t('onboarding_title', prefLang)}</h1>
          <p className="sm muted" style={{ marginTop: 4 }}>{t('onboarding_subtitle', prefLang)}</p>
        </div>
        <div className="banner banner-ok">{t('onboarding_fairness', prefLang)}</div>
        <form onSubmit={(e) => { e.preventDefault(); save(false); }} className="stack" style={{ gap: 12 }}>
          <div className="grid-2">
            <div><label className="xs" style={{ fontWeight: 700 }}>Display Name</label><input className="input" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} /></div>
            <div><label className="xs" style={{ fontWeight: 700 }}>Education (Optional)</label><select value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)}><option value="">Skip</option><option>Polytechnic / Diploma</option><option>Undergraduate</option><option>Graduate</option><option>Self-Taught</option><option>Career Switcher</option></select></div>
          </div>
          <div className="grid-2">
            <div><label className="xs" style={{ fontWeight: 700 }}>Target Role</label><select value={targetRoleId} onChange={(e) => setTargetRoleId(e.target.value)}>{JOB_ROLES.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></div>
            <div><label className="xs" style={{ fontWeight: 700 }}>Language</label><select value={prefLang} onChange={(e) => { setPrefLang(e.target.value); onLangChange?.(e.target.value); }}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option></select></div>
          </div>
          <div><label className="xs" style={{ fontWeight: 700 }}>Self-Declared Skills (Optional)</label><input className="input" value={selfSkills} onChange={(e) => setSelfSkills(e.target.value)} placeholder="Git, HTML/CSS, Linux" /></div>
          <div><label className="xs" style={{ fontWeight: 700 }}>Learning Goals (Optional)</label><textarea rows={3} className="input" value={goals} onChange={(e) => setGoals(e.target.value)} /></div>
          <div className="between" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <button type="button" className="btn" onClick={() => save(true)}>Skip Optional</button>
            <button type="submit" className="btn btn-primary">Save & Continue</button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
