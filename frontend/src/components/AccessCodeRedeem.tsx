import { useState } from 'react';
import { HudButton } from './hud/HudButton';
import { useForgeT } from '../hooks/useForgeT';

// "Have an access code?" — redeems a NOXEL FORGE code (POST /api/forge/codes/redeem)
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function AccessCodeRedeem({ expiresAt, onDone, account = 'membre' }: { expiresAt?: string | null; onDone: () => void; account?: 'anonyme' | 'nonMembre' | 'membre' }) {
  const { lang } = useForgeT();
  const fr = lang === 'fr';
  const tr = (en: string, f: string) => (fr ? f : en);
  const dateLoc = fr ? 'fr-CA' : 'en-CA';
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function redeem() {
    if (!code.trim()) return;
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/forge/codes/redeem`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `${tr('Error', 'Erreur')} ${res.status}`);
      const until = data.expiresAt ? (fr ? ` jusqu'au ${new Date(data.expiresAt).toLocaleDateString(dateLoc)}` : ` until ${new Date(data.expiresAt).toLocaleDateString(dateLoc)}`) : '';
      setMsg({ ok: true, text: fr ? `Code accepté : forfait ${String(data.tier).toUpperCase()}${until}.` : `Code accepted: ${String(data.tier).toUpperCase()} plan${until}.` });
      setCode('');
      onDone();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally { setBusy(false); }
  }

  return (
    <div className="nx-card" style={{ marginTop: 24 }}>
      <div style={{ marginBottom: 10, fontWeight: 800, fontSize: 16, color: 'var(--g)' }}>{tr('Have an access code?', "Vous avez un code d'accès?")}</div>
      {expiresAt && <div style={{ fontSize: 13, color: 'var(--g)', marginBottom: 10 }}>{tr('Your current plan is offered until', "Votre forfait actuel est offert jusqu'au")} {new Date(expiresAt).toLocaleDateString(dateLoc)}.</div>}
      {account === 'anonyme' && <div style={{ fontSize: 13, color: 'var(--muted)' }}>{tr('Sign in (top right) to use a code.', 'Connectez-vous (en haut à droite) pour utiliser un code.')}</div>}
      {account === 'nonMembre' && <div style={{ fontSize: 13, color: 'var(--muted)' }}>{tr('Register your site on your', "Inscrivez d'abord votre site dans votre")} <a href="/forge/dashboard" style={{ color: 'var(--g)' }}>{tr('dashboard', 'tableau de bord')}</a>{tr(' first, then enter your code here.', ', puis entrez votre code ici.')}</div>}
      {account === 'membre' && <form style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }} onSubmit={(e) => { e.preventDefault(); void redeem(); }}>
        <label htmlFor="forge-code" style={{ position: 'absolute', left: -9999 }}>{tr('Access code', "Code d'accès")}</label>
        <input id="forge-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="NXF-XXXXXX-XXXXXX" autoComplete="off" spellCheck={false}
          style={{ flex: '1 1 220px', maxWidth: 320, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '9px 12px', color: 'var(--text)', fontSize: 14, fontFamily: 'monospace', letterSpacing: 1 }} />
        <HudButton action="ok" compact label={tr('Use the code', 'Utiliser le code')} busy={busy} busyLabel={tr('Checking...', 'Vérification…')} onClick={() => void redeem()} />
      </form>}
      {msg && <div role="status" style={{ marginTop: 10, fontSize: 13, color: msg.ok ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</div>}
    </div>
  );
}
