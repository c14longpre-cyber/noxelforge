// NOXEL Brand 1.0 — client du profil de marque (navigateur). Copié À L'IDENTIQUE dans les 4 sites
// (seo, forge, spectra, marketing : src/components/brand/), avec NoxelBrandProfile.tsx et noxel-brand.css.
// Toute modification se fait partout, version incrémentée ici et dans le backend (noxelBrand.ts).
import { useCallback, useEffect, useState } from "react";

export type BrandModule = "seo" | "forge" | "spectra" | "marketing" | "360";
export type BrandColor = { role: string; hex: string; name?: string };
export type BrandKit = {
  colors: BrandColor[]; fonts: { role: string; family: string }[]; logos: Record<string, { url: string; type: string } | undefined>;
  tagline: string; mission: string; swatches: { name: string; hex: string }[]; version?: number;
};
export type BrandCompany = {
  id: string; role: "owner" | "editor" | "viewer"; name: string; legal_name: string; domains: string[]; sector: string; region: string;
  address: string; languages: string[]; offer: string; audience: string; tone: { use: string[]; avoid: string[] }; socials: string[];
  contact_email: string; sharing: Record<BrandModule, boolean>; kit: BrandKit | null;
};
export type BrandState = { status: "loading" | "ready" | "signedout" | "disabled" | "error"; companies: BrandCompany[]; limit: number; tier: string; verifiedDomains: string[] };

const ACTIVE_KEY = "noxel-brand-active";
export const BRAND_OPEN_EVENT = "noxel-brand-open";
export const BRAND_CHANGED_EVENT = "noxel-brand-changed";

/** Ouvre la fenêtre Profil de marque du site (NoxelBrandHost doit être monté dans l'app). */
export const openBrandProfile = () => window.dispatchEvent(new CustomEvent(BRAND_OPEN_EVENT));

export async function brandFetch(api: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${api.replace(/\/$/, "")}/api/brand${path}`, { ...init, credentials: "include" });
}

export function lireActive(): string | null { try { return localStorage.getItem(ACTIVE_KEY); } catch { return null; } }
export function ecrireActive(id: string) { try { localStorage.setItem(ACTIVE_KEY, id); } catch { /* stockage indisponible */ } }

/** Entreprise utilisée par défaut : celle choisie dans ce navigateur, sinon la première. */
export function entrepriseActive(companies: BrandCompany[]): BrandCompany | null {
  const id = lireActive();
  return companies.find((c) => c.id === id) ?? companies[0] ?? null;
}

/** Profil de marque du compte connecté, pour les modules qui s'en servent (préremplissages). */
export function useNoxelBrand(api: string) {
  const [state, setState] = useState<BrandState>({ status: "loading", companies: [], limit: 1, tier: "bronze", verifiedDomains: [] });
  const reload = useCallback(async () => {
    try {
      const r = await brandFetch(api, "/");
      if (r.status === 401) return setState((s) => ({ ...s, status: "signedout", companies: [] }));
      if (r.status === 503) return setState((s) => ({ ...s, status: "disabled", companies: [] }));
      const j = await r.json();
      if (!r.ok || !j.ok) return setState((s) => ({ ...s, status: "error" }));
      setState({ status: "ready", companies: j.companies ?? [], limit: j.limit ?? 1, tier: j.tier ?? "bronze", verifiedDomains: j.verifiedDomains ?? [] });
    } catch { setState((s) => ({ ...s, status: "error" })); }
  }, [api]);
  useEffect(() => {
    // Premier chargement différé : jamais d'écriture d'état pendant l'effet lui-même
    const t = setTimeout(() => { void reload(); }, 0);
    const surChangement = () => { void reload(); };
    window.addEventListener(BRAND_CHANGED_EVENT, surChangement);
    return () => { clearTimeout(t); window.removeEventListener(BRAND_CHANGED_EVENT, surChangement); };
  }, [reload]);
  return { ...state, reload };
}

/** Complète le profil sans rien effacer (« Enregistrer dans mon profil de marque »). */
export async function fusionnerDansProfil(api: string, companyId: string, ajout: { company?: Partial<BrandCompany>; kit?: Partial<BrandKit> }): Promise<boolean> {
  try {
    const r = await brandFetch(api, `/companies/${encodeURIComponent(companyId)}/merge`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ajout) });
    if (r.ok) window.dispatchEvent(new CustomEvent(BRAND_CHANGED_EVENT));
    return r.ok;
  } catch { return false; }
}

/** Couleurs du kit dans l'ordre d'importance : principale, secondaire, accent, puis les autres. */
export function couleursOrdonnees(c: BrandCompany | null): string[] {
  const ordre = ["primary", "secondary", "accent", "text", "background", "other"];
  return [...(c?.kit?.colors ?? [])].sort((a, b) => ordre.indexOf(a.role) - ordre.indexOf(b.role)).map((x) => x.hex);
}

export const brandLang = (): "fr" | "en" => {
  try { return (localStorage.getItem("noxel-lang") || navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en"; } catch { return "fr"; }
};
