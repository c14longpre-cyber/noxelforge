import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuthStore } from "../auth/authContext";
import PasskeyButton from "./PasskeyButton";
import { HudButton } from "./hud/HudButton";
import type { PublicUser } from "../types/forge";
import { avertissementNavigateurIntegre, navigateurIntegre } from "../inAppBrowser";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: object) => void;
          renderButton: (el: HTMLElement, config: object) => void;
          prompt: () => void;
        };
      };
    };
  }
}

type Props = {
  open: boolean;
  onClose: () => void;
  defaultTab?: "signin" | "email" | "magic";
};

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const API_BASE = import.meta.env.VITE_API_URL ?? "";

type Screen = "grid" | "email" | "magic";

const inputStyle: React.CSSProperties = {
  width: "100%", padding: "11px 14px", borderRadius: 8,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.04)",
  color: "#fff", fontSize: 14, fontFamily: "inherit",
  outline: "none", boxSizing: "border-box",
};

function writeStored(user: PublicUser | null | undefined) {
  // Champs publics seulement (jamais password_hash ni providerId).
  const { id, email, name, avatarUrl, provider, tier } = user ?? {};
  try { localStorage.setItem("nxl_forge_user", JSON.stringify({ id, email, name, avatarUrl: avatarUrl ?? null, provider, tier })); } catch { /* storage blocked: the session cookie still works */ }
}

export default function ForgeAccessModal({ open, onClose, defaultTab }: Props) {
  const fr = typeof document !== "undefined" && document.documentElement.lang === "fr";
  const tr = (en: string, f: string) => (fr ? f : en);
  const { loginWithGoogle, refreshAuth } = useAuthStore();
  // Navigateur d'une appli (Facebook, LinkedIn…) : Google y refuse souvent la connexion
  const inApp = navigateurIntegre();
  const googleInitialized = useRef(false);

  const [screen, setScreen] = useState<Screen>(
    defaultTab === "email" ? "email" : defaultTab === "magic" ? "magic" : "grid"
  );

  const [emailAddr, setEmailAddr] = useState("");
  const [emailPass, setEmailPass] = useState("");
  const [emailName, setEmailName] = useState("");
  const [emailMode, setEmailMode] = useState<"login" | "register">("login");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [notice, setNotice] = useState("");

  const [magicEmail, setMagicEmail] = useState("");
  const [magicStatus, setMagicStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [magicMessage, setMagicMessage] = useState("");

  useEffect(() => {
    if (!open || !GOOGLE_CLIENT_ID || screen !== "grid") return;
    function initGoogle() {
      if (!window.google?.accounts?.id || googleInitialized.current) return;
      googleInitialized.current = true;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response: { credential: string }) => {
          try { await loginWithGoogle(response.credential); onClose(); }
          catch (err) { console.error("Google login failed:", err); }
        },
      });
    }
    if (!window.google?.accounts) {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true; script.defer = true;
      script.onload = initGoogle;
      document.head.appendChild(script);
    } else { initGoogle(); }
  }, [open, loginWithGoogle, onClose, screen]);

  const handleGoogleClick = () => {
    if (window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
    } else {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.onload = () => {
        if (window.google?.accounts?.id) {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: async (response: { credential: string }) => {
              try { await loginWithGoogle(response.credential); onClose(); }
              catch (err) { console.error("Google login failed:", err); }
            },
          });
          window.google.accounts.id.prompt();
        }
      };
      document.head.appendChild(script);
    }
  };

  const handleMagicLink = async () => {
    if (!magicEmail.trim()) return;
    setMagicStatus("loading");
    try {
      const res = await fetch(API_BASE + "/api/auth/magic/request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: magicEmail.trim() }),
      });
      const data = await res.json();
      if (data.ok) { setMagicStatus("sent"); }
      else { setMagicStatus("error"); setMagicMessage(data.error || tr("Failed to send link", "Échec de l'envoi du lien")); }
    } catch { setMagicStatus("error"); setMagicMessage(tr("Server error. Please try again.", "Erreur du serveur. Réessayez.")); }
  };

  const handleEmailAuth = async () => {
    if (!emailAddr.trim() || !emailPass.trim()) { setEmailError(tr("Email and password required", "Courriel et mot de passe requis")); return; }
    setEmailLoading(true); setEmailError("");
    try {
      const endpoint = emailMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const body: { email: string; password: string; name?: string } = { email: emailAddr.trim(), password: emailPass };
      if (emailMode === "register" && emailName.trim()) body.name = emailName.trim();
      const res = await fetch(API_BASE + endpoint, {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error);
      // Sign-up: the account is created when the e-mailed link is opened
      if (data.pending) { setNotice(data.message || tr("Check your inbox to confirm your account.", "Vérifiez votre boîte de réception pour confirmer votre compte.")); return; }
      window.location.reload();
    } catch (e) { setEmailError((e as Error).message || tr("Authentication failed", "Échec de la connexion")); }
    finally { setEmailLoading(false); }
  };

  if (!open) return null;
  const overlayRoot = document.getElementById("overlay-root") || document.body;

  const providers = [
    {
      id: "google", label: "Google", comingSoon: false, onClick: handleGoogleClick,
      icon: <svg width="32" height="32" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.042.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>,
    },
    {
      id: "microsoft", label: "Microsoft", comingSoon: false,
      onClick: () => { window.location.href = API_BASE + "/api/auth/microsoft/start"; },
      icon: <svg width="32" height="32" viewBox="0 0 24 24"><rect x="1" y="1" width="10.5" height="10.5" fill="#F25022"/><rect x="12.5" y="1" width="10.5" height="10.5" fill="#7FBA00"/><rect x="1" y="12.5" width="10.5" height="10.5" fill="#00A4EF"/><rect x="12.5" y="12.5" width="10.5" height="10.5" fill="#FFB900"/></svg>,
    },
    {
      id: "linkedin", label: "LinkedIn",
      onClick: () => { window.location.href = `${API_BASE}/api/auth/linkedin/start`; },
      icon: <svg width="32" height="32" viewBox="0 0 24 24"><path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>,
    },
    {
      id: "github", label: "GitHub",
      onClick: () => { window.location.href = `${API_BASE}/api/auth/github/start`; },
      icon: <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/></svg>,
    },
  ];

  // A JSX element, not a component declared during render (it would be remounted on every render)
  const backBtn = (
    <button type="button" onClick={() => setScreen("grid")} style={{
      background: "none", border: "none", color: "rgba(255,255,255,0.4)",
      cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 600,
      display: "flex", alignItems: "center", gap: 6, marginBottom: 20, padding: 0,
    }}>{tr("Back", "Retour")}</button>
  );

  return createPortal(
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 2147483647,
      background: "radial-gradient(circle at 30% 20%, rgba(61,220,132,0.08), transparent 30%), radial-gradient(circle at 75% 30%, rgba(112,42,165,0.08), transparent 30%), rgba(2,6,15,0.85)",
      backdropFilter: "blur(12px)", display: "grid", placeItems: "center", padding: 24,
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: "100%", maxWidth: 500, borderRadius: 24, padding: "32px 28px 28px",
        background: "linear-gradient(180deg, rgba(10,16,26,0.98), rgba(6,10,18,0.99))",
        boxShadow: "0 0 0 1px rgba(61,220,132,0.18), 0 0 60px rgba(61,220,132,0.08)",
        position: "relative",
      }}>
        <div style={{
          position: "absolute", top: 0, left: "10%", right: "10%", height: 1,
          background: "linear-gradient(90deg, transparent, rgba(61,220,132,0.7), transparent)",
          boxShadow: "0 0 16px rgba(61,220,132,0.4)", borderRadius: "0 0 8px 8px",
        }} />

        <button type="button" onClick={onClose} style={{
          position: "absolute", top: 16, right: 16, width: 36, height: 36, borderRadius: 10,
          background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)",
          color: "rgba(255,255,255,0.5)", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
        }}>X</button>

        {screen === "grid" && (
          <>
            <div style={{ marginBottom: 22 }}>
              <h2 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: "#fff", lineHeight: 1.1 }}>{tr("Access NOXEL FORGE", "Accéder à NOXEL FORGE")}</h2>
              <p style={{ margin: "8px 0 0", fontSize: 13, color: "rgba(255,255,255,0.45)" }}>{tr("Secure authentication for your account.", "Connexion sécurisée à votre compte.")}</p>
            </div>

            {inApp && (
              <p role="note" style={{ margin: "0 0 14px", padding: "10px 12px", borderRadius: 10, border: "1px solid rgba(255,183,77,0.45)", background: "rgba(255,183,77,0.08)", color: "#ffd59a", fontSize: 13, lineHeight: 1.45 }}>
                {avertissementNavigateurIntegre(inApp, /^fr\b/i.test(navigator.language || ""))}
              </p>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              {providers.map((p) => (
                <button key={p.id} type="button" onClick={p.comingSoon ? undefined : p.onClick}
                  disabled={p.comingSoon}
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                    gap: 6, padding: "18px 10px", borderRadius: 14,
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(61,220,132,0.15)",
                    cursor: p.comingSoon ? "not-allowed" : "pointer",
                    opacity: p.comingSoon ? 0.45 : 1,
                    transition: "all 0.15s", position: "relative",
                  }}
                  onMouseEnter={(e) => { if (!p.comingSoon) (e.currentTarget as HTMLButtonElement).style.background = "rgba(61,220,132,0.08)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.04)"; }}
                >
                  <div>{p.icon}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{p.label}</div>
                  {p.comingSoon && (
                    <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.4)", letterSpacing: 0.5 }}>COMING SOON</div>
                  )}
                </button>
              ))}
            </div>

            <PasskeyButton
              onSuccess={(u) => { writeStored(u); void refreshAuth(); onClose(); }}
              onError={(msg) => setNotice(msg)}
              onPending={(msg) => setNotice(msg)}
            />
            {notice && <div role="status" style={{ fontSize: 12, color: "#3ddc84", padding: "8px 12px", marginTop: 8, background: "rgba(61,220,132,0.08)", borderRadius: 8, border: "1px solid rgba(61,220,132,0.2)" }}>{notice}</div>}

            <button type="button" onClick={() => setScreen("magic")} style={{
              width: "100%", padding: "11px", borderRadius: 12, marginTop: 8,
              background: "rgba(61,220,132,0.07)", border: "1px solid rgba(61,220,132,0.2)",
              color: "#3ddc84", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "all 0.15s",
            }}>
              {tr("Sign in with Magic Link (no password)", "Se connecter par lien magique (sans mot de passe)")}
            </button>

            <button type="button" onClick={() => setScreen("email")} style={{
              width: "100%", padding: "11px", borderRadius: 12, marginTop: 8,
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)",
              color: "rgba(255,255,255,0.65)", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "all 0.15s",
            }}>
              {tr("Sign in with email / password", "Se connecter avec courriel et mot de passe")}
            </button>
          </>
        )}

        {screen === "magic" && (
          <>
            {backBtn}
            <h2 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 900, color: "#fff" }}>{tr("Magic Link", "Lien magique")}</h2>
            <p style={{ margin: "0 0 20px", fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.5 }}>
              {tr("Enter your email and we will send you a secure login link.", "Entrez votre courriel et nous vous enverrons un lien de connexion sécurisé.")}
            </p>
            {magicStatus === "sent" ? (
              <div style={{ padding: "24px", borderRadius: 12, textAlign: "center", background: "rgba(61,220,132,0.07)", border: "1px solid rgba(61,220,132,0.25)" }}>
                <div style={{ color: "#3ddc84", fontWeight: 800, fontSize: 16, marginBottom: 8 }}>{tr("Check your inbox!", "Vérifiez votre boîte de réception!")}</div>
                <div style={{ color: "rgba(255,255,255,0.55)", fontSize: 13 }}>
                  {tr("We sent a login link to", "Nous avons envoyé un lien de connexion à")} <strong style={{ color: "#fff" }}>{magicEmail}</strong>{tr(". It expires in 15 minutes.", ". Il expire dans 15 minutes.")}
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <input type="email" value={magicEmail} onChange={(e) => setMagicEmail(e.target.value)}
                  placeholder={tr("your@email.com", "vous@exemple.com")} onKeyDown={(e) => e.key === "Enter" && handleMagicLink()} style={inputStyle} />
                {magicMessage && <div style={{ fontSize: 12, color: "#ff5c7a", padding: "8px 12px", background: "rgba(255,92,122,0.08)", borderRadius: 8, border: "1px solid rgba(255,92,122,0.2)" }}>{magicMessage}</div>}
                <HudButton action="continue" compact label={tr("Send Magic Link", "Envoyer le lien magique")} busy={magicStatus === "loading"} busyLabel={tr("Sending...", "Envoi…")}
                  disabled={!magicEmail.trim()} onClick={handleMagicLink} style={{ color: "#fff" }} />
              </div>
            )}
          </>
        )}

        {screen === "email" && (
          <>
            {backBtn}
            <h2 style={{ margin: "0 0 18px", fontSize: 22, fontWeight: 900, color: "#fff" }}>{tr("Sign in with email", "Se connecter par courriel")}</h2>
            <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.04)", borderRadius: 10, padding: 4, marginBottom: 14 }}>
              {(["login", "register"] as const).map((m) => (
                <button key={m} type="button" onClick={() => { setEmailMode(m); setEmailError(""); }} style={{
                  flex: 1, padding: "8px", borderRadius: 7, border: "none", cursor: "pointer",
                  fontFamily: "inherit", fontWeight: 700, fontSize: 13, transition: "all 0.15s",
                  background: emailMode === m ? "rgba(61,220,132,0.15)" : "transparent",
                  color: emailMode === m ? "#3ddc84" : "rgba(255,255,255,0.4)",
                }}>{m === "login" ? tr("Sign In", "Se connecter") : tr("Create Account", "Créer un compte")}</button>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {emailMode === "register" && <input type="text" value={emailName} onChange={(e) => setEmailName(e.target.value)} placeholder={tr("Your name", "Votre nom")} style={inputStyle} />}
              <input type="email" value={emailAddr} onChange={(e) => setEmailAddr(e.target.value)} placeholder={tr("your@email.com", "vous@exemple.com")} onKeyDown={(e) => e.key === "Enter" && handleEmailAuth()} style={inputStyle} />
              <input type="password" value={emailPass} onChange={(e) => setEmailPass(e.target.value)} placeholder={tr("Password (min 6 characters)", "Mot de passe (6 caractères minimum)")} onKeyDown={(e) => e.key === "Enter" && handleEmailAuth()} style={inputStyle} />
              {notice && <div role="status" style={{ fontSize: 12, color: "#3ddc84", padding: "8px 12px", background: "rgba(61,220,132,0.08)", borderRadius: 8, border: "1px solid rgba(61,220,132,0.2)" }}>{notice}</div>}
              {emailError && <div style={{ fontSize: 12, color: "#ff5c7a", padding: "8px 12px", background: "rgba(255,92,122,0.08)", borderRadius: 8, border: "1px solid rgba(255,92,122,0.2)" }}>{emailError}</div>}
              <HudButton action={emailMode === "login" ? "continue" : "new-project"} compact
                label={emailMode === "login" ? tr("Sign In", "Se connecter") : tr("Create Account", "Créer un compte")} busy={emailLoading} busyLabel={tr("Please wait...", "Un instant…")}
                onClick={handleEmailAuth} style={{ color: "#fff" }} />
            </div>
          </>
        )}

        <p style={{ margin: "20px 0 0", fontSize: 11, color: "rgba(255,255,255,0.2)", textAlign: "center" }}>
          {tr("By signing in you agree to our Terms of Service. We never sell your data.", "En vous connectant, vous acceptez nos conditions d'utilisation. Nous ne vendons jamais vos données.")}
        </p>
      </div>
    </div>,
    overlayRoot
  );
}
