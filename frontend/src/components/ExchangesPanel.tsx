import { useEffect, useState } from 'react';
import { HudButton } from './hud/HudButton';
import type { Exchange, ExchangeStatus } from '../types/forge';
// Textes français : langue choisie sur le site (useForgeT écrit document.documentElement.lang)
const tr = (en: string, f: string) => (typeof document !== "undefined" && document.documentElement.lang === "fr" ? f : en);

// Backlink exchanges of the signed-in member: full history with the step each one is at.
// An exchange is complete only once both links are verified by the server.
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const STATUS: Record<ExchangeStatus, { label: string; color: string }> = {
  propose: { get label() { return tr('Proposed', 'Proposé'); }, color: 'var(--muted)' },
  accepte: { get label() { return tr('Accepted', 'Accepté'); }, color: 'var(--p, #A855F7)' },
  publie: { get label() { return tr('Published', 'Publié'); }, color: 'var(--warn)' },
  verifie: { get label() { return tr('Verified', 'Vérifié'); }, color: 'var(--ok)' },
  refuse: { get label() { return tr('Declined', 'Refusé'); }, color: 'var(--soft)' },
  expire: { get label() { return tr('Expired', 'Expiré'); }, color: 'var(--soft)' },
  rompu: { get label() { return tr('Broken', 'Rompu'); }, color: 'var(--danger)' },
};

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : '');

async function charger(): Promise<Exchange[] | null> {
  try {
    const res = await fetch(`${API_BASE}/api/forge/exchanges`, { credentials: 'include' });
    if (!res.ok) return null;
    return (await res.json()).echanges ?? [];
  } catch {
    return null;
  }
}

function Row({ e, onChange }: { e: Exchange; onChange: () => void }) {
  const [url, setUrl] = useState(e.mon_lien.url ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function post(path: string, body?: Record<string, string>) {
    setBusy(true); setMessage(null);
    try {
      const res = await fetch(`${API_BASE}/api/forge/exchanges/${e.id}/${path}`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setMessage({ ok: false, text: data.error || `Error ${res.status}` }); return; }
      if (path === 'lien') setMessage(data.lien_verifie ? { ok: true, text: tr('Link verified.', 'Lien vérifié.') } : { ok: false, text: data.raison || tr('Link not found yet: it will be checked again daily.', 'Lien pas encore trouvé : il sera revérifié chaque jour.') });
      onChange();
    } catch {
      setMessage({ ok: false, text: tr('API unreachable.', 'API injoignable.') });
    } finally {
      setBusy(false);
    }
  }

  const s = STATUS[e.statut];
  const peutDeclarer = (e.statut === 'accepte' || e.statut === 'publie') && !e.mon_lien.verifie;
  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, wordBreak: 'break-all' }}>{e.partenaire.url_site || tr('Partner', 'Partenaire')}</div>
          <div style={{ fontSize: 11, color: 'var(--soft)' }}>
            {e.role === 'recu' ? tr('Received', 'Reçu le') : tr('Sent', 'Envoyé le')} {day(e.propose_at)}
            {e.statut !== 'propose' && ` · ${tr('your link', 'votre lien')} ${e.mon_lien.verifie ? '✓' : '—'} · ${tr('their link', 'son lien')} ${e.son_lien.verifie ? '✓' : '—'}`}
          </div>
        </div>
        <span style={{ fontSize: 11, fontWeight: 800, color: s.color }}>{s.label}</span>
      </div>

      {e.statut === 'verifie' && e.grace_expire_at && (
        <div style={{ fontSize: 12, color: 'var(--warn)', marginTop: 6 }}>{tr('⚠️ A link is missing', '⚠️ Un lien manque')} ({e.raison}). {tr('Restore it before', 'Remettez-le avant le')} {day(e.grace_expire_at)}{tr(' or the exchange breaks.', ', sinon l\'échange est rompu.')}</div>
      )}
      {(e.statut === 'rompu' || e.statut === 'expire') && e.raison && <div style={{ fontSize: 12, color: 'var(--soft)', marginTop: 6 }}>{e.raison}</div>}

      {e.statut === 'propose' && e.role === 'recu' && (
        <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
          <HudButton action="ok" compact label={tr('Accept', 'Accepter')} busy={busy} onClick={() => post('accepter')} />
          <HudButton action="cancel" compact label={tr('Decline', 'Refuser')} disabled={busy} onClick={() => post('refuser')} />
        </div>
      )}
      {peutDeclarer && (
        <div style={{ display: 'flex', gap: 10, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="url" value={url} onChange={(ev) => setUrl(ev.target.value)} placeholder={tr("https://your-site.com/page-with-the-link", "https://votre-site.com/page-avec-le-lien")}
            style={{ flex: '1 1 220px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '8px 12px', color: 'var(--text)', fontSize: 13 }} />
          <HudButton action="continue" compact label={tr('Declare my link', 'Déclarer mon lien')} busy={busy} disabled={!url.trim()} onClick={() => post('lien', { url: url.trim() })} />
        </div>
      )}
      {peutDeclarer && e.raison && !message && <div style={{ fontSize: 12, color: 'var(--soft)', marginTop: 6 }}>{tr('Last check:', 'Dernière vérification :')} {e.raison}</div>}
      {message && <div style={{ fontSize: 12, marginTop: 6, color: message.ok ? 'var(--ok)' : 'var(--danger)' }}>{message.text}</div>}
    </div>
  );
}

export default function ExchangesPanel() {
  const [echanges, setEchanges] = useState<Exchange[] | null>(null);
  const recharger = () => { charger().then((r) => { if (r) setEchanges(r); }); };

  useEffect(() => {
    let actif = true;
    charger().then((r) => { if (actif) setEchanges(r ?? []); });
    return () => { actif = false; };
  }, []);

  const verifies = (echanges ?? []).filter((e) => e.statut === 'verifie').length;
  return (
    <div className="nx-card" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <div className="nx-kicker">{tr("Backlink exchanges", "Échanges de liens")}</div>
        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{verifies} {tr('verified', 'vérifiés')}</div>
      </div>
      <div style={{ fontSize: 12, color: 'var(--soft)', marginBottom: 6 }}>{tr("An exchange is complete once both links are verified online.", "Un échange est terminé quand les deux liens sont vérifiés en ligne.")}</div>
      {echanges === null ? (
        <div style={{ color: 'var(--muted)', fontSize: 13, padding: '12px 0' }}>{tr("Loading...", "Chargement…")}</div>
      ) : echanges.length === 0 ? (
        <div style={{ color: 'var(--muted)', fontSize: 13, padding: '12px 0' }}>{tr("No exchange yet. Propose one from the recommended partners.", "Aucun échange pour l'instant. Proposez-en un parmi les partenaires recommandés.")}</div>
      ) : (
        echanges.map((e) => <Row key={e.id} e={e} onChange={recharger} />)
      )}
    </div>
  );
}
