import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import { AuthProvider } from "./auth/AuthStore";
import ForgeLanding from "./pages/forge/ForgeLanding";
import ForgeNivo from './components/ForgeNivo';
import ForgeNotFound from './pages/forge/ForgeNotFound';
const NoxelBrandHost = lazy(() => import('./components/brand/NoxelBrandProfile').then((m) => ({ default: m.NoxelBrandHost })));

const ForgeDashboard = lazy(() => import("./pages/forge/ForgeDashboard"));
const ForgeSubmit = lazy(() => import("./pages/forge/ForgeSubmit"));
const ForgePartners = lazy(() => import("./pages/forge/ForgePartners"));
const ForgePoints = lazy(() => import("./pages/forge/ForgePoints"));
const ForgeBadge = lazy(() => import("./pages/forge/ForgeBadge"));
const ForgePricing = lazy(() => import("./pages/forge/ForgePricing"));
const ForgeAdmin = lazy(() => import("./pages/forge/ForgeAdmin"));
const ForgeGuidelines = lazy(() => import("./pages/forge/ForgeGuidelines"));

function PageLoader() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
      <div style={{ color: "var(--g)", fontSize: 14, fontWeight: 700 }}>Loading...</div>
    </div>
  );
}

// Keeps <link rel="canonical"> in sync with the actual route. Without this,
// index.html's static canonical (hardcoded to "/") applied to every page,
// including /forge — telling Google that /forge wasn't the preferred URL
// and diluting its ranking credit.
function CanonicalUpdater() {
  const location = useLocation();

  useEffect(() => {
    const canonicalUrl = `https://noxelforge.com${location.pathname === "/" ? "" : location.pathname}`;
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", canonicalUrl);
  }, [location.pathname]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <CanonicalUpdater />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Navigate to="/forge" replace />} />
            <Route path="/forge" element={<ForgeLanding />} />
            <Route path="/forge/dashboard" element={<ForgeDashboard />} />
            <Route path="/forge/submit" element={<ForgeSubmit />} />
            <Route path="/forge/partners" element={<ForgePartners />} />
            <Route path="/forge/points" element={<ForgePoints />} />
            <Route path="/forge/badge" element={<ForgeBadge />} />
            <Route path="/forge/pricing" element={<ForgePricing />} />
            <Route path="/forge/admin" element={<ForgeAdmin />} />
            <Route path="/forge/guidelines" element={<ForgeGuidelines />} />
            {/* Version française des pages publiques (Loi 96) : mêmes pages, langue fr (useForgeT) */}
            <Route path="/fr" element={<Navigate to="/fr/forge" replace />} />
            <Route path="/fr/forge" element={<ForgeLanding />} />
            <Route path="/fr/forge/submit" element={<ForgeSubmit />} />
            <Route path="/fr/forge/partners" element={<ForgePartners />} />
            <Route path="/fr/forge/badge" element={<ForgeBadge />} />
            <Route path="/fr/forge/pricing" element={<ForgePricing />} />
            <Route path="/fr/forge/guidelines" element={<ForgeGuidelines />} />
            {/* Adresses courantes sans /forge, puis toute adresse inconnue : message « Page introuvable » au lieu d'une page noire (5 déc. 2026) */}
            <Route path="/admin" element={<Navigate to="/forge/admin" replace />} />
            <Route path="/dashboard" element={<Navigate to="/forge/dashboard" replace />} />
            <Route path="/pricing" element={<Navigate to="/forge/pricing" replace />} />
            <Route path="*" element={<ForgeNotFound />} />
          </Routes>
        </Suspense>
        <ForgeNivo />
        <Suspense fallback={null}><NoxelBrandHost api={import.meta.env.VITE_API_URL || 'http://localhost:3001'} module="forge" /></Suspense>
      </BrowserRouter>
      <Analytics />
    </AuthProvider>
  );
}
