import { recupererTexte } from './http';
import type { FetchFn, SignalCollecte } from './types';

// Domain age from RDAP (structured registry data, no raw WHOIS). rdap.org redirects to the
// registry that serves the TLD. Value: age in years, from the "registration" event.
export const RDAP_BASE = 'https://rdap.org/domain/';
const AN_MS = 365.25 * 24 * 60 * 60 * 1000;

// Hosting platforms: a site at <name>.blogspot.com is not as old as blogspot.com. Its age is the date of its first
// Internet Archive capture (Wayback), never the platform's registration date (Dec 5, 2026: a 2026 blog showed 26 years).
export const PLATEFORMES = [
  'blogspot.com', 'wordpress.com', 'wixsite.com', 'weebly.com', 'tumblr.com', 'substack.com', 'medium.com',
  'myshopify.com', 'squarespace.com', 'webflow.io', 'github.io', 'gitlab.io', 'netlify.app', 'vercel.app',
  'pages.dev', 'carrd.co', 'godaddysites.com', 'jimdosite.com', 'site123.me', 'business.site', 'hubspotpagebuilder.com',
];
export function plateformeDe(domaine: string): string | null {
  const d = domaine.toLowerCase();
  return PLATEFORMES.find((p) => d.endsWith(`.${p}`)) ?? null;
}
export const WAYBACK_API = 'https://archive.org/wayback/available?timestamp=19960101&url=';

// Date of the first Wayback capture ("20190314083000" -> Date), from the closest snapshot to 1996
export function datePremiereCapture(json: any): Date | null {
  const ts = String(json?.archived_snapshots?.closest?.timestamp ?? '');
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(ts);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(t) ? null : new Date(t);
}

// "blog.exemple.ca" -> ["blog.exemple.ca", "exemple.ca"]: RDAP only knows the registered domain
export function candidatsRdap(domaine: string): string[] {
  const labels = domaine.split('.');
  const out: string[] = [];
  for (let i = 0; i <= labels.length - 2; i++) out.push(labels.slice(i).join('.'));
  return out;
}

export function dateEnregistrement(rdap: any): Date | null {
  const events: any[] = Array.isArray(rdap?.events) ? rdap.events : [];
  const ev = events.find((e) => String(e?.eventAction).toLowerCase() === 'registration');
  const t = ev ? Date.parse(ev.eventDate) : NaN;
  return Number.isNaN(t) ? null : new Date(t);
}

export async function collecterAgeDomaine(
  domaine: string, { fetchImpl = fetch, now = () => new Date() }: { fetchImpl?: FetchFn; now?: () => Date } = {},
): Promise<SignalCollecte> {
  const collecte_at = now().toISOString();
  const echec = (raison: string): SignalCollecte => ({ valeur: null, source: 'rdap', collecte_at, raison });

  const plateforme = plateformeDe(domaine);
  if (plateforme) {
    const raison = `Site hébergé sur ${plateforme} : son âge vient de sa première archive (Internet Archive), pas du domaine de la plateforme`;
    const r = await recupererTexte(WAYBACK_API + encodeURIComponent(domaine), fetchImpl, { Accept: 'application/json' });
    if (!r.ok) return { valeur: null, source: 'wayback', collecte_at, raison: `${raison} ; archive ${r.raison}` };
    let json: any;
    try { json = JSON.parse(r.texte); } catch { return { valeur: null, source: 'wayback', collecte_at, raison: `${raison} ; réponse illisible` }; }
    const date = datePremiereCapture(json);
    if (!date) return { valeur: null, source: 'wayback', collecte_at, raison: `${raison} ; aucune archive trouvée` };
    const annees = Math.max(0, (now().getTime() - date.getTime()) / AN_MS);
    return { valeur: Math.round(annees * 100) / 100, source: 'wayback', collecte_at };
  }
  let derniereRaison = 'Domaine inconnu du registre RDAP';

  for (const candidat of candidatsRdap(domaine)) {
    const r = await recupererTexte(RDAP_BASE + encodeURIComponent(candidat), fetchImpl, { Accept: 'application/rdap+json' });
    if (!r.ok) {
      if (r.status === 404) continue; // subdomain unknown: try the parent domain
      derniereRaison = `RDAP ${r.raison}`;
      break;
    }
    let json: any;
    try { json = JSON.parse(r.texte); } catch { return echec('Réponse RDAP illisible'); }
    const date = dateEnregistrement(json);
    if (!date) return echec('Aucune date d\'enregistrement dans la réponse RDAP');
    const annees = Math.max(0, (now().getTime() - date.getTime()) / AN_MS);
    return { valeur: Math.round(annees * 100) / 100, source: 'rdap', collecte_at };
  }
  return echec(derniereRaison);
}
