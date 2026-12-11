import { useState } from "react";
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { HudButton } from "./hud/HudButton";
import type { PublicUser } from "../types/forge";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

type Props = {
  onSuccess: (user: PublicUser) => void;
  onError: (msg: string) => void;
  onPending?: (msg: string) => void;
};

export default function PasskeyButton({ onSuccess, onError, onPending }: Props) {
  const fr = typeof document !== "undefined" && document.documentElement.lang === "fr";
  const tr = (en: string, f: string) => (fr ? f : en);
  const [mode, setMode] = useState<"idle" | "register">("idle");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "11px 14px", borderRadius: 8,
    border: "1px solid rgba(255,255,255,0.12)",
    background: "rgba(255,255,255,0.04)",
    color: "#fff", fontSize: 14, fontFamily: "inherit",
    outline: "none", boxSizing: "border-box", marginBottom: 10,
  };

  const handleLogin = async () => {
    setLoading(true);
    try {
      const startRes = await fetch(API_BASE + "/api/auth/passkey/login/start", { method: "POST" });
      const startJson = await startRes.json();
      const credential = await startAuthentication({ optionsJSON: startJson.options });
      const finishRes = await fetch(API_BASE + "/api/auth/passkey/login/finish", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credential }),
      });
      const data = await finishRes.json();
      if (data.ok && data.pending) {
        // New account: confirmed by the link e-mailed to the address
        setMode("idle");
        onPending?.(data.message || tr("Check your inbox to confirm your account.", "Vérifiez votre boîte de réception pour confirmer votre compte."));
      } else if (data.ok) {
        onSuccess(data.user);
      } else {
        onError(data.error || tr("Passkey login failed", "Échec de la connexion par clé d'accès"));
      }
    } catch (e) {
      onError((e as Error).message || tr("Passkey login failed", "Échec de la connexion par clé d'accès"));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!email.trim()) return;
    setLoading(true);
    try {
      const startRes = await fetch(API_BASE + "/api/auth/passkey/register/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const startJson = await startRes.json();
      const credential = await startRegistration({ optionsJSON: startJson.options });
      const finishRes = await fetch(API_BASE + "/api/auth/passkey/register/finish", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), credential: credential }),
      });
      const data = await finishRes.json();
      if (data.ok) {
        onSuccess(data.user);
      } else {
        onError(data.error || tr("Passkey registration failed", "Échec de la création de la clé d'accès"));
      }
    } catch (e) {
      onError((e as Error).message || tr("Passkey registration failed", "Échec de la création de la clé d'accès"));
    } finally {
      setLoading(false);
    }
  };

  if (mode === "idle") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <HudButton action="continue" compact label={tr("Sign in with Passkey", "Se connecter avec une clé d'accès")} busy={loading} busyLabel="Authenticating..."
          onClick={handleLogin} style={{ color: "#fff" }} />
        <button
          type="button"
          onClick={() => setMode("register")}
          style={{
            background: "none", border: "none", color: "rgba(193,140,255,0.6)",
            fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 600,
            textAlign: "center", textDecoration: "underline", textUnderlineOffset: 3,
          }}
        >
          {tr("Create a new passkey", "Créer une nouvelle clé d'accès")}
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={tr("your@email.com", "vous@exemple.com")}
        onKeyDown={(e) => e.key === "Enter" && handleRegister()}
        style={inputStyle}
      />
      <HudButton action="new-project" compact label={tr("Create Passkey", "Créer la clé d’accès")} busy={loading} busyLabel={tr("Setting up...", "Préparation…")}
        disabled={!email.trim()} onClick={handleRegister} style={{ color: "#fff" }} />
      <button
        type="button"
        onClick={() => setMode("idle")}
        style={{
          background: "none", border: "none", color: "rgba(255,255,255,0.4)",
          fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 600,
          textAlign: "center",
        }}
      >
        {tr("Back", "Retour")}
      </button>
    </div>
  );
}
