// NOXEL Brand 1.2.1 — Profil de marque commun aux modules NOXEL (SEO, FORGE, SPECTRA, MARKETING).
// Fichier copié À L'IDENTIQUE dans chaque backend (seo src/shared/, forge src/lib/, spectra src/account/,
// marketing src/lib/), comme noxelSso.ts : toute modification se fait partout, version incrémentée ici.
//
// Une entreprise (noxel_companies) + son kit de marque (noxel_brand_kits) + qui y a accès
// (noxel_company_members) + un journal commun (noxel_events). Tables du projet Supabase partagé
// (migration noxelseo backend/supabase/migration_2026-12-03_noxel_brand.sql, lancée à la main) : tant
// qu'elles n'existent pas, les routes répondent 503 `brand_disabled` et les modules font comme avant.
// Rien de financier dans le profil (budget, revenus, prix internes).
import { Router, raw, type Request, type Response, type NextFunction } from "express";
import type { SupabaseClient } from "@supabase/supabase-js";

export const NOXEL_BRAND_VERSION = "1.2.1"; // 1.2.1 : étiquettes internes retirées du rapport, rapport sur une page ; 1.0.1 : forfait NOXEL MARKETING compté ; 1.1 : rapport « État de la visibilité » ; 1.2 : images NOXEL SPECTRA
export type ModuleNoxel = "seo" | "forge" | "spectra" | "marketing" | "360";
export const MODULES_NOXEL: ModuleNoxel[] = ["seo", "forge", "spectra", "marketing", "360"];
export type Role = "owner" | "editor" | "viewer";
type Tier = "bronze" | "silver" | "gold" | "platinum" | "diamond";
const TIERS: Tier[] = ["bronze", "silver", "gold", "platinum", "diamond"];

/** Entreprises par compte selon le meilleur forfait du compte dans les modules (mêmes chiffres que les sites FORGE et les badges SEO). */
export const ENTREPRISES_PAR_FORFAIT: Record<Tier, number> = { bronze: 1, silver: 1, gold: 3, platinum: 10, diamond: 25 };
export const ROLES_COULEUR = ["primary", "secondary", "accent", "text", "background", "other"] as const;
export const ROLES_POLICE = ["heading", "body", "other"] as const;
export const VARIANTES_LOGO = ["color", "white", "black", "icon"] as const;
export const LOGO_MAX_OCTETS = 2 * 1024 * 1024;
export const BUCKET_LOGOS = "noxel-brand";

export type Couleur = { role: (typeof ROLES_COULEUR)[number]; hex: string; name?: string };
export type Police = { role: (typeof ROLES_POLICE)[number]; family: string };
export type Logo = { url: string; type: string };
export type Kit = { colors: Couleur[]; fonts: Police[]; logos: Partial<Record<(typeof VARIANTES_LOGO)[number], Logo>>; tagline: string; mission: string; swatches: { name: string; hex: string }[] };
export type Entreprise = {
  name: string; legal_name: string; domains: string[]; sector: string; region: string; address: string; languages: string[];
  offer: string; audience: string; tone: { use: string[]; avoid: string[] }; socials: string[]; contact_email: string;
  sharing: Record<ModuleNoxel, boolean>;
};

// ── Validation (pure, testée) ────────────────────────────────────────────────────────────────────
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
export function hexValide(v: unknown): string | null {
  let x = typeof v === "string" ? v.trim().replace(/^#/, "") : "";
  if (/^[0-9a-f]{3}$/i.test(x)) x = x.split("").map((c) => c + c).join("");
  return /^[0-9a-f]{6}$/i.test(x) ? "#" + x.toLowerCase() : null;
}
/** Domaine nu (sans www, sans chemin), ou null. Refuse les adresses IP et localhost. */
export function domaineDe(v: unknown): string | null {
  let s = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//.test(s)) s = "https://" + s;
  try {
    const h = new URL(s).hostname.replace(/^www\./, "").replace(/\.$/, "");
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) || /^\d+(\.\d+)+$/.test(h) || !/[a-z]/.test(h.split(".").pop()!)) return null;
    return h;
  } catch { return null; }
}
function urlHttps(v: unknown): string | null {
  const s = txt(v, 300);
  if (!s) return null;
  try { const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null; } catch { return null; }
}
const liste = (v: unknown, max: number, len: number) => (Array.isArray(v) ? v.map((x) => txt(x, len)).filter(Boolean) : []).slice(0, max);
const uniques = <T>(a: T[]) => [...new Set(a)];

export function nettoyerEntreprise(v: unknown): Entreprise {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const tone = (o.tone && typeof o.tone === "object" ? o.tone : {}) as Record<string, unknown>;
  const sh = (o.sharing && typeof o.sharing === "object" ? o.sharing : {}) as Record<string, unknown>;
  const courriel = txt(o.contact_email, 200);
  return {
    name: txt(o.name, 120),
    legal_name: txt(o.legal_name, 160),
    domains: uniques((Array.isArray(o.domains) ? o.domains : []).map(domaineDe).filter((d): d is string => !!d)).slice(0, 10),
    sector: txt(o.sector, 120),
    region: txt(o.region, 160),
    address: txt(o.address, 240),
    languages: uniques(liste(o.languages, 12, 40)),
    offer: txt(o.offer, 600),
    audience: txt(o.audience, 600),
    tone: { use: uniques(liste(tone.use, 20, 40)), avoid: uniques(liste(tone.avoid, 20, 40)) },
    socials: uniques((Array.isArray(o.socials) ? o.socials : []).map(urlHttps).filter((u): u is string => !!u)).slice(0, 12),
    contact_email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(courriel) ? courriel.toLowerCase() : "",
    sharing: Object.fromEntries(MODULES_NOXEL.map((m) => [m, sh[m] !== false])) as Record<ModuleNoxel, boolean>,
  };
}

export function nettoyerKit(v: unknown, logosActuels: Kit["logos"] = {}): Kit {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const colors = (Array.isArray(o.colors) ? o.colors : []).flatMap((c) => {
    const x = (c ?? {}) as Record<string, unknown>, hex = hexValide(x.hex);
    const role = (ROLES_COULEUR as readonly string[]).includes(String(x.role)) ? (x.role as Couleur["role"]) : "other";
    return hex ? [{ role, hex, ...(txt(x.name, 60) ? { name: txt(x.name, 60) } : {}) }] : [];
  }).slice(0, 16);
  const fonts = (Array.isArray(o.fonts) ? o.fonts : []).flatMap((f) => {
    const x = (f ?? {}) as Record<string, unknown>, family = txt(typeof x.family === "string" ? x.family.replace(/["';{}<>]/g, "") : "", 80);
    const role = (ROLES_POLICE as readonly string[]).includes(String(x.role)) ? (x.role as Police["role"]) : "other";
    return family ? [{ role, family }] : [];
  }).slice(0, 6);
  const swatches = (Array.isArray(o.swatches) ? o.swatches : []).flatMap((s) => {
    const x = (s ?? {}) as Record<string, unknown>, hex = hexValide(x.hex);
    return hex ? [{ name: txt(x.name, 60) || hex, hex }] : [];
  }).slice(0, 500);
  // Les logos ne s'écrivent que par la route d'envoi : un PUT ne peut que garder ou retirer une variante existante
  const demandes = (o.logos && typeof o.logos === "object" ? o.logos : {}) as Record<string, unknown>;
  const logos: Kit["logos"] = {};
  for (const k of VARIANTES_LOGO) if (logosActuels[k] && demandes[k] !== null) logos[k] = logosActuels[k];
  return { colors, fonts, logos, tagline: txt(o.tagline, 160), mission: txt(o.mission, 400), swatches };
}

export function meilleurForfait(tiers: unknown[]): Tier {
  let best = 0;
  for (const t of tiers) { const i = TIERS.indexOf(String(t ?? "").toLowerCase() as Tier); if (i > best) best = i; }
  return TIERS[best];
}

/** Type d'image d'après ses premiers octets (jamais d'après l'en-tête envoyé). */
export function typeImage(b: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/** Dernier événement de chaque (module, type) : ce que les autres modules savent de l'entreprise. */
export function resumeActivite<T extends { module: string; type: string; created_at: string }>(evts: T[]): T[] {
  const vus = new Set<string>(), out: T[] = [];
  for (const e of [...evts].sort((a, b) => b.created_at.localeCompare(a.created_at))) {
    const k = `${e.module}:${e.type}`;
    if (vus.has(k)) continue;
    vus.add(k); out.push(e);
  }
  return out;
}

// ── Rapport « État de la visibilité » (1.1) : page A4 imprimable, faite seulement de données mesurées ──────
export type DonneesRapport = {
  entreprise: { name: string; domains: string[]; sector: string; region: string; offer: string; tagline: string; colors: { hex: string; role: string; name?: string }[]; logo: string | null };
  seo: { domain: string; date: string; global: number | null; seo: number | null; performance: number | null; content: number | null; tech: number | null; critical: number; warning: number; top: { title: string; severity: string }[] } | null;
  forge: { domain: string; date: string | null; score: number | null; statut: string } | null;
  marketing: { domain: string | null; date: string; goal: string | null; done: number; total: number; channels: string[] } | null;
  spectra?: { count: number; saved: number; date: string } | null;  // images allégées pour ces domaines, 90 derniers jours
  genereLe: string;
};

/** Retire les étiquettes internes en tête d'un titre de problème (« [cwv] », « [tech] ») */
export const sansEtiquette = (t: string) => t.replace(/^(\s*\[[a-z0-9_-]{1,20}\]\s*)+/i, "").trim();
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const TXT_RAPPORT = {
  fr: {
    title: "État de la visibilité", kicker: "Rapport NOXEL", made: "Produit le", noDomain: "Aucun site inscrit dans le profil",
    seo: "Audit NOXEL SEO", forge: "Confiance NOXEL FORGE", mk: "Plan NOXEL MARKETING", brand: "Identité de marque", sp: "Images NOXEL SPECTRA",
    spLine: "{n} image(s) allégée(s) en 90 jours, {k} économisés", spLast: "dernière le", noneSp: "Aucune image allégée dans NOXEL SPECTRA pour ce site (depuis le lien « Optimiser dans NOXEL SPECTRA » d'un audit NOXEL SEO).",
    global: "Global", seoS: "SEO", perf: "Vitesse", content: "Contenu", tech: "Technique", crit: "problème(s) critique(s)", warn: "avertissement(s)", top: "Problèmes les plus importants",
    trust: "Trust Score", pending: "en attente de vérification", tasks: "tâches faites", channels: "Canaux", goal: "Objectif",
    none: "Pas encore de données.", noneSeo: "Aucun audit NOXEL SEO de ce site sous votre compte.", noneForge: "Ce site n'est pas encore membre de NOXEL FORGE.", noneMk: "Aucun plan NOXEL MARKETING pour ce site.",
    next: "Prochaines étapes", nSeo: "Lancer un audit complet dans NOXEL SEO (noxelseo.com/app).", nCrit: "Corriger les {n} problème(s) critique(s) de l'audit NOXEL SEO, puis relancer l'audit.",
    nForge: "Rejoindre NOXEL FORGE et prouver le domaine pour obtenir un Trust Score (noxelforge.com).", nMk: "Bâtir un plan marketing de 30 jours dans NOXEL MARKETING (noxelmarketing.com/app).",
    nMkGo: "Continuer le plan NOXEL MARKETING : {d} tâche(s) sur {t} faites.", nOk: "Tout est à jour : relancez un audit dans un mois pour mesurer les progrès.",
    note: "Chiffres mesurés par les modules NOXEL à la date indiquée ; aucune estimation. Un score peut varier d'un audit à l'autre.",
    goals: { calls: "Plus d'appels", sales: "Plus de ventes", appointments: "Plus de rendez-vous", awareness: "Se faire connaître", repeat: "Clients qui reviennent", reviews: "Plus d'avis", readers: "Plus de lecteurs" } as Record<string, string>,
    print: "Imprimer ou enregistrer en PDF",
    roles: { primary: "Principale", secondary: "Secondaire", accent: "Accent", text: "Texte", background: "Fond", other: "Autre" } as Record<string, string>,
  },
  en: {
    title: "Visibility status", kicker: "NOXEL report", made: "Generated on", noDomain: "No website in the profile",
    seo: "NOXEL SEO audit", forge: "NOXEL FORGE trust", mk: "NOXEL MARKETING plan", brand: "Brand identity", sp: "NOXEL SPECTRA images",
    spLine: "{n} image(s) lightened in 90 days, {k} saved", spLast: "last on", noneSp: "No image lightened in NOXEL SPECTRA for this website (from the \"Optimize in NOXEL SPECTRA\" link of a NOXEL SEO audit).",
    global: "Global", seoS: "SEO", perf: "Speed", content: "Content", tech: "Technical", crit: "critical problem(s)", warn: "warning(s)", top: "Main problems",
    trust: "Trust Score", pending: "awaiting verification", tasks: "tasks done", channels: "Channels", goal: "Goal",
    none: "No data yet.", noneSeo: "No NOXEL SEO audit of this website under your account.", noneForge: "This website is not a NOXEL FORGE member yet.", noneMk: "No NOXEL MARKETING plan for this website.",
    next: "Next steps", nSeo: "Run a full audit in NOXEL SEO (noxelseo.com/app).", nCrit: "Fix the {n} critical problem(s) of the NOXEL SEO audit, then run the audit again.",
    nForge: "Join NOXEL FORGE and prove the domain to get a Trust Score (noxelforge.com).", nMk: "Build a 30-day marketing plan in NOXEL MARKETING (noxelmarketing.com/app).",
    nMkGo: "Keep going with the NOXEL MARKETING plan: {d} of {t} tasks done.", nOk: "Everything is up to date: run an audit again in a month to measure progress.",
    note: "Figures measured by the NOXEL modules on the date shown; no estimates. A score can vary from one audit to the next.",
    goals: { calls: "More calls", sales: "More sales", appointments: "More appointments", awareness: "Get known", repeat: "Returning customers", reviews: "More reviews", readers: "More readers" } as Record<string, string>,
    print: "Print or save as PDF",
    roles: { primary: "Primary", secondary: "Secondary", accent: "Accent", text: "Text", background: "Background", other: "Other" } as Record<string, string>,
  },
};

/** Prochaines étapes, déduites seulement de ce qui manque ou de ce qui est mesuré */
export function prochainesEtapes(d: DonneesRapport, lang: "fr" | "en"): string[] {
  const t = TXT_RAPPORT[lang], out: string[] = [];
  if (!d.seo) out.push(t.nSeo);
  else if (d.seo.critical > 0) out.push(t.nCrit.replace("{n}", String(d.seo.critical)));
  if (!d.marketing) out.push(t.nMk);
  else if (d.marketing.total > 0 && d.marketing.done < d.marketing.total) out.push(t.nMkGo.replace("{d}", String(d.marketing.done)).replace("{t}", String(d.marketing.total)));
  if (!d.forge) out.push(t.nForge);
  return out.length ? out : [t.nOk];
}

export function rapportVisibilite(d: DonneesRapport, lang: "fr" | "en"): string {
  const t = TXT_RAPPORT[lang], e = d.entreprise;
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString(lang === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Toronto" }) : "");
  const score = (label: string, v: number | null) => `<div class="sc"><b>${v === null || v === undefined ? "—" : esc(v)}</b><span>${esc(label)}</span></div>`;
  const vert = (e.colors.find((c) => c.role === "primary")?.hex) ?? "#3ddc84";
  const seo = d.seo
    ? `<p class="m">${esc(d.seo.domain)} · ${esc(date(d.seo.date))}</p><div class="row">${score(t.global, d.seo.global)}${score(t.seoS, d.seo.seo)}${score(t.perf, d.seo.performance)}${score(t.content, d.seo.content)}${score(t.tech, d.seo.tech)}</div>
       <p>${esc(d.seo.critical)} ${esc(t.crit)} · ${esc(d.seo.warning)} ${esc(t.warn)}</p>${d.seo.top.length ? `<p class="m">${esc(t.top)}</p><ul>${d.seo.top.map((i) => `<li>${esc(i.title)}</li>`).join("")}</ul>` : ""}`
    : `<p class="m">${esc(t.noneSeo)}</p>`;
  const forge = d.forge
    ? `<p class="m">${esc(d.forge.domain)}${d.forge.date ? ` · ${esc(date(d.forge.date))}` : ""}</p><div class="row">${d.forge.score !== null && d.forge.statut === "calcule" ? score(t.trust, d.forge.score) : `<p>${esc(t.trust)} : ${esc(t.pending)}</p>`}</div>`
    : `<p class="m">${esc(t.noneForge)}</p>`;
  const mk = d.marketing
    ? `<p class="m">${d.marketing.domain ? `${esc(d.marketing.domain)} · ` : ""}${esc(date(d.marketing.date))}</p>${d.marketing.goal ? `<p>${esc(t.goal)} : ${esc(t.goals[d.marketing.goal] ?? d.marketing.goal)}</p>` : ""}
       <p>${esc(d.marketing.done)} / ${esc(d.marketing.total)} ${esc(t.tasks)}</p>${d.marketing.channels.length ? `<p>${esc(t.channels)} : ${d.marketing.channels.map(esc).join(", ")}</p>` : ""}`
    : `<p class="m">${esc(t.noneMk)}</p>`;
  const ko = (o: number) => (o >= 1048576 ? `${(o / 1048576).toFixed(1)} ${lang === "fr" ? "Mo" : "MB"}` : `${Math.round(o / 1024)} ${lang === "fr" ? "Ko" : "KB"}`).replace(".", lang === "fr" ? "," : ".");
  const sp = d.spectra && d.spectra.count > 0
    ? `<p>${esc(t.spLine.replace("{n}", String(d.spectra.count)).replace("{k}", ko(d.spectra.saved)))} · ${esc(t.spLast)} ${esc(date(d.spectra.date))}</p>`
    : `<p class="m">${esc(t.noneSp)}</p>`;
  const couleurs = e.colors.length ? `<div class="sw">${e.colors.map((c) => `<span><i style="background:${esc(hexValide(c.hex) ?? "#000000")}"></i>${esc(c.name || t.roles[c.role] || c.role)} ${esc(c.hex)}</span>`).join("")}</div>` : "";
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(t.title)} — ${esc(e.name)}</title>
<style>@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1a1a;margin:0 auto;max-width:800px;padding:24px}
header{-webkit-print-color-adjust:exact;print-color-adjust:exact;display:flex;gap:16px;align-items:center;border-bottom:3px solid ${esc(hexValide(vert) ?? "#3ddc84")};padding-bottom:12px}header img{max-height:56px;max-width:160px}
.k{color:#A855F7;font-weight:700;text-transform:uppercase;font-size:12px;letter-spacing:.06em}h1{margin:2px 0;font-size:24px}h2{font-size:16px;margin:22px 0 6px}.m{color:#555;margin:2px 0}
.row{display:flex;flex-wrap:wrap;gap:10px;margin:8px 0}.sc{border:1px solid #ddd;border-radius:10px;padding:8px 12px;min-width:90px;text-align:center}.sc b{display:block;font-size:22px}.sc span{color:#555;font-size:12px}
.sw{display:flex;flex-wrap:wrap;gap:10px}.sw span{display:flex;align-items:center;gap:6px;font-size:12px}.sw i{width:18px;height:18px;border-radius:4px;border:1px solid #ccc;display:inline-block;-webkit-print-color-adjust:exact;print-color-adjust:exact}
section{break-inside:avoid}@media print{body{padding:0;font-size:12px;line-height:1.4}h1{font-size:20px}h2{margin:10px 0 3px;font-size:14px}p{margin:3px 0}ul,ol{margin:3px 0}header{padding-bottom:6px}.row{margin:4px 0;gap:8px}.sc{padding:4px 10px}.sc b{font-size:18px}}footer{margin-top:18px;break-inside:avoid;color:#666;font-size:12px;border-top:1px solid #ddd;padding-top:8px}button{margin-top:12px;padding:8px 14px;border-radius:8px;border:0;background:#3ddc84;font-weight:700;cursor:pointer}@media print{button{display:none}}</style></head><body>
<header>${e.logo ? `<img src="${esc(e.logo)}" alt="">` : ""}<div><div class="k">${esc(t.kicker)}</div><h1>${esc(t.title)} — ${esc(e.name)}</h1><p class="m">${e.domains.length ? e.domains.map(esc).join(", ") : esc(t.noDomain)} · ${esc(t.made)} ${esc(date(d.genereLe))}</p></div></header>
<section><h2>${esc(t.brand)}</h2>${[e.sector, e.region].filter(Boolean).length ? `<p>${[e.sector, e.region].filter(Boolean).map(esc).join(" · ")}</p>` : ""}${e.tagline ? `<p><em>${esc(e.tagline)}</em></p>` : ""}${e.offer ? `<p>${esc(e.offer)}</p>` : ""}${couleurs}</section>
<section><h2>${esc(t.seo)}</h2>${seo}</section>
<section><h2>${esc(t.forge)}</h2>${forge}</section>
<section><h2>${esc(t.mk)}</h2>${mk}</section>
<section><h2>${esc(t.sp)}</h2>${sp}</section>
<section><h2>${esc(t.next)}</h2><ol>${prochainesEtapes(d, lang).map((s) => `<li>${esc(s)}</li>`).join("")}</ol></section>
<footer>${esc(t.note)}</footer><button onclick="window.print()">${esc(t.print)}</button></body></html>`;
}

// ── Accès aux données ─────────────────────────────────────────────────────────────────────────────
class ErreurMarque extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}
const tableAbsente = (e: { message?: string; code?: string } | null) => !!e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(e.message ?? ""));
function verifier<T>(r: { data: T; error: { message?: string; code?: string } | null }): T {
  if (r.error) {
    if (tableAbsente(r.error)) throw new ErreurMarque(503, "brand_disabled", "Le profil de marque n'est pas encore activé.");
    throw new Error(r.error.message ?? "supabase");
  }
  return r.data;
}

async function forfaitDuCompte(sb: SupabaseClient, userId: string): Promise<Tier> {
  const lire = async (table: string, col: string, cle: string) => {
    try { const r = await sb.from(table).select(col).eq(cle, userId).maybeSingle(); return r.error ? null : (r.data as Record<string, unknown> | null)?.[col]; } catch { return null; }
  };
  return meilleurForfait(await Promise.all([lire("users", "tier", "id"), lire("spectra_members", "tier", "user_id"), lire("forge_members", "tier_abonnement", "user_id"), lire("marketing_members", "tier", "user_id")]));
}

/** Domaines prouvés par NOXEL FORGE pour ce compte (balise, fichier ou DNS) : prouvés pour tous les modules. */
async function domainesProuves(sb: SupabaseClient, userId: string): Promise<string[]> {
  const out: string[] = [];
  try { const r = await sb.from("forge_members").select("domaine, domaine_verifie_at").eq("user_id", userId).maybeSingle(); const d = r.data as { domaine?: string; domaine_verifie_at?: string } | null; if (d?.domaine && d.domaine_verifie_at) out.push(d.domaine); } catch { /* FORGE absent */ }
  try { const r = await sb.from("forge_sites").select("domaine, domaine_verifie_at").eq("user_id", userId).not("domaine_verifie_at", "is", null); for (const s of (r.data ?? []) as { domaine: string }[]) out.push(s.domaine); } catch { /* table absente */ }
  return uniques(out.map(domaineDe).filter((d): d is string => !!d));
}

async function roleDe(sb: SupabaseClient, companyId: string, userId: string): Promise<Role | null> {
  const r = verifier(await sb.from("noxel_company_members").select("role").eq("company_id", companyId).eq("user_id", userId).maybeSingle());
  return ((r as { role?: Role } | null)?.role) ?? null;
}

/** Entreprises du compte avec leur kit et son rôle. */
export async function lireProfils(sb: SupabaseClient, userId: string) {
  const liens = verifier(await sb.from("noxel_company_members").select("company_id, role").eq("user_id", userId)) as { company_id: string; role: Role }[];
  if (!liens.length) return [];
  const ids = liens.map((l) => l.company_id);
  const [cos, kits] = await Promise.all([
    sb.from("noxel_companies").select("*").in("id", ids).order("created_at", { ascending: true }),
    sb.from("noxel_brand_kits").select("*").in("company_id", ids),
  ]);
  const kitDe = new Map(((verifier(kits) ?? []) as { company_id: string }[]).map((k) => [k.company_id, k]));
  return ((verifier(cos) ?? []) as { id: string }[]).map((c) => ({ ...c, role: liens.find((l) => l.company_id === c.id)!.role, kit: kitDe.get(c.id) ?? null }));
}

/** Journal commun : ne bloque jamais le module qui l'appelle (erreur ignorée, table absente comprise). */
export async function noterEvenement(sb: SupabaseClient | (() => SupabaseClient), e: { userId: string; module: ModuleNoxel; type: string; domain?: string | null; data?: Record<string, unknown> }): Promise<void> {
  try {
    const client = typeof sb === "function" ? sb() : sb; // client créé ici : une configuration absente ne casse jamais la route
    await client.from("noxel_events").insert({ user_id: e.userId, module: e.module, type: txt(e.type, 60), domain: domaineDe(e.domain ?? "") ?? null, data: e.data ?? {} });
  } catch { /* journal facultatif */ }
}

// ── Routes (/api/brand), montées par chaque backend avec sa propre session ────────────────────────
export function routeurMarque(opts: { module: ModuleNoxel; getSupabase: () => SupabaseClient; requireAuth: (req: Request, res: Response, next: NextFunction) => unknown; userIdOf: (req: Request) => string | null | undefined }) {
  const r = Router();
  const moi = (req: Request) => { const id = opts.userIdOf(req); if (!id) throw new ErreurMarque(401, "auth", "Connexion requise."); return id; };
  const route = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response) => {
    fn(req, res).catch((e: unknown) => {
      if (e instanceof ErreurMarque) return res.status(e.status).json({ ok: false, code: e.code, error: e.message });
      console.error(`[noxel-brand/${opts.module}]`, (e as Error)?.message ?? e);
      res.status(500).json({ ok: false, code: "server_error", error: "Le profil de marque est indisponible pour le moment." });
    });
  };
  const exiger = async (sb: SupabaseClient, companyId: string, userId: string, roles: Role[]) => {
    const role = await roleDe(sb, companyId, userId);
    if (!role || !roles.includes(role)) throw new ErreurMarque(role ? 403 : 404, role ? "forbidden" : "not_found", role ? "Votre rôle ne permet pas cette modification." : "Entreprise introuvable.");
    return role;
  };

  r.get("/", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req);
    const [profils, tier, prouves] = await Promise.all([lireProfils(sb, userId), forfaitDuCompte(sb, userId), domainesProuves(sb, userId)]);
    // Journal gardé 12 mois (promis dans les politiques) : les plus vieux événements du compte partent ici
    void Promise.resolve(sb.from("noxel_events").delete().eq("user_id", userId).lt("created_at", new Date(Date.now() - 365 * 864e5).toISOString())).catch(() => undefined);
    res.json({ ok: true, version: NOXEL_BRAND_VERSION, module: opts.module, companies: profils, tier, limit: ENTREPRISES_PAR_FORFAIT[tier], verifiedDomains: prouves });
  }));

  r.post("/companies", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), e = nettoyerEntreprise(req.body);
    if (!e.name) throw new ErreurMarque(400, "name_required", "Donnez un nom à l'entreprise.");
    const tier = await forfaitDuCompte(sb, userId);
    const possedees = verifier(await sb.from("noxel_company_members").select("company_id").eq("user_id", userId).eq("role", "owner")) as unknown[];
    if (possedees.length >= ENTREPRISES_PAR_FORFAIT[tier]) throw new ErreurMarque(403, "company_limit", `Votre forfait permet ${ENTREPRISES_PAR_FORFAIT[tier]} entreprise(s).`);
    const co = verifier(await sb.from("noxel_companies").insert({ ...e, owner_id: userId }).select().single()) as { id: string };
    verifier(await sb.from("noxel_company_members").insert({ company_id: co.id, user_id: userId, role: "owner" }));
    const kit = nettoyerKit(req.body?.kit);
    verifier(await sb.from("noxel_brand_kits").insert({ company_id: co.id, ...kit, updated_by: userId }));
    await noterEvenement(sb, { userId, module: opts.module, type: "brand.created", domain: e.domains[0] });
    res.json({ ok: true, companies: await lireProfils(sb, userId) });
  }));

  r.put("/companies/:id", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner", "editor"]);
    const e = nettoyerEntreprise(req.body);
    if (!e.name) throw new ErreurMarque(400, "name_required", "Donnez un nom à l'entreprise.");
    verifier(await sb.from("noxel_companies").update({ ...e, updated_at: new Date().toISOString() }).eq("id", id));
    if (req.body?.kit) {
      const actuel = verifier(await sb.from("noxel_brand_kits").select("logos, version").eq("company_id", id).maybeSingle()) as { logos?: Kit["logos"]; version?: number } | null;
      const kit = nettoyerKit(req.body.kit, actuel?.logos ?? {});
      verifier(await sb.from("noxel_brand_kits").upsert({ company_id: id, ...kit, version: (actuel?.version ?? 0) + 1, updated_by: userId, updated_at: new Date().toISOString() }));
    }
    res.json({ ok: true, companies: await lireProfils(sb, userId) });
  }));

  /** Ajouts venus d'un module (« Enregistrer dans mon profil ») : complète sans rien effacer. */
  r.post("/companies/:id/merge", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner", "editor"]);
    const [coR, kitR] = await Promise.all([sb.from("noxel_companies").select("*").eq("id", id).single(), sb.from("noxel_brand_kits").select("*").eq("company_id", id).maybeSingle()]);
    const co = nettoyerEntreprise(verifier(coR)), kit = nettoyerKit(verifier(kitR) ?? {}, ((verifier(kitR) ?? {}) as { logos?: Kit["logos"] }).logos ?? {});
    const ajout = nettoyerEntreprise({ ...(req.body?.company ?? {}), name: "x" }), ajoutKit = nettoyerKit(req.body?.kit ?? {});
    const vide = (s: string) => !s;
    for (const k of ["legal_name", "sector", "region", "address", "offer", "audience", "contact_email"] as const) if (vide(co[k]) && ajout[k]) co[k] = ajout[k];
    co.domains = uniques([...co.domains, ...ajout.domains]).slice(0, 10);
    co.socials = uniques([...co.socials, ...ajout.socials]).slice(0, 12);
    co.languages = uniques([...co.languages, ...ajout.languages]).slice(0, 12);
    for (const c of ajoutKit.colors) if (!kit.colors.some((x) => x.hex === c.hex)) kit.colors.push(c);
    kit.colors = kit.colors.slice(0, 16);
    for (const f of ajoutKit.fonts) if (!kit.fonts.some((x) => x.family.toLowerCase() === f.family.toLowerCase())) kit.fonts.push(f);
    kit.fonts = kit.fonts.slice(0, 6);
    if (!kit.tagline && ajoutKit.tagline) kit.tagline = ajoutKit.tagline;
    if (!kit.mission && ajoutKit.mission) kit.mission = ajoutKit.mission;
    for (const s of ajoutKit.swatches) if (!kit.swatches.some((x) => x.hex === s.hex)) kit.swatches.push(s);
    verifier(await sb.from("noxel_companies").update({ ...co, sharing: co.sharing, updated_at: new Date().toISOString() }).eq("id", id));
    verifier(await sb.from("noxel_brand_kits").upsert({ company_id: id, ...kit, updated_by: userId, updated_at: new Date().toISOString() }));
    res.json({ ok: true, companies: await lireProfils(sb, userId) });
  }));

  r.delete("/companies/:id", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner"]);
    try { const l = await sb.storage.from(BUCKET_LOGOS).list(id); if (l.data?.length) await sb.storage.from(BUCKET_LOGOS).remove(l.data.map((f) => `${id}/${f.name}`)); } catch { /* aucun logo */ }
    verifier(await sb.from("noxel_companies").delete().eq("id", id)); // kit et membres suivent (ON DELETE CASCADE)
    res.json({ ok: true, companies: await lireProfils(sb, userId) });
  }));

  r.put("/companies/:id/logo/:variant", opts.requireAuth as never, raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: LOGO_MAX_OCTETS }), route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id), v = String(req.params.variant) as (typeof VARIANTES_LOGO)[number];
    if (!(VARIANTES_LOGO as readonly string[]).includes(v)) throw new ErreurMarque(400, "bad_variant", "Variante de logo inconnue.");
    await exiger(sb, id, userId, ["owner", "editor"]);
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const type = typeImage(buf);
    if (!type) throw new ErreurMarque(400, "bad_image", "Logo en PNG, JPG ou WebP, 2 Mo au plus.");
    const chemin = `${id}/${v}-${Date.now()}.${type.split("/")[1].replace("jpeg", "jpg")}`;
    const up = await sb.storage.from(BUCKET_LOGOS).upload(chemin, buf, { contentType: type, upsert: false, cacheControl: "31536000" });
    if (up.error) throw new ErreurMarque(503, "brand_disabled", "Le dépôt des logos n'est pas encore activé.");
    const url = sb.storage.from(BUCKET_LOGOS).getPublicUrl(chemin).data.publicUrl;
    const actuel = verifier(await sb.from("noxel_brand_kits").select("logos").eq("company_id", id).maybeSingle()) as { logos?: Kit["logos"] } | null;
    const ancien = actuel?.logos?.[v]?.url;
    verifier(await sb.from("noxel_brand_kits").update({ logos: { ...(actuel?.logos ?? {}), [v]: { url, type } }, updated_by: userId, updated_at: new Date().toISOString() }).eq("company_id", id));
    if (ancien) { const p = ancien.split(`/${BUCKET_LOGOS}/`)[1]; if (p) await sb.storage.from(BUCKET_LOGOS).remove([p]).catch(() => undefined); }
    res.json({ ok: true, companies: await lireProfils(sb, userId) });
  }));

  r.post("/companies/:id/members", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner"]);
    const courriel = txt(req.body?.email, 200).toLowerCase(), role: Role = req.body?.role === "viewer" ? "viewer" : "editor";
    const u = verifier(await sb.from("users").select("id").eq("email", courriel).maybeSingle()) as { id: string } | null;
    if (!u) throw new ErreurMarque(404, "no_account", "Aucun compte NOXEL avec ce courriel : la personne doit d'abord créer son compte.");
    if (u.id === userId) throw new ErreurMarque(400, "self", "Vous êtes déjà propriétaire.");
    verifier(await sb.from("noxel_company_members").upsert({ company_id: id, user_id: u.id, role }));
    res.json({ ok: true, members: await membres(sb, id) });
  }));
  r.get("/companies/:id/members", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner", "editor", "viewer"]);
    res.json({ ok: true, members: await membres(sb, id) });
  }));
  r.delete("/companies/:id/members/:userId", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id), cible = String(req.params.userId);
    if (cible !== userId) await exiger(sb, id, userId, ["owner"]); // quitter soi-même est toujours permis
    const role = await roleDe(sb, id, cible);
    if (role === "owner") throw new ErreurMarque(400, "owner", "Le propriétaire ne peut pas être retiré : supprimez l'entreprise.");
    verifier(await sb.from("noxel_company_members").delete().eq("company_id", id).eq("user_id", cible));
    res.json({ ok: true });
  }));

  r.get("/companies/:id/activity", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner", "editor", "viewer"]);
    const co = verifier(await sb.from("noxel_companies").select("domains").eq("id", id).single()) as { domains: string[] };
    const evts = co.domains.length
      ? (verifier(await sb.from("noxel_events").select("module, type, domain, data, created_at").eq("user_id", userId).in("domain", co.domains).order("created_at", { ascending: false }).limit(200)) as { module: string; type: string; created_at: string }[])
      : [];
    res.json({ ok: true, activity: resumeActivite(evts).slice(0, 20) });
  }));

  // Rapport « État de la visibilité » : page A4 imprimable (texte/html), données mesurées du compte qui la demande
  r.get("/companies/:id/report", opts.requireAuth as never, route(async (req, res) => {
    const sb = opts.getSupabase(), userId = moi(req), id = String(req.params.id);
    await exiger(sb, id, userId, ["owner", "editor", "viewer"]);
    const lang = req.query.lang === "en" ? "en" : "fr";
    const d = await donneesRapport(sb, id, userId);
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    res.send(rapportVisibilite(d, lang));
  }));

  return r;
}

/** Données du rapport : chaque module lu à part ; une table absente ou une erreur laisse sa section vide, jamais un faux chiffre. */
async function donneesRapport(sb: SupabaseClient, companyId: string, userId: string): Promise<DonneesRapport> {
  const co = verifier(await sb.from("noxel_companies").select("*").eq("id", companyId).single()) as Record<string, unknown>;
  const kit = ((await sb.from("noxel_brand_kits").select("colors, logos, tagline").eq("company_id", companyId).maybeSingle()).data ?? null) as { colors?: Couleur[]; logos?: Kit["logos"]; tagline?: string } | null;
  const domaines = (Array.isArray(co.domains) ? co.domains : []).map(String);
  const avecWww = domaines.flatMap((d) => [d, `www.${d}`]);
  const nu = (h: unknown) => String(h ?? "").toLowerCase().replace(/^www\./, "");
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);
  const essai = async <T>(fn: () => Promise<T | null>): Promise<T | null> => { try { return await fn(); } catch { return null; } };

  // NOXEL SEO : dernier audit complet du compte (son courriel), sinon un audit public sans courriel ; jamais celui d'un autre compte
  const seo = !domaines.length ? null : await essai(async () => {
    const u = ((await sb.from("users").select("email").eq("id", userId).maybeSingle()).data ?? null) as { email?: string } | null;
    const base = () => sb.from("scan_runs").select("*").in("domain", avecWww).eq("status", "done").order("finished_at", { ascending: false }).limit(1);
    let r = u?.email ? await base().eq("user_email", u.email) : { data: [] as unknown[], error: null };
    if (!r.data?.length) r = await base().is("user_email", null);
    const s = (r.data?.[0] ?? null) as Record<string, any> | null;
    if (!s) return null;
    const sc = (s.scores ?? {}) as Record<string, unknown>, ic = (s.issues_count ?? {}) as Record<string, unknown>;
    const top = Array.isArray(s.top_issues) ? (s.top_issues as { title?: string; severity?: string }[]).filter((i) => i?.title).slice(0, 3).map((i) => ({ title: sansEtiquette(String(i.title)), severity: String(i.severity ?? "") })) : [];
    return { domain: nu(s.domain), date: String(s.finished_at), global: num(s.global_score), seo: num(sc.seo), performance: num(sc.performance), content: num(sc.content), tech: num(sc.tech), critical: num(ic.critical) ?? 0, warning: num(ic.warning) ?? 0, top };
  });

  // NOXEL FORGE : Trust Score du compte, si son site membre est un des domaines de l'entreprise
  const forge = !domaines.length ? null : await essai(async () => {
    const m = ((await sb.from("forge_members").select("domaine").eq("user_id", userId).maybeSingle()).data ?? null) as { domaine?: string } | null;
    if (!m?.domaine || !domaines.includes(nu(m.domaine))) return null;
    const t = ((await sb.from("forge_trust_scores").select("score, statut, calcule_at").eq("user_id", userId).maybeSingle()).data ?? null) as { score?: number; statut?: string; calcule_at?: string } | null;
    return { domain: nu(m.domaine), date: t?.calcule_at ?? null, score: num(t?.score), statut: String(t?.statut ?? "en_attente") };
  });

  // NOXEL MARKETING : dernier plan du compte pour un des domaines (ou sans site, si l'entreprise n'en a pas)
  const marketing = await essai(async () => {
    const r = await sb.from("marketing_plans").select("answers, site, plan, done, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
    for (const p of (r.data ?? []) as Record<string, any>[]) {
      const url = p.site?.url || p.answers?.url || "";
      const dom = url ? domaineDe(url) : null;
      if (domaines.length ? !(dom && domaines.includes(dom)) : !!dom) continue;
      const tasks = Array.isArray(p.plan?.tasks) ? p.plan.tasks : [];
      const done = Array.isArray(p.done) ? p.done.filter(Boolean).length : 0;
      const channels = Array.isArray(p.plan?.channels) ? p.plan.channels.map((c: { name?: string }) => String(c?.name ?? "")).filter(Boolean).slice(0, 4) : [];
      return { domain: dom, date: String(p.created_at), goal: p.answers?.goal ? String(p.answers.goal) : null, done, total: tasks.length, channels };
    }
    return null;
  });

  // NOXEL SPECTRA : images allégées notées au journal (lien venu d'un audit NOXEL SEO), 90 derniers jours
  const spectra = !domaines.length ? null : await essai(async () => {
    const r = await sb.from("noxel_events").select("data, created_at").eq("user_id", userId).eq("module", "spectra").eq("type", "images.optimized")
      .in("domain", domaines).gte("created_at", new Date(Date.now() - 90 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(500);
    const rows = (r.data ?? []) as { data?: { saved?: number }; created_at: string }[];
    if (!rows.length) return null;
    return { count: rows.length, saved: rows.reduce((n, x) => n + (num(x.data?.saved) ?? 0), 0), date: rows[0].created_at };
  });

  return {
    entreprise: {
      name: String(co.name ?? ""), domains: domaines, sector: String(co.sector ?? ""), region: String(co.region ?? ""), offer: String(co.offer ?? ""),
      tagline: String(kit?.tagline ?? ""), colors: Array.isArray(kit?.colors) ? kit!.colors.slice(0, 8) : [],
      logo: urlHttps(kit?.logos?.color?.url) ?? urlHttps(kit?.logos?.icon?.url),
    },
    seo, forge, marketing, spectra, genereLe: new Date().toISOString(),
  };
}

async function membres(sb: SupabaseClient, companyId: string) {
  const l = verifier(await sb.from("noxel_company_members").select("user_id, role, created_at").eq("company_id", companyId)) as { user_id: string; role: Role }[];
  const us = l.length ? ((verifier(await sb.from("users").select("id, email, name").in("id", l.map((x) => x.user_id))) ?? []) as { id: string; email: string; name?: string }[]) : [];
  return l.map((m) => ({ ...m, email: us.find((u) => u.id === m.user_id)?.email ?? "", name: us.find((u) => u.id === m.user_id)?.name ?? "" }));
}
