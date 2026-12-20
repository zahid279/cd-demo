import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { verifyCredentialById } from '../services/craftService';

export default function Verify({ lang, onLangChange }) {
  const [params] = useSearchParams();
  const initialId = params.get('id') || '';
  const [cid, setCid] = useState(initialId);
  const [res, setRes] = useState(null);

  const runVerify = async (id, tamper = false) => {
    if (!id) return;
    setCid(id);
    setRes(await verifyCredentialById(id, tamper));
  };

  useEffect(() => {
    const q = params.get('id');
    if (!q) return;
    let cancelled = false;
    verifyCredentialById(q, false).then((out) => {
      if (!cancelled) {
        setCid(q);
        setRes(out);
      }
    });
    return () => { cancelled = true; };
  }, [params]);

  const badgeClass = { valid: 'pill pill-strong', revoked: 'pill pill-danger', expired: 'pill pill-beginner', invalid: 'pill pill-danger' };

  return (
    <Layout title="Verify Credential" lang={lang} onLangChange={onLangChange} hideSidebar>
      <div style={{ maxWidth: 680, margin: '28px auto' }} className="stack-lg">
        <div style={{ textAlign: 'center' }} className="stack">
          <span className="pill pill-working" style={{ margin: '0 auto' }}>Public Cryptographic Verifier</span>
          <h1>Verify a Skill Credential</h1>
          <p className="sm muted">Checks cryptographic signature, evidence root, expiry & revocation in seconds.</p>
        </div>

        <div className="card stack" style={{ gap: 10 }}>
          <form onSubmit={(e) => { e.preventDefault(); runVerify(cid, false); }} className="row">
            <input className="input mono" style={{ flex: 1 }} value={cid} onChange={(e) => setCid(e.target.value)} placeholder="PC-2026-PY-8F3A1C" />
            <button type="submit" className="btn btn-primary">Verify</button>
          </form>
          <div className="row xs muted">
            <span>Samples:</span>
            <button type="button" className="btn btn-sm mono" onClick={() => runVerify('PC-2026-PY-8F3A1C', false)}>PC-2026-PY-8F3A1C</button>
            <button type="button" className="btn btn-sm mono" onClick={() => runVerify('PC-2026-API-4B92E0', false)}>PC-2026-API-4B92E0</button>
          </div>
        </div>

        {res && (
          <div className="card stack">
            <div className="between" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 10 }}>
              <div><div className="mono xs muted">{res.credentialId}</div><h2>{res.skillName || 'Unknown'}</h2></div>
              <span className={badgeClass[res.status] || 'pill pill-danger'}>{res.status.toUpperCase()}</span>
            </div>
            <p className="sm">{res.reason}</p>
            {res.learnerIdentifier && (
              <>
                <div className="grid-2 xs" style={{ background: 'var(--muted)', padding: 12, borderRadius: 10 }}>
                  <div><span className="muted">Learner:</span> <strong>{res.learnerIdentifier}</strong></div>
                  <div><span className="muted">Level:</span> <strong>{res.skillLevel} ({res.score}/100)</strong></div>
                  <div><span className="muted">Method:</span> <strong>{res.methodVersion || 'adaptive-rubric'} {res.claimVerified ? '• claim_verified' : ''}</strong></div>
                  <div><span className="muted">Dates:</span> <strong>{res.issueDate} → {res.expiresAt}</strong></div>
                  <div className="mono" style={{ gridColumn: '1/-1', wordBreak: 'break-all', fontSize: 10 }}>Evidence Root: {res.evidenceRoot || 'sha256:committed'} | Signature: {res.signature}</div>
                </div>
                <div className="row">
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => runVerify(res.credentialId, true)}>Simulate Tamper</button>
                  <button type="button" className="btn btn-sm" onClick={() => runVerify(res.credentialId, false)}>Re-verify Original</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
