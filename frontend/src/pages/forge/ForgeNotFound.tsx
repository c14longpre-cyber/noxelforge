import { Link, useLocation } from "react-router-dom";

// Adresse inconnue : un vrai message (fr si l'adresse commence par /fr ou si la langue choisie est le français)
export default function ForgeNotFound() {
  const { pathname } = useLocation();
  let fr = pathname.startsWith("/fr");
  // forge_lang = langue choisie sur NOXEL FORGE (useForgeT) ; noxel-lang n'y est jamais écrit
  try { fr = fr || (localStorage.getItem("forge_lang") ?? localStorage.getItem("noxel-lang") ?? navigator.language ?? "").toLowerCase().startsWith("fr"); } catch { /* stockage indisponible */ }
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24, color: "#f5f5f5", textAlign: "center" }}>
      <div>
        <meta name="robots" content="noindex" />
        <h1 style={{ color: "#3ddc84", margin: "0 0 8px" }}>{fr ? "Page introuvable" : "Page not found"}</h1>
        <p style={{ color: "rgba(255,255,255,0.62)", margin: "0 0 18px" }}>
          {fr ? "Cette adresse n'existe pas sur NOXEL FORGE." : "This address does not exist on NOXEL FORGE."}
        </p>
        <Link to={fr ? "/fr/forge" : "/forge"} style={{ color: "#A855F7", fontWeight: 700 }}>
          {fr ? "Retour à l'accueil de NOXEL FORGE" : "Back to the NOXEL FORGE home page"}
        </Link>
      </div>
    </main>
  );
}
