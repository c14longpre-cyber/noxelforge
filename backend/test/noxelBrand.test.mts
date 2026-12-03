import { test } from "node:test";
import assert from "node:assert/strict";
import { domaineDe, ENTREPRISES_PAR_FORFAIT, hexValide, meilleurForfait, nettoyerEntreprise, nettoyerKit, resumeActivite, typeImage } from "../src/lib/noxelBrand.ts";

test("domaines nus, sans www ni chemin ; IP et localhost refusés", () => {
  assert.equal(domaineDe("https://www.NOXEL360.com/fr?x=1"), "noxel360.com");
  assert.equal(domaineDe("app.noxelspectra.com"), "app.noxelspectra.com");
  assert.equal(domaineDe("192.168.0.1"), null);
  assert.equal(domaineDe("localhost"), null);
  assert.equal(domaineDe(""), null);
});

test("entreprise nettoyée : longueurs, domaines, réseaux, courriel, partage par défaut", () => {
  const e = nettoyerEntreprise({ name: "  NOXEL  ", domains: ["noxel360.com", "www.noxel360.com", "nope"], socials: ["linkedin.com/company/noxel", "javascript:alert(1)"], contact_email: "Contact@Noxel360.com", sharing: { seo: false }, tone: { use: ["clair", "clair"] } });
  assert.equal(e.name, "NOXEL");
  assert.deepEqual(e.domains, ["noxel360.com"]);
  assert.deepEqual(e.socials, ["https://linkedin.com/company/noxel"]);
  assert.equal(e.contact_email, "contact@noxel360.com");
  assert.equal(e.sharing.seo, false);
  assert.equal(e.sharing.spectra, true);
  assert.deepEqual(e.tone.use, ["clair"]);
  assert.equal(nettoyerEntreprise({ contact_email: "pas un courriel" }).contact_email, "");
});

test("kit : couleurs HEX avec rôle, polices propres, logos seulement ceux déjà déposés", () => {
  const k = nettoyerKit({ colors: [{ role: "primary", hex: "3DDC84", name: "Vert NOXEL" }, { role: "x", hex: "#a855f7" }, { hex: "rouge" }], fonts: [{ role: "heading", family: "Inter\"; }" }], logos: { color: { url: "https://pirate.example/x.png" } } }, {});
  assert.deepEqual(k.colors, [{ role: "primary", hex: "#3ddc84", name: "Vert NOXEL" }, { role: "other", hex: "#a855f7" }]);
  assert.deepEqual(k.fonts, [{ role: "heading", family: "Inter" }]);
  assert.deepEqual(k.logos, {});
  const garde = nettoyerKit({ logos: { color: null } }, { color: { url: "https://x/1.png", type: "image/png" }, white: { url: "https://x/2.png", type: "image/png" } });
  assert.deepEqual(Object.keys(garde.logos), ["white"]);
  assert.equal(hexValide("#ABC"), "#aabbcc");
});

test("meilleur forfait entre les modules et limite d'entreprises", () => {
  assert.equal(meilleurForfait(["bronze", "Gold", null, "silver"]), "gold");
  assert.equal(meilleurForfait([]), "bronze");
  assert.equal(ENTREPRISES_PAR_FORFAIT[meilleurForfait(["diamond"])], 25);
});

test("type d'image lu dans les octets", () => {
  assert.equal(typeImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0])), "image/png");
  assert.equal(typeImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(typeImage(new TextEncoder().encode("RIFF1234WEBPVP8 ")), "image/webp");
  assert.equal(typeImage(new TextEncoder().encode("<svg onload=x>")), null);
});

test("activité : le dernier événement de chaque module et type", () => {
  const r = resumeActivite([
    { module: "seo", type: "scan.done", created_at: "2026-12-01T10:00:00Z" },
    { module: "seo", type: "scan.done", created_at: "2026-12-03T10:00:00Z" },
    { module: "forge", type: "trust.updated", created_at: "2026-12-02T10:00:00Z" },
  ]);
  assert.deepEqual(r.map((e) => `${e.module}:${e.created_at.slice(8, 10)}`), ["seo:03", "forge:02"]);
});
