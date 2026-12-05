// NOXEL Brand 1.0 — fenêtre « Profil de marque » commune aux sites NOXEL. Copiée À L'IDENTIQUE dans les
// 4 sites (src/components/brand/) avec noxelBrandClient.ts et noxel-brand.css. Textes fr/en intégrés
// (langue de NOXEL : localStorage noxel-lang). Monter <NoxelBrandHost api=… module=… /> une fois dans l'app ;
// openBrandProfile() l'ouvre depuis le menu du compte ou depuis un outil ; 1.0.1 : ?profil=marque dans l'adresse aussi ; 1.1 : rapport « État de la visibilité » ; 1.2 : images NOXEL SPECTRA ; 1.2.1 : sites séparés par des virgules acceptés, bande du bouton collée au bas.
import { useEffect, useRef, useState } from "react";
import "./noxel-brand.css";
import {
  BRAND_CHANGED_EVENT, BRAND_OPEN_EVENT, brandFetch, brandLang, ecrireActive, entrepriseActive,
  type BrandCompany, type BrandKit, type BrandModule, type BrandState,
} from "./noxelBrandClient";

const T = {
  fr: {
    title: "Profil de marque", intro: "Rempli une fois, utilisé par NOXEL SEO, NOXEL FORGE, NOXEL SPECTRA et NOXEL MARKETING : vos couleurs, logos et informations n'ont plus à être retapés.",
    close: "Fermer", loading: "Chargement…", signedout: "Connectez-vous pour créer le profil de marque de votre entreprise.",
    disabled: "Le profil de marque sera activé très bientôt.", error: "Le profil de marque est indisponible pour le moment.",
    company: "Entreprise", newCompany: "Nouvelle entreprise", limit: "Votre forfait permet {n} entreprise(s).", create: "Créer le profil",
    identity: "Identité", name: "Nom de l'entreprise", legal: "Nom légal (facultatif)", domains: "Sites web (un par ligne)", proven: "prouvé par NOXEL FORGE",
    sector: "Secteur d'activité", region: "Région desservie", address: "Adresse publique (facultatif)", languages: "Langues (séparées par des virgules)",
    email: "Courriel public de contact", message: "Message", offer: "Votre offre en une ou deux phrases", audience: "Clientèle visée",
    toneUse: "Ton : mots à utiliser (virgules)", toneAvoid: "Ton : mots à éviter (virgules)", tagline: "Slogan", mission: "Mission",
    colors: "Couleurs", addColor: "Ajouter une couleur", colorName: "Nom (facultatif)", remove: "Retirer",
    roles: { primary: "Principale", secondary: "Secondaire", accent: "Accent", text: "Texte", background: "Fond", other: "Autre", heading: "Titres", body: "Texte courant" } as Record<string, string>,
    fonts: "Polices", addFont: "Ajouter une police", family: "Nom de la police",
    logos: "Logos", variants: { color: "En couleur", white: "Blanc (fond foncé)", black: "Noir (fond clair)", icon: "Icône carrée" } as Record<string, string>,
    upload: "Choisir", logoHint: "PNG, JPG ou WebP, 2 Mo au plus. Les logos sont publics (ils servent sur vos sites et visuels).",
    socials: "Réseaux sociaux (une adresse par ligne)", swatches: "Nuancier du client (une couleur par ligne : « nom ; #hex »)",
    sharing: "Modules qui peuvent utiliser ce profil", members: "Personnes ayant accès", memberHint: "Courriel d'un compte NOXEL existant",
    editor: "Peut modifier", viewer: "Lecture seule", owner: "Propriétaire", add: "Ajouter", activity: "Ce que les modules NOXEL ont fait pour cette entreprise", report: "Rapport « État de la visibilité » (PDF)", reportHint: "Une page à imprimer ou à enregistrer en PDF : marque, dernier audit NOXEL SEO, Trust Score NOXEL FORGE, plan NOXEL MARKETING et prochaines étapes.", reportErr: "Le rapport n'a pas pu être produit. Réessayez dans un moment.",
    noActivity: "Rien encore : lancez un audit NOXEL SEO, un Trust Score NOXEL FORGE ou un plan NOXEL MARKETING sur l'un de vos sites.",
    save: "Enregistrer", saved: "Profil enregistré.", del: "Supprimer cette entreprise", confirmDel: "Supprimer définitivement le profil et ses logos ?", yes: "Oui, supprimer", no: "Annuler",
    readonly: "Vous avez un accès en lecture seule.", nameRequired: "Donnez un nom à l'entreprise.",
    privacy: "Ce profil n'est utilisé que pour vous éviter de retaper ces informations dans les modules NOXEL. Rien de financier n'y est gardé. Vous pouvez le supprimer à tout moment.",
  },
  en: {
    title: "Brand profile", intro: "Filled in once, used by NOXEL SEO, NOXEL FORGE, NOXEL SPECTRA and NOXEL MARKETING: no more retyping your colors, logos and details.",
    close: "Close", loading: "Loading…", signedout: "Sign in to create your company's brand profile.",
    disabled: "The brand profile will be turned on very soon.", error: "The brand profile is unavailable right now.",
    company: "Company", newCompany: "New company", limit: "Your plan allows {n} company(ies).", create: "Create the profile",
    identity: "Identity", name: "Company name", legal: "Legal name (optional)", domains: "Websites (one per line)", proven: "proven by NOXEL FORGE",
    sector: "Industry", region: "Area served", address: "Public address (optional)", languages: "Languages (comma-separated)",
    email: "Public contact e-mail", message: "Message", offer: "Your offer in one or two sentences", audience: "Target customers",
    toneUse: "Tone: words to use (commas)", toneAvoid: "Tone: words to avoid (commas)", tagline: "Tagline", mission: "Mission",
    colors: "Colors", addColor: "Add a color", colorName: "Name (optional)", remove: "Remove",
    roles: { primary: "Primary", secondary: "Secondary", accent: "Accent", text: "Text", background: "Background", other: "Other", heading: "Headings", body: "Body text" } as Record<string, string>,
    fonts: "Fonts", addFont: "Add a font", family: "Font name",
    logos: "Logos", variants: { color: "Color", white: "White (dark background)", black: "Black (light background)", icon: "Square icon" } as Record<string, string>,
    upload: "Choose", logoHint: "PNG, JPG or WebP, 2 MB max. Logos are public (they are used on your sites and visuals).",
    socials: "Social accounts (one address per line)", swatches: "Client swatch library (one color per line: “name ; #hex”)",
    sharing: "Modules allowed to use this profile", members: "People with access", memberHint: "E-mail of an existing NOXEL account",
    editor: "Can edit", viewer: "Read only", owner: "Owner", add: "Add", activity: "What NOXEL modules did for this company", report: "\"Visibility status\" report (PDF)", reportHint: "A page to print or save as PDF: brand, latest NOXEL SEO audit, NOXEL FORGE Trust Score, NOXEL MARKETING plan and next steps.", reportErr: "The report could not be produced. Please try again shortly.",
    noActivity: "Nothing yet: run a NOXEL SEO audit, a NOXEL FORGE Trust Score or a NOXEL MARKETING plan on one of your sites.",
    save: "Save", saved: "Profile saved.", del: "Delete this company", confirmDel: "Permanently delete the profile and its logos?", yes: "Yes, delete", no: "Cancel",
    readonly: "You have read-only access.", nameRequired: "Give the company a name.",
    privacy: "This profile is only used to save you from retyping these details in NOXEL modules. Nothing financial is kept. You can delete it at any time.",
  },
};
type Txt = typeof T.fr;
const MODULE_NAMES: Record<BrandModule, string> = { seo: "NOXEL SEO", forge: "NOXEL FORGE", spectra: "NOXEL SPECTRA", marketing: "NOXEL MARKETING", "360": "NOXEL360" };
const ACT: Record<string, { fr: string; en: string }> = {
  "seo:scan.done": { fr: "Audit SEO terminé", en: "SEO audit finished" },
  "forge:trust.updated": { fr: "Trust Score mis à jour", en: "Trust Score updated" },
  "marketing:plan.created": { fr: "Plan marketing de 30 jours créé", en: "30-day marketing plan created" },
  "spectra:ai.recolor": { fr: "Recoloration IA", en: "AI recoloring" },
  "spectra:ai.draw": { fr: "Dessin IA", en: "AI drawing" },
  "spectra:images.optimized": { fr: "Image allégée", en: "Image lightened" },
};
const KIT_VIDE: BrandKit = { colors: [], fonts: [], logos: {}, tagline: "", mission: "", swatches: [] };
const vide = (): Omit<BrandCompany, "id" | "role"> => ({
  name: "", legal_name: "", domains: [], sector: "", region: "", address: "", languages: [], offer: "", audience: "",
  tone: { use: [], avoid: [] }, socials: [], contact_email: "", sharing: { seo: true, forge: true, spectra: true, marketing: true, "360": true }, kit: { ...KIT_VIDE },
});
const virgules = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const lignes = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
// Sites web : un par ligne, mais virgules, points-virgules et espaces acceptés aussi (1.2.1)
const sites = (s: string) => s.split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
const nuancierTexte = (k: BrandKit | null) => (k?.swatches ?? []).map((s) => `${s.name} ; ${s.hex}`).join("\n");
const lireNuancier = (s: string) => lignes(s).flatMap((l) => { const m = l.match(/#?([0-9a-f]{6})\b/i); return m ? [{ name: l.replace(m[0], "").replace(/^[\s,;]+|[\s,;]+$/g, "") || `#${m[1].toLowerCase()}`, hex: `#${m[1].toLowerCase()}` }] : []; });

type Brouillon = Omit<BrandCompany, "id" | "role"> & { id?: string; role?: BrandCompany["role"]; domainsTxt: string; socialsTxt: string; swatchesTxt: string; languagesTxt: string; toneUseTxt: string; toneAvoidTxt: string };
const versBrouillon = (c: Omit<BrandCompany, "id" | "role"> & { id?: string; role?: BrandCompany["role"] }): Brouillon => ({
  ...c, kit: c.kit ?? { ...KIT_VIDE }, domainsTxt: c.domains.join("\n"), socialsTxt: c.socials.join("\n"), swatchesTxt: nuancierTexte(c.kit),
  languagesTxt: c.languages.join(", "), toneUseTxt: c.tone.use.join(", "), toneAvoidTxt: c.tone.avoid.join(", "),
});

// Lien direct : ?profil=marque (ou ?brand=profile) dans l'adresse ouvre la fenêtre, puis le paramètre est retiré.
function lienDirect(): boolean {
  try {
    const p = new URLSearchParams(window.location.search);
    return p.get("profil") === "marque" || p.get("brand") === "profile";
  } catch { return false; }
}
function retirerLienDirect() {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("profil") && !url.searchParams.has("brand")) return;
    url.searchParams.delete("profil"); url.searchParams.delete("brand");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch { /* adresse inchangée */ }
}

export function NoxelBrandHost({ api, module }: { api: string; module: BrandModule }) {
  const [ouvert, setOuvert] = useState(lienDirect);
  useEffect(() => { retirerLienDirect(); }, []);
  useEffect(() => {
    const ouvrir = () => setOuvert(true);
    window.addEventListener(BRAND_OPEN_EVENT, ouvrir);
    return () => window.removeEventListener(BRAND_OPEN_EVENT, ouvrir);
  }, []);
  return ouvert ? <NoxelBrandProfile api={api} module={module} onClose={() => setOuvert(false)} /> : null;
}

export function NoxelBrandProfile({ api, module, onClose }: { api: string; module: BrandModule; onClose: () => void }) {
  const lang = brandLang(), t: Txt = T[lang];
  const [etat, setEtat] = useState<BrandState>({ status: "loading", companies: [], limit: 1, tier: "bronze", verifiedDomains: [] });
  const [b, setB] = useState<Brouillon | null>(null);
  const [msg, setMsg] = useState<{ txt: string; err?: boolean } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [confirmer, setConfirmer] = useState(false);
  const [membres, setMembres] = useState<{ user_id: string; role: string; email: string }[]>([]);
  const [invite, setInvite] = useState({ email: "", role: "editor" });
  const [activite, setActivite] = useState<{ module: string; type: string; domain: string | null; data: Record<string, unknown>; created_at: string }[]>([]);
  // Rapport « État de la visibilité » (1.1) : la fenêtre s'ouvre avant l'appel (sinon le navigateur la bloque)
  const ouvrirRapport = async (id: string) => {
    const w = window.open("", "_blank");
    try {
      const r = await brandFetch(api, `/companies/${encodeURIComponent(id)}/report?lang=${lang}`);
      if (!r.ok) throw new Error(String(r.status));
      const url = URL.createObjectURL(new Blob([await r.text()], { type: "text/html" }));
      if (w) w.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { w?.close(); setMsg({ txt: t.reportErr, err: true }); }
  };
  const boite = useRef<HTMLDivElement>(null);

  async function charger(choisir?: string) {
    try {
      const r = await brandFetch(api, "/");
      if (r.status === 401) return setEtat((s) => ({ ...s, status: "signedout" }));
      if (r.status === 503) return setEtat((s) => ({ ...s, status: "disabled" }));
      const j = await r.json();
      if (!r.ok || !j.ok) return setEtat((s) => ({ ...s, status: "error" }));
      const st: BrandState = { status: "ready", companies: j.companies, limit: j.limit, tier: j.tier, verifiedDomains: j.verifiedDomains ?? [] };
      setEtat(st);
      const c = (choisir && st.companies.find((x) => x.id === choisir)) || entrepriseActive(st.companies);
      setB(c ? versBrouillon(c) : versBrouillon(vide()));
    } catch { setEtat((s) => ({ ...s, status: "error" })); }
  }
  useEffect(() => {
    const t0 = setTimeout(() => { void charger(); }, 0);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    boite.current?.focus();
    return () => { clearTimeout(t0); window.removeEventListener("keydown", esc); };
  }, []); // une seule lecture à l'ouverture
  useEffect(() => {
    if (!b?.id) return;
    const id = b.id;
    let annule = false;
    void (async () => {
      try {
        const [m, a] = await Promise.all([brandFetch(api, `/companies/${id}/members`).then((r) => r.json()), brandFetch(api, `/companies/${id}/activity`).then((r) => r.json())]);
        if (!annule) { setMembres(m.members ?? []); setActivite(a.activity ?? []); }
      } catch { /* facultatif */ }
    })();
    return () => { annule = true; };
  }, [api, b?.id]);

  const lecture = b?.role === "viewer";
  const maj = (p: Partial<Brouillon>) => setB((x) => (x ? { ...x, ...p } : x));
  const majKit = (p: Partial<BrandKit>) => setB((x) => (x ? { ...x, kit: { ...(x.kit ?? KIT_VIDE), ...p } } : x));
  const kit = b?.kit ?? KIT_VIDE;

  function corps(x: Brouillon) {
    return {
      name: x.name, legal_name: x.legal_name, domains: sites(x.domainsTxt), sector: x.sector, region: x.region, address: x.address,
      languages: virgules(x.languagesTxt), offer: x.offer, audience: x.audience, tone: { use: virgules(x.toneUseTxt), avoid: virgules(x.toneAvoidTxt) },
      socials: lignes(x.socialsTxt), contact_email: x.contact_email, sharing: x.sharing,
      // null = logo retiré (le serveur garde seulement les logos déjà déposés, jamais une adresse envoyée)
      kit: { ...x.kit, swatches: lireNuancier(x.swatchesTxt), logos: Object.fromEntries(["color", "white", "black", "icon"].map((v) => [v, x.kit?.logos?.[v] ?? null])) },
    };
  }
  async function enregistrer() {
    if (!b) return;
    if (!b.name.trim()) { setMsg({ txt: t.nameRequired, err: true }); return; }
    setOccupe(true); setMsg(null);
    try {
      const r = await brandFetch(api, b.id ? `/companies/${b.id}` : "/companies", { method: b.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps(b)) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || t.error);
      const nouvelle = b.id ?? (j.companies as BrandCompany[]).find((c) => c.name === b.name.trim() && c.role === "owner")?.id;
      if (nouvelle) ecrireActive(nouvelle);
      await charger(nouvelle);
      window.dispatchEvent(new CustomEvent(BRAND_CHANGED_EVENT));
      setMsg({ txt: t.saved });
    } catch (e) { setMsg({ txt: e instanceof Error ? e.message : t.error, err: true }); }
    finally { setOccupe(false); }
  }
  async function envoyerLogo(variante: string, f: File | undefined) {
    if (!b?.id || !f) return;
    setOccupe(true); setMsg(null);
    try {
      const r = await brandFetch(api, `/companies/${b.id}/logo/${variante}`, { method: "PUT", headers: { "Content-Type": f.type || "image/png" }, body: f });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || t.error);
      await charger(b.id); window.dispatchEvent(new CustomEvent(BRAND_CHANGED_EVENT));
    } catch (e) { setMsg({ txt: e instanceof Error ? e.message : t.error, err: true }); }
    finally { setOccupe(false); }
  }
  async function supprimer() {
    if (!b?.id) return;
    setOccupe(true);
    try { await brandFetch(api, `/companies/${b.id}`, { method: "DELETE" }); setConfirmer(false); await charger(); window.dispatchEvent(new CustomEvent(BRAND_CHANGED_EVENT)); }
    finally { setOccupe(false); }
  }
  async function ajouterMembre() {
    if (!b?.id || !invite.email.trim()) return;
    const r = await brandFetch(api, `/companies/${b.id}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(invite) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg({ txt: j.error || t.error, err: true }); return; }
    setMembres(j.members ?? []); setInvite({ email: "", role: "editor" });
  }
  async function retirerMembre(id: string) {
    if (!b?.id) return;
    await brandFetch(api, `/companies/${b.id}/members/${id}`, { method: "DELETE" });
    setMembres((m) => m.filter((x) => x.user_id !== id));
  }

  const dateCourte = (iso: string) => new Date(iso).toLocaleDateString(lang === "fr" ? "fr-CA" : "en-CA", { day: "numeric", month: "short", year: "numeric" });
  const nbPossedees = etat.companies.filter((c) => c.role === "owner").length;
  const champ = (label: string, valeur: string, set: (v: string) => void, opts: { multi?: boolean; type?: string; max?: number } = {}) => (
    <label className="nxb-field">
      <span>{label}</span>
      {opts.multi
        ? <textarea value={valeur} onChange={(e) => set(e.target.value)} rows={3} maxLength={opts.max ?? 2000} disabled={lecture} />
        : <input type={opts.type ?? "text"} value={valeur} onChange={(e) => set(e.target.value)} maxLength={opts.max ?? 200} disabled={lecture} />}
    </label>
  );

  return (
    <div className="nxb-overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} translate="no">
      <div className="nxb-modal" role="dialog" aria-modal="true" aria-labelledby="nxb-title" tabIndex={-1} ref={boite}>
        <header className="nxb-head">
          <div>
            <h2 id="nxb-title">{t.title}</h2>
            <p>{t.intro}</p>
          </div>
          <button type="button" className="nxb-x" aria-label={t.close} onClick={onClose}>×</button>
        </header>

        {etat.status === "loading" && <p className="nxb-note">{t.loading}</p>}
        {etat.status === "signedout" && <p className="nxb-note">{t.signedout}</p>}
        {etat.status === "disabled" && <p className="nxb-note">{t.disabled}</p>}
        {etat.status === "error" && <p className="nxb-note nxb-err">{t.error}</p>}

        {etat.status === "ready" && b && (
          <div className="nxb-body">
            <div className="nxb-row">
              <label className="nxb-field nxb-grow">
                <span>{t.company}</span>
                <select value={b.id ?? ""} onChange={(e) => { const c = etat.companies.find((x) => x.id === e.target.value); if (c) { ecrireActive(c.id); setB(versBrouillon(c)); } else setB(versBrouillon(vide())); setMsg(null); }}>
                  {etat.companies.map((c) => <option key={c.id} value={c.id}>{c.name}{c.role !== "owner" ? ` (${c.role === "editor" ? t.editor : t.viewer})` : ""}</option>)}
                  {nbPossedees < etat.limit && <option value="">+ {t.newCompany}</option>}
                </select>
              </label>
            </div>
            {nbPossedees >= etat.limit && !b.id && <p className="nxb-note">{t.limit.replace("{n}", String(etat.limit))}</p>}
            {lecture && <p className="nxb-note">{t.readonly}</p>}

            <section>
              <h3>{t.identity}</h3>
              <div className="nxb-grid">
                {champ(t.name, b.name, (v) => maj({ name: v }), { max: 120 })}
                {champ(t.legal, b.legal_name, (v) => maj({ legal_name: v }), { max: 160 })}
                {champ(t.sector, b.sector, (v) => maj({ sector: v }), { max: 120 })}
                {champ(t.region, b.region, (v) => maj({ region: v }), { max: 160 })}
                {champ(t.address, b.address, (v) => maj({ address: v }), { max: 240 })}
                {champ(t.languages, b.languagesTxt, (v) => maj({ languagesTxt: v }))}
                {champ(t.email, b.contact_email, (v) => maj({ contact_email: v }), { type: "email" })}
              </div>
              {champ(t.domains, b.domainsTxt, (v) => maj({ domainsTxt: v }), { multi: true, max: 1200 })}
              {b.domains.some((d) => etat.verifiedDomains.includes(d)) && (
                <p className="nxb-chips">{b.domains.filter((d) => etat.verifiedDomains.includes(d)).map((d) => <span key={d} className="nxb-chip nxb-ok">✓ {d} · {t.proven}</span>)}</p>
              )}
            </section>

            <section>
              <h3>{t.message}</h3>
              {champ(t.offer, b.offer, (v) => maj({ offer: v }), { multi: true, max: 600 })}
              {champ(t.audience, b.audience, (v) => maj({ audience: v }), { multi: true, max: 600 })}
              <div className="nxb-grid">
                {champ(t.tagline, kit.tagline, (v) => majKit({ tagline: v }), { max: 160 })}
                {champ(t.mission, kit.mission, (v) => majKit({ mission: v }), { max: 400 })}
                {champ(t.toneUse, b.toneUseTxt, (v) => maj({ toneUseTxt: v }))}
                {champ(t.toneAvoid, b.toneAvoidTxt, (v) => maj({ toneAvoidTxt: v }))}
              </div>
            </section>

            <section>
              <h3>{t.colors}</h3>
              {kit.colors.map((c, i) => (
                <div className="nxb-row" key={i}>
                  <input type="color" value={c.hex} aria-label={c.hex} disabled={lecture} onChange={(e) => majKit({ colors: kit.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)) })} />
                  <input className="nxb-hex" value={c.hex} aria-label="HEX" disabled={lecture} onChange={(e) => majKit({ colors: kit.colors.map((x, j) => (j === i ? { ...x, hex: e.target.value } : x)) })} />
                  <select value={c.role} disabled={lecture} onChange={(e) => majKit({ colors: kit.colors.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })}>
                    {["primary", "secondary", "accent", "text", "background", "other"].map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}
                  </select>
                  <input className="nxb-grow" placeholder={t.colorName} value={c.name ?? ""} maxLength={60} disabled={lecture} onChange={(e) => majKit({ colors: kit.colors.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                  {!lecture && <button type="button" className="nxb-link" onClick={() => majKit({ colors: kit.colors.filter((_, j) => j !== i) })}>{t.remove}</button>}
                </div>
              ))}
              {!lecture && kit.colors.length < 16 && <button type="button" className="nxb-btn" onClick={() => majKit({ colors: [...kit.colors, { role: kit.colors.length ? "secondary" : "primary", hex: "#3ddc84" }] })}>+ {t.addColor}</button>}
            </section>

            <section>
              <h3>{t.fonts}</h3>
              {kit.fonts.map((f, i) => (
                <div className="nxb-row" key={i}>
                  <select value={f.role} disabled={lecture} onChange={(e) => majKit({ fonts: kit.fonts.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })}>
                    {["heading", "body", "other"].map((r) => <option key={r} value={r}>{t.roles[r]}</option>)}
                  </select>
                  <input className="nxb-grow" placeholder={t.family} value={f.family} maxLength={80} disabled={lecture} style={{ fontFamily: `"${f.family.replace(/["\\]/g, "")}", inherit` }}
                    onChange={(e) => majKit({ fonts: kit.fonts.map((x, j) => (j === i ? { ...x, family: e.target.value } : x)) })} />
                  {!lecture && <button type="button" className="nxb-link" onClick={() => majKit({ fonts: kit.fonts.filter((_, j) => j !== i) })}>{t.remove}</button>}
                </div>
              ))}
              {!lecture && kit.fonts.length < 6 && <button type="button" className="nxb-btn" onClick={() => majKit({ fonts: [...kit.fonts, { role: kit.fonts.length ? "body" : "heading", family: "" }] })}>+ {t.addFont}</button>}
            </section>

            <section>
              <h3>{t.logos}</h3>
              {!b.id ? <p className="nxb-note">{lang === "fr" ? "Enregistrez d'abord le profil, puis ajoutez les logos." : "Save the profile first, then add the logos."}</p> : (
                <div className="nxb-logos">
                  {(["color", "white", "black", "icon"] as const).map((v) => {
                    const l = kit.logos[v];
                    return (
                      <div key={v} className={`nxb-logo nxb-logo--${v}`}>
                        {l ? <img src={l.url} alt={t.variants[v]} /> : <span className="nxb-logo-empty">—</span>}
                        <span>{t.variants[v]}</span>
                        {!lecture && (
                          <span className="nxb-row">
                            <label className="nxb-link">{t.upload}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void envoyerLogo(v, e.target.files?.[0]); e.target.value = ""; }} /></label>
                            {l && <button type="button" className="nxb-link" onClick={() => majKit({ logos: { ...kit.logos, [v]: undefined } })}>{t.remove}</button>}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="nxb-note">{t.logoHint}</p>
            </section>

            <section>
              {champ(t.socials, b.socialsTxt, (v) => maj({ socialsTxt: v }), { multi: true, max: 4000 })}
              {champ(t.swatches, b.swatchesTxt, (v) => maj({ swatchesTxt: v }), { multi: true, max: 60000 })}
            </section>

            <section>
              <h3>{t.sharing}</h3>
              <div className="nxb-chips">
                {(["seo", "forge", "spectra", "marketing", "360"] as BrandModule[]).map((m) => (
                  <label key={m} className="nxb-check">
                    <input type="checkbox" checked={b.sharing[m] !== false} disabled={lecture} onChange={(e) => maj({ sharing: { ...b.sharing, [m]: e.target.checked } })} />
                    {MODULE_NAMES[m]}{m === module ? " ●" : ""}
                  </label>
                ))}
              </div>
            </section>

            {b.id && (
              <section>
                <h3>{t.members}</h3>
                <ul className="nxb-list">
                  {membres.map((m) => (
                    <li key={m.user_id}>
                      <span>{m.email}</span> <span className="nxb-muted">{m.role === "owner" ? t.owner : m.role === "editor" ? t.editor : t.viewer}</span>
                      {b.role === "owner" && m.role !== "owner" && <button type="button" className="nxb-link" onClick={() => void retirerMembre(m.user_id)}>{t.remove}</button>}
                    </li>
                  ))}
                </ul>
                {b.role === "owner" && (
                  <div className="nxb-row">
                    <input className="nxb-grow" type="email" placeholder={t.memberHint} value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
                    <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}><option value="editor">{t.editor}</option><option value="viewer">{t.viewer}</option></select>
                    <button type="button" className="nxb-btn" onClick={() => void ajouterMembre()}>{t.add}</button>
                  </div>
                )}
              </section>
            )}

            {b.id && (
              <section>
                <h3>{t.activity}</h3>
                {activite.length ? (
                  <ul className="nxb-list">
                    {activite.map((a, i) => {
                      const nom = ACT[`${a.module}:${a.type}`]?.[lang] ?? a.type;
                      const score = typeof a.data?.score === "number" ? ` · ${a.data.score}/100` : "";
                      return <li key={i}><strong>{MODULE_NAMES[a.module as BrandModule] ?? a.module}</strong> · {nom}{score}{a.domain ? ` · ${a.domain}` : ""} <span className="nxb-muted">· {dateCourte(a.created_at)}</span></li>;
                    })}
                  </ul>
                ) : <p className="nxb-note">{t.noActivity}</p>}
                <div className="nxb-row" style={{ marginTop: 8 }}>
                  <button type="button" className="nxb-btn" onClick={() => void ouvrirRapport(b.id!)}>{t.report}</button>
                  <span className="nxb-note">{t.reportHint}</span>
                </div>
              </section>
            )}

            <p className="nxb-note">{t.privacy}</p>
          </div>
        )}

        {etat.status === "ready" && b && !lecture && (
          <footer className="nxb-foot">
            {msg && <span className={msg.err ? "nxb-err" : "nxb-ok"} role="status">{msg.txt}</span>}
            {b.id && b.role === "owner" && (confirmer
              ? <span className="nxb-row"><span>{t.confirmDel}</span><button type="button" className="nxb-btn nxb-danger" disabled={occupe} onClick={() => void supprimer()}>{t.yes}</button><button type="button" className="nxb-link" onClick={() => setConfirmer(false)}>{t.no}</button></span>
              : <button type="button" className="nxb-link nxb-danger-txt" onClick={() => setConfirmer(true)}>{t.del}</button>)}
            <button type="button" className="nxb-btn nxb-primary" disabled={occupe || (!b.id && nbPossedees >= etat.limit)} onClick={() => void enregistrer()}>{b.id ? t.save : t.create}</button>
          </footer>
        )}
      </div>
    </div>
  );
}
