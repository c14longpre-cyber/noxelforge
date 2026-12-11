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
import { useForgeT } from '../../hooks/useForgeT';
import { entrepriseActive, useNoxelBrand, brandLang } from '../../components/brand/noxelBrandClient';
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const TIER_COLORS: Record<string, string> = { bronze: '#CD7F32', silver: '#A8A9AD', gold: '#FFD700', platinum: '#E5E4E2', diamond: '#B9F2FF' };
const TIER_IMAGES: Record<string, string> = { bronze: '/tiers/Bronze_tier.png', silver: '/tiers/Silver_tier.png', gold: '/tiers/Gold_tier.png', platinum: '/tiers/Platinum_tier.png', diamond: '/tiers/Diamond_tier.png' };

export default function ForgeDashboard() {
  const { lang } = useForgeT();
  const fr = lang === 'fr';
  const tr = (en: string, f: string) => (fr ? f : en);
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
  const estFr = fr;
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
    } catch { setBadgeMsg(tr('Verification error.', 'Erreur de vérification.')); }
    finally { setVerifyingBadge(false); }
  }

  async function gererAbonnement() {
    // Stripe customer portal: cancel, change plan, card, invoices
    const res = await fetch(`${API_BASE}/api/forge/stripe/portal`, { method: 'POST', credentials: 'include' });
    const d = await res.json().catch(() => ({}));
    if (d.url) window.location.assign(d.url);
    else alert(d.error || tr('Error. Please try again.', 'Erreur. Réessayez.'));
  }

  async function verifierDomaine() {
    setVerifyingDomain(true); setDomainMsg('');
    try {
      const res = await fetch(`${API_BASE}/api/forge/members/domain/verify`, { method: 'POST', credentials: 'include' });
      const d = await res.json().catch(() => ({}));
      if (d.verifie) { setDomainMsg(tr('Domain verified ✓', 'Domaine vérifié ✓')); await fetchDashboard(); }
      else setDomainMsg(d.error || (fr ? `Pas encore trouvé : ${d.raison ?? 'ajoutez une des trois preuves, puis réessayez'}` : `Not found yet: ${d.raison ?? 'add one of the three proofs, then try again'}`));
    } catch { setDomainMsg(tr('Error. Please try again.', 'Erreur. Réessayez.')); }
    finally { setVerifyingDomain(false); }
  }

  async function handleJoin() {
    if (!joinForm.url_site) { setJoinError(tr('Site URL is required.', "L'adresse du site est obligatoire.")); return; }
    if (joinForm.niche === 'Other' && !nicheAutre.trim()) { setJoinError(estFr ? 'Précisez votre niche (champ « Autre »).' : 'Please specify your niche ("Other" field).'); return; }
    setJoining(true); setJoinError('');
    try {
      const res = await fetch(`${API_BASE}/api/forge/members/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...joinForm, niche: joinForm.niche === 'Other' ? `Other: ${nicheAutre.trim().slice(0, 60)}` : joinForm.niche }),
      });
      const data = await res.json();
      if (!res.ok) { setJoinError(data.error || tr('Registration failed.', "L'inscription n'a pas fonctionné.")); return; }
      fetchDashboard();
    } catch { setJoinError(tr('Server error. Please try again.', 'Erreur du serveur. Réessayez.')); }
    finally { setJoining(false); }
  }

  if (loading) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 14 }}>
      {tr("Loading dashboard...", "Chargement du tableau de bord…")}
    </div>
  );

  if (!statut?.membre) return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16, padding: 24 }}>
      <div style={{ fontSize: 48 }}>⚒️</div>
      <h2 style={{ fontWeight: 900, fontSize: 20, textAlign: 'center' }}>{tr("You are not yet a member of NOXEL FORGE", "Vous n'êtes pas encore membre de NOXEL FORGE")}</h2>
      <div className="nx-card" style={{ width: '100%', maxWidth: 420, display: 'grid', gap: 12 }}>
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 800, marginBottom: 6, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{tr("Your site URL", "Adresse de votre site")}</label>
          <input type="url" placeholder={tr("https://yoursite.com", "https://votresite.com")} value={joinForm.url_site}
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
            <option value="">{tr("Select a niche", "Choisissez une niche")}</option>
            {['SEO','Marketing','AI','E-commerce','Web Dev','Business','Design','Finance','Health','Education','Other'].map(n => <option key={n} value={n}>{fr ? (({ Marketing: 'Marketing', AI: 'IA', 'E-commerce': 'Commerce en ligne', 'Web Dev': 'Développement Web', Business: 'Affaires', Design: 'Design', Finance: 'Finance', Health: 'Santé', Education: 'Éducation', Other: 'Autre' } as Record<string, string>)[n] ?? n) : n}</option>)}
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
                placeholder={estFr ? 'Précisez votre niche (ex. : rénovation, tourisme…)' : 'Specify your niche (e.g. renovation, tourism…)'}
                style={{ width: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r)', padding: '11px 14px', color: 'var(--text)', fontSize: 14, outline: 'none', boxSizing: 'border-box' }} />
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6, lineHeight: 1.5 }}>
                ⚠ {estFr ? 'Certains sites sont refusés quelle que soit leur niche (contenu sexuel, violence, vente d’armes, drogues, jeux d’argent, haine, arnaques…).' : 'Some sites are refused whatever their niche (sexual content, violence, weapons sales, drugs, gambling, hate, scams…).'}{' '}
                <a href="/forge/guidelines" target="_blank" rel="noopener" style={{ color: 'var(--g)' }}>{estFr ? 'Règles du réseau' : 'Network guidelines'} →</a>
              </div>
            </div>
          )}
        </div>
        {joinError && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{joinError}</div>}
        <HudButton action="continue" compact label={tr('Join Forge', 'Rejoindre FORGE')} busy={joining} busyLabel={tr('Joining...', 'Inscription…')} onClick={handleJoin} />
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
          <h1 className="nx-page-title">{tr("Dashboard", "Tableau de bord")}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {statut.membre.tier_abonnement !== 'bronze' && <HudButton action="continue" compact label={tr('Manage subscription', "Gérer l'abonnement")} onClick={gererAbonnement} />}
            <HudRouterLink to="/forge/submit" action="new-project" compact label={tr('Submit', 'Soumettre')} />
          </div>
        </div>

        {statut.domaine_verification && !statut.domaine_verification.verifie && (
          <div className="nx-card" style={{ marginBottom: 24, borderColor: 'rgba(168,85,247,0.35)', background: 'rgba(168,85,247,0.06)' }}>
            <div style={{ fontWeight: 800, marginBottom: 6, fontSize: 14 }}>🔐 {tr('Prove you own', 'Prouvez que vous possédez')} {statut.domaine_verification.domaine}</div>
            <div style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 12 }}>
              {tr("Your site appears in Forge (matchmaking, directory, public Trust Score, exchanges) once its ownership is proven. Use any one of these:", "Votre site apparaît dans FORGE (jumelage, répertoire, Trust Score public, échanges) une fois sa propriété prouvée. Utilisez l'une de ces méthodes :")}
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{tr("1. Add this tag inside the &lt;head&gt; of your home page", "1. Ajoutez cette balise dans le &lt;head&gt; de votre page d'accueil")}</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 10, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.meta}</code>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{tr('2. Or publish a file at', '2. Ou publiez un fichier à')} {statut.domaine_verification.instructions.fichier.url} {tr('containing', 'contenant')}</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 10, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.fichier.contenu}</code>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>{tr('3. Or add a DNS TXT record on', '3. Ou ajoutez un enregistrement DNS TXT sur')} {statut.domaine_verification.instructions.dns.nom}</div>
            <code style={{ display: 'block', fontSize: 12, padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.05)', marginBottom: 12, wordBreak: 'break-all' }}>{statut.domaine_verification.instructions.dns.valeur}</code>
            <HudButton action="ok" compact label={tr('Verify now', 'Vérifier maintenant')} busy={verifyingDomain} busyLabel={tr('Checking...', 'Vérification…')} onClick={verifierDomaine} />
            {domainMsg && <div role="status" style={{ marginTop: 10, fontSize: 12, color: 'var(--muted)' }}>{domainMsg}</div>}
          </div>
        )}

        {etapes_manquantes?.length > 0 && (
          <div className="nx-card" style={{ marginBottom: 24, borderColor: 'rgba(255,183,77,0.3)', background: 'rgba(255,183,77,0.06)' }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: 'var(--warn)', fontSize: 13 }}>{tr("⚠️ Actions required to unlock submission", "⚠️ Étapes requises pour pouvoir soumettre")}</div>
            {etapes_manquantes.map((e: string) => <div key={e} style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 4 }}>→ {e}</div>)}
          </div>
        )}

        {rappels && rappels.length > 0 && (
          <div className="nx-card" style={{ marginBottom: 24 }}>
            <div style={{ fontWeight: 800, marginBottom: 10, color: 'var(--muted)', fontSize: 13 }}>{tr("💡 Recommended (not required to submit)", "💡 Recommandé (pas obligatoire pour soumettre)")}</div>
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
                <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--muted)', lineHeight: 1.2 }}>{TRUST_SCORE_SERVER_COMPUTED ? tr(TRUST_SCORE_VERIFYING_LABEL, 'En attente de vérification') : tr(TRUST_SCORE_PENDING_LABEL, 'En cours de calcul')}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>{TRUST_SCORE_SERVER_COMPUTED ? tr(TRUST_SCORE_VERIFYING_MESSAGE, 'NOXEL vérifie vos signaux d\'autorité et de pourriel.') : tr(TRUST_SCORE_PENDING_MESSAGE, 'NOXEL calcule votre Trust Score.')}</div>
              </>
            )}
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>{tr("Forge Points", "Points Forge")}</div>
            <div style={{ fontSize: 40, fontWeight: 900, color: 'var(--g)', lineHeight: 1 }}>{points?.solde ?? 0}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{tr("pts available", "pts disponibles")}</div>
            <div style={{ marginTop: 10, fontSize: 11, color: 'var(--soft)' }}>{tr('Total earned:', 'Total gagné :')} {points?.total_gagne ?? 0} pts</div>
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>{tr("Submission flow", "Mode de publication")}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: flux_actuel === 'auto_share' ? 'var(--ok)' : flux_actuel === 'alfred' ? 'var(--p)' : 'var(--danger)', lineHeight: 1 }}>
              {flux_actuel === 'auto_share' ? '⚡ Auto' : flux_actuel === 'alfred' ? '🤵 Alfred' : tr('🔒 Locked', '🔒 Verrouillé')}
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 8 }}>
              {flux_actuel === 'auto_share' ? tr('Instant publication', 'Publication immédiate') : flux_actuel === 'alfred' ? tr('Alfred filtering active', 'Filtrage par Alfred actif') : tr('Complete the steps above', 'Faites les étapes ci-dessus')}
            </div>
          </div>

          <div className="nx-card">
            <div className="nx-kicker" style={{ marginBottom: 8 }}>{tr("NOXEL Badge", "Badge NOXEL")}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: badge?.statut === 'verifie' ? 'var(--ok)' : badge?.statut === 'grace' ? 'var(--warn)' : 'var(--danger)', lineHeight: 1 }}>
              {badge?.statut === 'verifie' ? tr('✅ Verified', '✅ Vérifié') : badge?.statut === 'grace' ? tr('⚠️ Grace', '⚠️ Délai de grâce') : tr('❌ Missing', '❌ Absent')}
            </div>
            <HudButton action="ok" compact label={tr('Verify badge', 'Vérifier le badge')} busy={verifyingBadge} busyLabel={tr('Checking...', 'Vérification…')} onClick={verifierBadge} style={{ marginTop: 10 }} />
            {badgeMsg && <div style={{ marginTop: 6, fontSize: 11, color: 'var(--muted)' }}>{badgeMsg}</div>}
          </div>
        </div>

        {showScore && trust_score && (
          <div className="nx-card" style={{ marginBottom: 24 }}>
            <div className="nx-kicker" style={{ marginBottom: 16 }}>{tr("Trust Score Forge™ — Detail", "Trust Score Forge™ — détail")}</div>
            <div className="nx-grid nx-grid--3">
              {[
                { label: tr('Technical', 'Technique'),  val: trust_score.signal_technique,  max: 25 },
                { label: tr('Authority', 'Autorité'),  val: trust_score.signal_autorite,   max: 25 },
                { label: tr('Spam', 'Pourriel'),       val: trust_score.signal_spam,       max: 20 },
                { label: tr('Content', 'Contenu'),    val: trust_score.signal_contenu,    max: 15 },
                { label: tr('Age', 'Âge'),        val: trust_score.signal_anciennete, max: 10 },
                { label: tr('Frequency', 'Fréquence'),  val: trust_score.signal_frequence,  max: 5  },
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
            <div className="nx-kicker">{tr("My submissions", "Mes soumissions")}</div>
            <Link to="/forge/submit" style={{ fontSize: 12, color: 'var(--g)', fontWeight: 700 }}>{tr("+ New →", "+ Nouvelle →")}</Link>
          </div>
          {soumissions.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '32px 0', fontSize: 13 }}>
              {tr('No submissions yet.', 'Aucune soumission pour l\'instant.')} <Link to="/forge/submit" style={{ color: 'var(--g)' }}>{tr("Submit your first site →", "Soumettre votre premier site →")}</Link>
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
                    {s.statut === 'auto_share' ? tr('⚡ Published', '⚡ Publiée') : s.statut === 'approuve' ? tr('✅ Approved', '✅ Approuvée') : s.statut === 'pending' ? tr('⏳ In review', '⏳ En révision') : tr('❌ Rejected', '❌ Refusée')}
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

