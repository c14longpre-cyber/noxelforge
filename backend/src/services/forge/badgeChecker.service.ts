import { getSupabase } from '../../lib/supabaseClient';
import { must } from '../../lib/supabaseCheck';
import { fetchSur } from '../../lib/safeFetch';

// The member's own site is fetched through fetchSur (no private / internal address); tests replace it
export const badgeDeps = { fetch: fetchSur as typeof fetch };
export type BadgeStatut = 'verifie' | 'non_verifie' | 'grace' | 'suspendu';

export interface BadgeCheckResult {
  present: boolean;
  statut: BadgeStatut;
  message: string;
}

// noxelforge.com: the three NOXEL FORGE badges of /forge/badge (partner, verified, exchange) only link
// to noxelforge.com; without it a member who installed them was never detected (grace, then suspended).
// Same rule as Alfred's backlink check (alfred.forge.service.ts: noxelseo.com or noxelforge.com).
const BADGE_PATTERNS = [
  /noxelforge\.com/i,
  /noxelseo\.com/i,
  /noxel360\.com/i,
  /noxel-badge/i,
  /noxel_badge/i,
  /data-noxel/i,
  /noxel-verified/i,
];

/** The site address as the member typed it ("noxelseo.com") gets https:// so it can be fetched. */
export function urlAVerifier(urlSite: string): string {
  const s = String(urlSite ?? '').trim();
  return /^https?:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`;
}

export async function verifierBadgeSurSite(urlSite: string): Promise<boolean> {
  try {
    urlSite = urlAVerifier(urlSite);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const response = await badgeDeps.fetch(urlSite, {
      signal: controller.signal,
      headers: { 'User-Agent': 'NOXEL-Forge-BadgeVerifier/1.0 (+https://noxelseo.com/forge)' },
    });
    clearTimeout(timeout);
    if (!response.ok) return false;
    const html = await response.text();
    return BADGE_PATTERNS.some((p) => p.test(html));
  } catch { return false; }
}

export async function traiterVerificationBadge(userId: string, urlSite: string): Promise<BadgeCheckResult> {
  const supabase = getSupabase();
  const badgePresent = await verifierBadgeSurSite(urlSite);
  const badgeActuel = must(await supabase.from('forge_badges').select('*').eq('user_id', userId).maybeSingle(), 'forge_badges select');
  const maintenant = new Date();
  const prochaineVerif = new Date();
  prochaineVerif.setDate(prochaineVerif.getDate() + 15);

  if (badgePresent) {
    must(await supabase.from('forge_badges').upsert({
      user_id: userId, url_site: urlSite, badge_present: true,
      derniere_verification: maintenant.toISOString(), prochaine_verification: prochaineVerif.toISOString(),
      grace_expire_at: null, tentatives_echec: 0, statut: 'verifie', updated_at: maintenant.toISOString(),
    }, { onConflict: 'user_id' }), 'forge_badges upsert');
    must(await supabase.from('forge_members').update({ badge_installe: true, updated_at: maintenant.toISOString() }).eq('user_id', userId), 'forge_members update');
    if (badgeActuel?.statut === 'suspendu') {
      // Badge back on a suspended account: same reactivation as reactiverMembre, otherwise the
      // cron left forge_members.statut at 'suspendu' while forge_badges said 'verifie'.
      must(await supabase.from('forge_members').update({ statut: 'actif', updated_at: maintenant.toISOString() }).eq('user_id', userId), 'forge_members reactivate');
      must(await supabase.from('forge_submissions').update({ backlink_noxel_actif: true, updated_at: maintenant.toISOString() }).eq('user_id', userId).eq('statut', 'approuve'), 'forge_submissions reactivate');
      return { present: true, statut: 'verifie', message: 'Badge réinstallé. Compte Forge réactivé! 🔥' };
    }
    return { present: true, statut: 'verifie', message: 'Badge NOXEL détecté et vérifié.' };
  }

  const tentativesEchec = (badgeActuel?.tentatives_echec ?? 0) + 1;
  const statutActuel: BadgeStatut = badgeActuel?.statut ?? 'non_verifie';

  if (statutActuel === 'verifie' || statutActuel === 'non_verifie') {
    const graceExpire = new Date();
    graceExpire.setDate(graceExpire.getDate() + 7);
    must(await supabase.from('forge_badges').upsert({
      user_id: userId, url_site: urlSite, badge_present: false,
      derniere_verification: maintenant.toISOString(), prochaine_verification: prochaineVerif.toISOString(),
      grace_expire_at: graceExpire.toISOString(), tentatives_echec: tentativesEchec, statut: 'grace', updated_at: maintenant.toISOString(),
    }, { onConflict: 'user_id' }), 'forge_badges upsert');
    return { present: false, statut: 'grace', message: `Badge non détecté. Tu as 7 jours pour le réinstaller.` };
  }

  if (statutActuel === 'grace') {
    const graceExpire = badgeActuel?.grace_expire_at ? new Date(badgeActuel.grace_expire_at) : new Date();
    if (maintenant > graceExpire) {
      must(await supabase.from('forge_badges').upsert({
        user_id: userId, url_site: urlSite, badge_present: false,
        derniere_verification: maintenant.toISOString(), prochaine_verification: prochaineVerif.toISOString(),
        tentatives_echec: tentativesEchec, statut: 'suspendu', updated_at: maintenant.toISOString(),
      }, { onConflict: 'user_id' }), 'forge_badges upsert');
      must(await supabase.from('forge_members').update({ badge_installe: false, statut: 'suspendu', updated_at: maintenant.toISOString() }).eq('user_id', userId), 'forge_members update');
      must(await supabase.from('forge_submissions').update({ backlink_noxel_actif: false, updated_at: maintenant.toISOString() }).eq('user_id', userId).eq('backlink_noxel_actif', true), 'forge_submissions update');
      return { present: false, statut: 'suspendu', message: 'Compte Forge suspendu — badge non réinstallé dans les délais.' };
    }
    return { present: false, statut: 'grace', message: `Badge toujours absent. Période de grâce expire le ${graceExpire.toLocaleDateString('fr-CA')}.` };
  }

  return { present: false, statut: 'suspendu', message: 'Compte suspendu. Réinstalle le badge et contacte le support.' };
}

export async function reactiverMembre(userId: string, urlSite: string): Promise<BadgeCheckResult> {
  const supabase = getSupabase();
  const badgePresent = await verifierBadgeSurSite(urlSite);
  if (!badgePresent) return { present: false, statut: 'suspendu', message: 'Badge toujours non détecté. Vérifie l\'installation.' };
  const maintenant = new Date();
  must(await supabase.from('forge_badges').update({ badge_present: true, derniere_verification: maintenant.toISOString(), grace_expire_at: null, tentatives_echec: 0, statut: 'verifie', updated_at: maintenant.toISOString() }).eq('user_id', userId), 'forge_badges update');
  must(await supabase.from('forge_members').update({ badge_installe: true, statut: 'actif', updated_at: maintenant.toISOString() }).eq('user_id', userId), 'forge_members update');
  must(await supabase.from('forge_submissions').update({ backlink_noxel_actif: true, updated_at: maintenant.toISOString() }).eq('user_id', userId).eq('statut', 'approuve'), 'forge_submissions update');
  return { present: true, statut: 'verifie', message: 'Badge réinstallé. Compte Forge réactivé! 🔥' };
}
