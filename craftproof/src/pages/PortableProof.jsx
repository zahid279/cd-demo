import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import QrBadge from '../components/QrBadge';
import { DEMO_ACCOUNTS, getStoredUser, updateAccountProfile } from '../services/authService';
import { ensureCredentialSignatures, getLearnerSkills, loadState, saveState, t } from '../services/craftService';

export default function PortableProof({ lang, onLangChange }) {
  const [params] = useSearchParams();
  const viewUserId = params.get('user');
  const me = getStoredUser() || DEMO_ACCOUNTS[0];
  const isOwner = !viewUserId || viewUserId === me.id;
  const targetUser = isOwner ? me : (DEMO_ACCOUNTS.find((u) => u.id === viewUserId) || { id: viewUserId, displayName: 'Shared Learner', visibility: 'public', targetRoleId: 'role-py' });
  const [visibility, setVisibility] = useState(targetUser.visibility || 'public');
  const [creds, setCreds] = useState([]);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    ensureCredentialSignatures().then((all) => {
      setCreds(all.filter((c) => c.learnerId === targetUser.id));
    });
  }, [targetUser.id]);

  const s = loadState();
  const skills = getLearnerSkills(targetUser.id);
  const projects = s.projects.filter((p) => p.learnerId === targetUser.id);

  const changeVis = async (val) => {
    setVisibility(val);
    await updateAccountProfile({ visibility: val });
  };

  const revokeCred = (cid) => {
    const next = loadState();
    next.credentials = next.credentials.map((c) => (c.credentialId === cid ? { ...c, revoked: true } : c));
    saveState(next);
    setCreds(next.credentials.filter((c) => c.learnerId === targetUser.id));
  };

  const copyShare = async () => {
    const url = `${window.location.origin}/proof?user=${encodeURIComponent(targetUser.id)}`;
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(url);
    setTimeout(() => setCopied(''), 2500);
  };

  if (!isOwner && visibility === 'private') {
    return <Layout title="Portable Proof" lang={lang} onLangChange={onLangChange}><div className="banner banner-err">This learner set their profile to Private.</div></Layout>;
  }

  return (
    <Layout title="Portable Proof" lang={lang} onLangChange={onLangChange}>
      <div className="stack-lg">
        <div className="between">
          <div>
            <h1>{t('proof_title', lang)}</h1>
            <p className="sm muted" style={{ marginTop: 4 }}>{t('proof_subtitle', lang)}</p>
          </div>
          <Link to="/verify" className="btn btn-sm">Public Verifier →</Link>
        </div>

        {isOwner && me.role === 'learner' && (
          <div className="card between">
            <div><h3>Sharing & Privacy</h3><p className="xs muted">Control who can view your skill proof.</p></div>
            <div className="row">
              <select style={{ width: 'auto' }} value={visibility} onChange={(e) => changeVis(e.target.value)}>
                <option value="public">Public (Link + Recruiters)</option>
                <option value="recruiters">Recruiters Only</option>
                <option value="private">Private</option>
              </select>
              <button type="button" className="btn btn-sm btn-primary" onClick={copyShare}>{copied ? 'Copied!' : 'Copy Share Link'}</button>
            </div>
          </div>
        )}

        <div className="card stack" style={{ gap: 6 }}>
          <div className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>PORTABLE PROOF • INDEPENDENT OF COLLEGE & MARKS</div>
          <h2>{targetUser.displayName}</h2>
          <p className="xs muted">{targetUser.learningGoals || 'Demonstrated engineering capabilities.'}</p>
        </div>

        <section className="card stack" style={{ gap: 12 }}>
          <div className="between"><h3>Signed Credentials ({creds.length})</h3><span className="xs muted">Scan QR or open Verify link</span></div>
          <div className="grid-2">
            {creds.map((c) => {
              const vUrl = `${window.location.origin}/verify?id=${encodeURIComponent(c.credentialId)}`;
              return (
                <article key={c.credentialId} className="card stack" style={{ padding: 14, gap: 10 }}>
                  <div className="between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                    <div>
                      <div className="mono xs muted">{c.credentialId}</div>
                      <h3>{c.skillName}</h3>
                      <span className={`pill pill-${c.skillLevel.toLowerCase()}`} style={{ marginTop: 6 }}>{c.skillLevel} ({c.score}/100)</span>
                      <div className="xs muted" style={{ marginTop: 6 }}>Issued {c.issueDate} • <strong style={{ color: c.revoked ? 'var(--rose)' : 'var(--emerald)' }}>{c.revoked ? 'REVOKED' : 'VALID'}</strong></div>
                    </div>
                    <QrBadge value={vUrl} size={80} />
                  </div>
                  <div className="between">
                    <Link to={`/verify?id=${encodeURIComponent(c.credentialId)}`} className="btn btn-sm btn-primary">Verify</Link>
                    {isOwner && !c.revoked && <button type="button" className="btn btn-sm" onClick={() => revokeCred(c.credentialId)}>Revoke</button>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="card stack" style={{ gap: 10 }}>
          <h3>Demonstrated Skills</h3>
          <div className="grid-3">
            {skills.map((sk) => (
              <div key={sk.skillName} className="between" style={{ padding: 10, border: '1px solid var(--border)', borderRadius: 10 }}>
                <div><strong className="sm">{sk.skillName}</strong><div className="xs muted">{sk.latestScore}/100</div></div>
                <span className={`pill pill-${sk.latestLevel.toLowerCase()}`}>{sk.latestLevel}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card stack" style={{ gap: 10 }}>
          <h3>Projects</h3>
          <div className="grid-2">
            {projects.map((p) => (
              <div key={p.id} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 10 }} className="stack">
                <strong>{p.title}</strong>
                <p className="xs muted">{p.description}</p>
                {p.repoUrl && <a href={p.repoUrl} target="_blank" rel="noopener" className="xs" style={{ color: 'var(--primary)', fontWeight: 700 }}>Repository ↗</a>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </Layout>
  );
}
