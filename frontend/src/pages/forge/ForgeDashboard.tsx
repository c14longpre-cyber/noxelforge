import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HudButton } from '../../components/hud/HudButton';
import ExchangesPanel from '../../components/ExchangesPanel';
import MySites from '../../components/MySites';
import HudRouterLink from '../../components/HudRouterLink';
import { TRUST_SCORE_SERVER_COMPUTED, TRUST_SCORE_PENDING_LABEL, TRUST_SCORE_PENDING_MESSAGE, TRUST_SCORE_VERIFYING_LABEL, TRUST_SCORE_VERIFYING_MESSAGE, trustScoreAwaitingVerification } from '../../config/trustScore';
import type { MemberStatus, Soumission } from '../../types/forge';

import AccessCodeRedeem from '../../components/AccessCodeRedeem';
import ForgeTopbar from '../../components/ForgeTopbar';
import { entrepriseActive, useNoxelBrand, brandLang } from '../../components/brand/noxelBrandClient';
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const TIER_COLORS: Record<string, string> = { bronze: '#CD7F32', silver: '#A8A9AD', gold: '#FFD700', platinum: '#E5E4E2', diamond: '#B9F2FF' };
const TIER_IMAGES: Record<string, string> = { bronze: '/tiers/Bronze_tier.png', silver: '/tiers/Silver_tier.png', gold: '/tiers/Gold_tier.png', platinum: '/tiers/Platinum_tier.png', diamond: '/tiers/Diamond_tier.png' };

export default function ForgeDashboard() {
  const [statut, setStatut] = useState<MemberStatus | null>(null);
  const [soumissions, setSoumissions] = useState<Soumission[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyingBadge, setVerifyingBadge] = useState(false);
  const [badgeMsg, setBadgeMsg] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinForm, setJoinForm] = useState({ url_site: '', niche: '' });
  // Profil de marque NOXEL : le site de l'entreprise proposé à l'adhésion (un clic, jamais automatique)
  const marque = useNoxelBrand(API_BASE);
  const profil = marque.status === 'ready' ? entrepriseActive(marque.companies) : null;
  const siteProfil = profil && profil.sharing?.forge !== false && profil.domains[0] ? `https://${profil.domains[0]}` : '';
  const [nicheAutre, setNicheAutre] = useState('');
  const estFr = (navigator.language || 'en').toLowerCase().startsWith('fr');
  const [joinError, setJoinError] = useState('');
  const [verifyingDomain, setVerifyingDomain] = useState(false);
  const [domainMsg, setDomainMsg] = useState('');

  useEffect(() => { fetchDashboard(); }, []);

  async function fetchDashboard() {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([
        fetch(`${API_BASE}/api/forge/members/status`, { credentials: 'include' }),
        fetch(`${API_BASE}/api/forge/submissions`, { credentials: 'include' }),
      ]);
      if (s.ok) setStatut(await s.json());
      if (r.ok) setSoumissions((await r.json()).soumissions ?? []);
    } catch { /* API unreachable: the page shows its empty state */ }
    finally { setLoading(false); }
  }

  async function verifierBadge() {
    setVerifyingBadge(true); setBadgeMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/forge/badges/verify`, { method: 'POST', credentials: 'include' });
      const data = await res.json();
      setBadgeMsg(data.message);
      fetchDashboard();
    } catch { setBadgeMsg('Verification error.'); }
    finally { setVerifyingBadge(false); }
  }

  async function gererAbonnement() {
    // Stripe customer portal: cancel, change plan, card, invoices
    const res = await fetch(`${API_BASE}/api/forge/stripe/portal`, { method: 'POST', credentials: 'include' });
    const d = await res.json().catch(() => ({}));
    if (d.url) window.location.assign(d.url);
    else alert(d.error || 'Error. Please try again.');
  }

  async function verifierDomaine() {
    setVerifyingDomain(true); setDomainMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/forge/members/domain/verify`, { method: 'POST', credentials: 'include' });
      const d = await res.json().catch(() => ({}));
      if (d.verifie) { setDomainMsg('Domain verified ✓'); await fetchDashboard(); }
      else setDomainMsg(d.error || `Not found yet: ${d.raison ?? 'add one of the three proofs, then try again'}`);
    } catch { setDomainMsg('Error. Please try again.'); }
    finally { setVerifyingDomain(false); }
  }

  async function handleJoin() {
    if (!joinForm.url_site) { setJoinError('Site URL is required.'); return; }
    if (joinForm.niche === 'Other' && !nicheAutre.trim()) { setJoinError(estFr ? 'Précise ta niche (champ « Autre »).' : 'Please specify your niche ("Other" field).'); return; }
    setJoining(true); setJoinError('');
    try {
      const res = await fetch(`${API_BASE}/api/forge/members/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...joinForm, niche: joinForm.niche === 'Other' ? `Other: ${nicheAutre.trim().slice(0, 60)}` : joinForm.niche }),
      });
      const data = await res.json();
      if (!res.ok) { setJoinError(data.error || 'Registration failed.'); return; }
      fetchDashboard();
    } catch { setJoinError('Server error. Please try again.'); }
    finally { setJoining(false); }
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 14 }}>
      Loading dashboard...
    </div>
  );

  if (!statut?.membre) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, padding: 24 }}>
      <div style={{ fontSize: 48 }}>⚒️</div>
      <h2 style={{ fontWeight: 900, fontSize: 20, textAlign: 'center' }}>You are not yet a member of NOXEL FORGE</h2>
      <div className="nx-card" style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 12 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 800, marginBottom: 6, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Your site URL</label>
          <input type="url" placeholder="https://yoursite.com" value={joinForm.url_site}
            onChange={(e) => setJoinForm({ ...joinForm, url_site: e.target.value })}
            style={{ width: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '11px 14px', color: 'var(--text)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
          {siteProfil && !joinForm.url_site && (
            <button type="button" onClick={() => setJoinForm({ ...joinForm, url_site: siteProfil })}
              style={{ marginTop: 6, background: 'none', border: 'none', color: '#c9a3fb', textDecoration: 'underline', cursor: 'pointer', fontSize: 12, padding: 0 }}>
              {brandLang() === 'fr' ? `Utiliser ${siteProfil.replace('https://', '')} (profil de marque NOXEL)` : `Use ${siteProfil.replace('https://', '')} (NOXEL brand profile)`}
            </button>
          )}
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 800, marginBottom: 6, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Niche</label>
          <select value={joinForm.niche} onChange={(e) => setJoinForm({ ...joinForm, niche: e.target.value })} className="forge-niche-select"
            style={{ width: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '11px 14px', color: joinForm.niche ? 'var(--text)' : 'var(--soft)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}>
            <option value="">Select a niche</option>
            {['SEO','Marketing','AI','E-commerce','Web Dev','Business','Design','Finance','Health','Education','Other'].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <style>{`
            .forge-niche-select option { background-color: #07090f; color: #3ddc84; }
            .forge-niche-select option:hover, .forge-niche-select option:focus, .forge-niche-select option:checked {
              background-color: #07090f; background: linear-gradient(#a855f7, #a855f7); color: #a855f7;
            }
          `}</style>
          {joinForm.niche === 'Other' && (
            <div style={{ marginTop: 10 }}>
              <input value={nicheAutre} onChange={(e) => setNicheAutre(e.target.value)} maxLength={60}
                placeholder={estFr ? 'Précise ta niche (ex. : rénovation, tourisme…)' : 'Specify your niche (e.g. renovation, tourism…)'}
                style={{ width: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '11px 14px', color: 'var(--text)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6, lineHeight: 1.5 }}>
                ⚠ {estFr ? 'Certains sites sont refusés quelle que soit leur niche (contenu sexuel, violence, vente d’armes, drogues, jeux d’argent, haine, arnaques…).' : 'Some sites are refused whatever their niche (sexual content, violence, weapons sales, drugs, gambling, hate, scams…).'}{' '}
                <a href="/forge/guidelines" target="_blank" rel="noopener" style={{ color: 'var(--g)' }}>{estFr ? 'Règles du réseau' : 'Network guidelines'} →</a>
              </div>
            </div>
          )}
        </div>
        {joinError && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{joinError}</div>}
        <HudButton action="continue" compact label="Join Forge" busy={joining} busyLabel="Joining..." onClick={handleJoin} />
      </div>
    </div>
  );

  const { trust_score, points, badge, flux_actuel, etapes_manquantes, rappels } = statut;
  const tier = trust_score?.tier_forge ?? 'bronze';
  const awaitingVerification = trustScoreAwaitingVerification(trust_score);
  const showScore = TRUST_SCORE_SERVER_COMPUTED && !awaitingVerification;
  const tierColor = TIER_COLORS[tier];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', overflowY: 'auto' }}>
      <ForgeTopbar active="dashboard" />

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 32px 80px' }}>

        <div className="nx-page-header" style={{ marginBottom: 20, justifyContent: 'space-between' }}>
          <h1 className="nx-page-title">Dashboard</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {statut.membre.tier_abonnement !== 'bronze' && <HudButton action="continue" compact label="Manage subscription" onClick={gererAbonnement} />}
            <HudRouterLink to="/forge/submit" action="new-project" compact label="Submit" />
          </div>
        </div>

        {statut.domaine_verification && !statut.domaine_verification.verifie && (
          <div className="nx-card" style={{ marginBottom: 24, borderColor: 'rgba(168,85,247,0.35)', background: 'rgba(168,85,247,0.06)' }}>
            <div style={{ fontWeight: 800, marginBottom: 6, fontSize: 14 }}>🔐 Prove you own {statut.domaine_verification.domaine}</div>
            <div style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 12 }}>
              Your site appears in Forge (matchmaking, directory, public Trust Score, exchanges) once its ownership is proven. Use any one of these:
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>1. Add this tag inside the &lt;head&gt; of your home page</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 10, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.meta}</code>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>2. Or publish a file at {statut.domaine_verification.instructions.fichier.url} containing</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 10, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.fichier.contenu}</code>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>3. Or add a DNS TXT record on {statut.domaine_verification.instructions.dns.nom}</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 12, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.dns.valeur}</code>
            <HudButton action="ok" compact label="Verify now" busy={verifyingDomain} busyLabel="Checking..." onClick={verifierDomaine} />
            {domainMsg && <div role="status" style={{ marginTop: 10, fontSize: 12, color: 'var(--muted)' }}>{domainMsg}</div>}
          </div>
        )}

        {etapes_manquantes?.length > 0 && (
          <div className="nx-card" style={{ marginBottom: 24, borderColor: 'rgba(255,183,77,0.3)', background: 'rgba(255,183,77,0.06)' }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: 'var(--warn)', fontSize: 13 }}>⚠️ Actions required to unlock submission</div>
            {etapes_manquantes.map((e: string) => <div key={e} style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 4 }}>→ {e}</div>)}
          </div>
        )}

        {rappels && rappels.length > 0 && (
          <div className="nx-card" style={{ marginBottom: 24 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: 'var(--muted)', fontSize: 13 }}>💡 Recommended (not required to submit)</div>
            {rappels.map((r: string) => <div key={r} style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 4 }}>→ {r}</div>)}
          </div>
        )}

        <div className="nx-grid nx-grid--4" style={{ marginBottom: 24 }}>
          <div className="nx-card" style={{ borderColor: `${tierColor}44` }}>
            <div className="nx-kicker" style={{ marginBottom: 8 }}>Trust Score</div>
            {showScore ? (
              <>
                <div style={{ fontSize: 40, fontWeight: 900, color: tierColor, lineHeight: 1 }}>{trust_score?.score ?? 0}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>/100</div>
                <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, background: `${tierColor}22`, borderRadius: 20, padding: '3px 10px' }}>
                  <img src={TIER_IMAGES[tier] || TIER_IMAGES.bronze} alt={tier} style={{ width: 14, height: 14, verticalAlign: 'middle' }} />
                  <span style={{ color: tierColor, fontWeight: 800, fontSize: 11, textTransform: 'uppercase' }}>{tier}</span>
                </div>
              </>
            ) : (
              <>
                <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--muted)', lineHeight: 1.2 }}>{TRUST_SCORE_SERVER_COMPUTED ? TRUST_SCORE_VERIFYING_LABEL : TRUST_SCORE_PENDING_LABEL}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>{TRUST_SCORE_SERVER_COMPUTED ? TRUST_SCORE_VERIFYING_MESSAGE : TRUST_SCORE_PENDING_MESSAGE}</div>
              </>
            )}
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>Forge Points</div>
            <div style={{ fontSize: 40, fontWeight: 900, color: 'var(--g)', lineHeight: 1 }}>{points?.solde ?? 0}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>pts available</div>
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--soft)' }}>Total earned: {points?.total_gagne ?? 0} pts</div>
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>Submission flow</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: flux_actuel === 'auto_share' ? 'var(--ok)' : flux_actuel === 'alfred' ? 'var(--p)' : 'var(--danger)', lineHeight: 1 }}>
              {flux_actuel === 'auto_share' ? '⚡ Auto' : flux_actuel === 'alfred' ? '🤵 Alfred' : '🔒 Locked'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
              {flux_actuel === 'auto_share' ? 'Instant publication' : flux_actuel === 'alfred' ? 'Alfred filtering active' : 'Complete the steps above'}
            </div>
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>NOXEL Badge</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: badge?.statut === 'verifie' ? 'var(--ok)' : badge?.statut === 'grace' ? 'var(--warn)' : 'var(--danger)', lineHeight: 1 }}>
              {badge?.statut === 'verifie' ? '✅ Verified' : badge?.statut === 'grace' ? '⚠️ Grace' : '❌ Missing'}
            </div>
            <HudButton action="ok" compact label="Verify badge" busy={verifyingBadge} busyLabel="Checking..." onClick={verifierBadge} style={{ marginTop: 10 }} />
            {badgeMsg && <div style={{ marginTop: 6, fontSize: 11, color: 'var(--muted)' }}>{badgeMsg}</div>}
          </div>
        </div>

        {showScore && trust_score && (
          <div className="nx-card" style={{ marginBottom: 24 }}>
            <div className="nx-kicker" style={{ marginBottom: 16 }}>Trust Score Forge™ — Detail</div>
            <div className="nx-grid nx-grid--3">
              {[
                { label: 'Technical',  val: trust_score.signal_technique,  max: 25 },
                { label: 'Authority',  val: trust_score.signal_autorite,   max: 25 },
                { label: 'Spam',       val: trust_score.signal_spam,       max: 20 },
                { label: 'Content',    val: trust_score.signal_contenu,    max: 15 },
                { label: 'Age',        val: trust_score.signal_anciennete, max: 10 },
                { label: 'Frequency',  val: trust_score.signal_frequence,  max: 5  },
              ].map(({ label, val, max }) => (
                <div key={label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12 }}>
                    <span style={{ color: 'var(--muted)' }}>{label}</span>
                    <span style={{ color: 'var(--text)', fontWeight: 700 }}>{val ?? '—'}/{max}</span>
                  </div>
                  <div style={{ background: 'var(--surface2)', borderRadius: 4, height: 5 }}>
                    <div style={{ background: tierColor, borderRadius: 4, height: 5, width: `${((val ?? 0)/max)*100}%`, transition: 'width 0.6s ease' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <MySites />

        <ExchangesPanel />

        <div className="nx-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div className="nx-kicker">My submissions</div>
            <Link to="/forge/submit" style={{ fontSize: 12, color: 'var(--g)', fontWeight: 700 }}>+ New →</Link>
          </div>
          {soumissions.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '32px 0', fontSize: 13 }}>
              No submissions yet. <Link to="/forge/submit" style={{ color: 'var(--g)' }}>Submit your first site →</Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {soumissions.map((s) => (
                <div key={s.id} style={{ background: 'var(--surface)', borderRadius: 10, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, border: '1px solid var(--border)' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{s.titre}</div>
                    <a href={s.url_soumise} target="_blank" rel="noopener" style={{ color: 'var(--g)', fontSize: 11 }}>{s.url_soumise}</a>
                    {s.statut === 'rejete' && s.alfred_raison && (
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6, maxWidth: 640 }}>🤵 Alfred : {s.alfred_raison}</div>
                    )}
                  </div>
                  <span style={{ background: s.statut === 'approuve' || s.statut === 'auto_share' ? 'var(--g-dim)' : s.statut === 'pending' ? 'rgba(255,183,77,0.12)' : 'rgba(255,92,122,0.12)', color: s.statut === 'approuve' || s.statut === 'auto_share' ? 'var(--ok)' : s.statut === 'pending' ? 'var(--warn)' : 'var(--danger)', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 800 }}>
                    {s.statut === 'auto_share' ? '⚡ Published' : s.statut === 'approuve' ? '✅ Approved' : s.statut === 'pending' ? '⏳ In review' : '❌ Rejected'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <AccessCodeRedeem expiresAt={statut.membre.tier_expires_at ?? null} onDone={fetchDashboard} />
      </div>
    </div>
  );
}

