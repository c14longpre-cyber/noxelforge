# NOXEL FORGE — Claude Code Agents

Backlink exchange & matchmaking SaaS (Trust Score Forge). This file enables specialized agents to review, test, and fix the entire codebase.

## Project Structure

```
noxelforge/
├── backend/                    Node.js + Express + TypeScript on Railway (api.noxelforge.com)
│   ├── src/
│   │   ├── services/forge/     Matchmaking, trustScore, badgeChecker, alfred (AI reviewer), stripe
│   │   ├── controllers/forge/  Submissions, members, matchmaking endpoints
│   │   ├── routes/forge/       Forge routes (matchmaking, stripe)
│   │   ├── routes/auth.*       OAuth flows (GitHub, Microsoft, LinkedIn, Magic Link, Passkeys, Email)
│   │   ├── cron/               forgeBadgeCron (daily 9AM Toronto: all members on the 1st/15th, members in grace the other days; 7-day grace)
│   │   ├── middleware/         requireAuth (all endpoints auth-gated)
│   │   ├── lib/                supabaseClient.ts
│   │   └── services/           emailService, session, userStore
│   └── package.json           Dependencies (Express, Stripe, Supabase, Anthropic SDK)
│
└── frontend/                   React + Vite + TypeScript on Vercel (noxelforge.com)
    ├── src/
    │   ├── App.tsx            Main dashboard + routing
    │   ├── pages/             Forge pages (ForgePartners, ForgeSubmissions, ForgeDashboard)
    │   ├── components/        ForgeAccessModal, NoxelInterface, PasskeyButton
    │   ├── auth/              AuthStore (GitHub, Microsoft, LinkedIn, Magic, Passkeys, Email/Password)
    │   ├── hooks/             useForgeT (tier data hook)
    │   ├── api/               API client (rest calls to backend)
    │   └── config/            Pricing tiers (Bronze/Silver/Gold/Platinum/Diamond)
    │
    └── public/
        ├── index.html         Main entry (Vite)
        ├── assets/            NOXEL branding, tier badges
        └── locales/           i18n translations
```

## Critical Rules & Non-Negotiables

### 1. Trust Score Integrity
- **6-signal scoring model**: Technical (25), Authority (25), Spam (20), Content (15), Age (10), Frequency (5) = /100
- **Score source**: `trustScore.service.ts` is single source of truth; no hardcoding elsewhere
- **Signal weights immutable**: Each signal's weight never changes mid-calculation
- **Score validation**: All scores must be ∈ [0, 100]; reject or clamp out-of-bounds values
- **Server-side signals** (`trustScoreServeur.ts`): the member never sends a signal value. Technical → NOXEL SEO full-scan (`scores.tech`, dated by the scan's `scannedAt`, refused if older than 30 days; a failure counts 0 with a reason; a usable scan sets `scan_complete`); Age → RDAP; Frequency → sitemap.xml, else RSS/Atom; Content → Alfred; Authority & Spam → admin entry (`POST /api/forge/admin/trust-score/:userId`, admins listed in `FORGE_ADMIN_EMAILS`). Each signal stores its source, date and failure reason in `forge_trust_scores.signaux_sources`; collected values are cached 30 days. Badge and NOXEL SEO scan are not required to submit: members only get non-blocking reminders (`rappels`). Without both admin values the score is `en_attente` (shown as "awaiting verification", never 0). Silver starts at 40.
- **Alfred AI reviewer**: Uses `ALFRED_MODEL` (default claude-sonnet-4-6, then claude-sonnet-5-5 if that model is retired); the verdict JSON is read even when wrapped in a sentence; a technical failure is stored as rejected with "Analyse indisponible" (cause in the Railway logs, `[Alfred] Erreur`) and the member sees the reason under the submission. Autonomous validation of submissions per Trust Score Forge rules

### 2. Tier & Pricing Integrity
- **5 tiers**: Bronze (free, limited submissions), Silver ($20 CAD/mo), Gold ($40 CAD/mo), Platinum ($60 CAD/mo), Diamond ($80 CAD/mo); annual 199 / 399 / 599 / 799 CAD. Prices are in Canadian dollars since 2026-10-27: new checkouts use the CAD Stripe prices given by `FORGE_PRICE_<TIER>_<MONTHLY|ANNUAL>`; the former USD price ids stay in `FORGE_PRICES_USD` so existing subscriptions are still recognized
- **Submission caps**: Tier-dependent daily/monthly limits in badge.routes or submission controller
- **Pricing discounts**: 17% annual discount, 20% loyalty discount (configurable in Stripe Dashboard)
- **Refund policy**: 14-day no-questions-asked (legal requirement, not negotiable)
- **Payment flow**: Stripe integration via stripe.forge.service.ts + stripe.forge.routes.ts
- **One subscription per member**: `/checkout` refuses a second one (409 `already_subscribed`) and reuses the member's Stripe customer; plan changes, cancellation, card and invoices go through the Stripe customer portal (`POST /api/forge/stripe/portal`, "Manage subscription" on the dashboard; portal options are set in the Stripe dashboard)
- **Subscription status**: active/trialing → paid tier; past_due/incomplete → unchanged; unpaid/canceled/incomplete_expired/paused → bronze; an unknown price never downgrades

### 3. Badge System (Forge-Specific)
- **Badge lifecycle**: 
  1. User registers/verifies domain → badge.routes issues provisional badge
  2. Cron job (daily 9AM Toronto; full check on the 1st/15th, grace members every day) triggers badgeChecker → Alfred review → Trust Score update
  3. Badge states (`forge_badges.statut`): non_verifie → verifie → grace (7 days, badge missing) → suspendu; back to verifie as soon as the badge is detected again. There is no separate "published" state: a member is public (directory, `/api/trust-score`) while the badge is `verifie`
- **Anti-spoofing / domain ownership** (`domainOwnership.ts`): a member's domain is public (matchmaking, directory, public Trust Score, exchanges, submissions, Trust Score recalculation) only once proven by a meta tag `noxel-forge-verification`, the file `/.well-known/noxel-forge-verification.txt` or a DNS TXT record, with a per-member token (`jetonDomaine`); `POST /api/forge/members/domain/verify`; one member per proven domain (unique partial index on `forge_members.domaine`). A submission must be a page of the member's proven domain
- **Several sites per account** (Nov 18, 2026, `services/forge/sites.service.ts`, table `forge_sites`, migration `backend/supabase/migrations/20261118_forge_sites.sql`, run by hand): the first site stays in `forge_members`; the others are in `forge_sites` (`GET/POST /api/forge/sites`, `POST /api/forge/sites/verify`, `DELETE /api/forge/sites/:domaine`, "My sites" on the dashboard, `components/MySites.tsx`). Sites in all, first included: Bronze 1, Silver 1, Gold 3, Platinum 10, Diamond 25 (`SITES_PAR_FORFAIT`, shown on the pricing cards and in route-pages.mjs: keep in sync; same numbers for NOXEL SEO badges). Each site proves its domain with its own token; a proven domain belongs to one account across both tables. A submission may be a page of any proven site of the account. Trust Score, badge and exchanges still use the first site. A plan downgrade keeps existing sites but blocks adding new ones
- **Badge cron**: forgeBadgeCron.ts runs daily (full check on the 1st/15th, grace members the other days); failure = alert user, no auto-retry
- **Badge revocation**: Blacklist system for spam/abuse (via spamGate.service.ts)

### 4. Matchmaking Engine
- **Algorithm inputs**:
  - Niche proximity (content categories must overlap)
  - Trust Score difference (within acceptable range, e.g., ±20 points)
  - Recent activity (engagement frequency)
  - Freshness (score recalculated within 30 days)
  - Acceptance probability (machine-learned likelihood of match success)
- **Output contract**: Returns list of suggested partners sorted by match score (highest first)
- **Endpoint**: `GET /api/forge/matchmaking/suggestions?limit=20` (auth required, returns array)
- **Exchanges** (`exchanges.service.ts`, table `forge_exchanges`): propose → accepte → publie (a side declared online) → verifie (both links verified by the server: the declared page must be on the member's own domain and contain a link to the partner's domain); terminal refuse / expire (14 days to accept, 60 days to verify both links) / rompu (a verified link missing for more than a 7-day grace, checked by forgeExchangeCron daily 10AM Toronto). Only `verifie` is a completed exchange; no Forge Points for exchanges (decision 2026-10-20). Bronze cannot propose or accept. The matchmaking no longer suggests a partner with an exchange in progress or verified

### 5. Data Integrity (Supabase)
- **Core tables**:
  - `forge_members`: id, user_id (FK users), domain, trust_score, niche, badge_installe, statut, created_at, updated_at
  - `badge_clients`: id, domain (unique), trust_score, description, category, verified_at, issued_at, expires_at
  - `forge_submissions`: id, domain, content_url, niche, status, trust_score_candidate, alfred_notes, user_email, created_at
  - `forge_exchanges`: id, membre_a (proposer), membre_b, statut, url_a, url_b, verifie_a, verifie_b, propose_at, accepte_at, verifie_at, termine_at, grace_expire_at, raison (one active exchange per pair)
- **Foreign key constraints**: Strict (8 FK constraints applied; tier_abonnement field unified to match tier_forge naming)
- **No orphans**: Always verify FK integrity before writes

### 6. Auth System (5 Methods)
- **Methods**: Google OAuth, Microsoft OAuth, LinkedIn OAuth, Magic Link, Email/Password, Passkeys/WebAuthn
- **WebAuthn**: Domain-scoped RP_ID — Forge passkeys ≠ SEO passkeys (by design)
- **Session pattern**: Reuses NSE cookie+JWT architecture
- **requireAuth middleware**: Wraps all protected routes; returns 401 if missing/expired token
- **Cross-domain auth**: Cookie scope carefully set for noxelforge.com (not noxelseo.com)
- **Never attach a login to someone else's account** (`userStore.connecterOuCreer`, table `users` shared with NOXEL SEO): a login opens an existing account of the same e-mail only if the provider vouches for the e-mail (Google `email_verified`, magic link, GitHub verified, LinkedIn `email_verified`) and that account's provider is proven (never Microsoft, whose `mail` is unverified). Password and passkey sign-ups create the account only when the e-mailed link (signed 24 h token, `signerJeton`) is opened; adding a passkey to an existing account needs that account's session. Rate limits in `middleware/authLimiter.ts`
- **Outbound requests to member URLs**: always `safeFetch` / `fetchSur` (`lib/safeFetch.ts`), never `fetch()` (private, local and metadata addresses refused); `normaliserDomaine` refuses IP addresses

### 7. Stripe Integration
- **Products**: Pre-created in Stripe Dashboard (Bronze/Silver/Gold/Platinum/Diamond)
- **Subscription webhook**: Handles subscription.created, subscription.updated, subscription.deleted
- **Credit system**: Anthropic SDK costs credited against user's tier
- **Refunds (automatic)**: a subscription cancelled within 14 days of its start gets its last paid invoice refunded through Stripe (`remboursement.service.ts`), once per subscription (`forge_refunds`, idempotency key `forge-refund-<sub>`) and once per customer: a later subscription cancelled within 14 days is stored `deja_rembourse` and keeps its paid period. A cancel-at-period-end requested within the 14 days is turned into an immediate cancellation so the refund happens. Stripe refusals are stored as `echec`; outages make the webhook answer 500 so Stripe retries
- **Shared Stripe account**: the webhook may receive NOXEL SEO and NOXEL SPECTRA events. Forge acts (tier, immediate cancellation, 14-day refund) only on its own objects: `metadata.product = "forge"` (set on checkout sessions and subscriptions since 2026-10-31), else a Forge price (`tierDuPrix`), else the `badgeInstalle` key of former Forge checkouts (`sessionForge` / `abonnementForge` in stripe.forge.service.ts)
- **NOXEL SSO 1.1 (connexion entre les sites)** : `noxelSso.ts` identique dans les backends (seo `src/shared/`, forge `src/lib/`, spectra `src/account/`, marketing `src/lib/`) et les frontends (`src/noxelSso.ts`). Un lien `lienSso(API, site, chemin)` passe par `GET /api/auth/sso/go` de l'API d'ici, qui ouvre l'autre site avec `?nxsso=<jeton>` (HMAC `NOXEL_SSO_SECRET`, même valeur sur les 3 services, 60 s, usage unique, un seul site visé) ; la page d'arrivée l'envoie à sa propre API (`POST /api/auth/sso/accept`, JSON seulement) avant de lire la session. Jamais de remplacement d'une session d'un autre compte ; chemin de retour toujours relatif (`cheminSur`). Sans secret : le lien ouvre simplement l'autre site. Liens : menu du compte des 3 sites (et « Optimiser dans NOXEL SPECTRA » de NOXEL SEO).
- **Access codes** (`services/forge/codesAcces.service.ts`, logic in `lib/codesAcces.ts`, same file in noxelspectra): admins create NXF- codes on /forge/admin (`GET/POST /api/forge/admin/codes`), members redeem them on the dashboard (`POST /api/forge/codes/redeem`, Forge membership required). Shared `access_codes` table with `product = 'forge'` (NOXEL SEO ignores those codes). A time-limited code sets `forge_members.tier_expires_at` / `tier_after_expiry`; `forgeOffresCron` (hourly) puts the member back; a Stripe checkout or plan change clears the offer (`effacerOffre`). A code never lowers a plan. Migration: noxelseo `backend/supabase/migration_2026-11-17_access_codes_modules.sql` (run by hand)
- **Nivo (support assistant)**: `components/NivoChat.tsx` + `nivo.css` (identical copies from NOXEL SEO), mounted by `components/ForgeNivo.tsx` in App; it calls the NOXEL SEO API (`site: "forge"`, FORGE facts in noxelseo `backend/src/support/knowledge.ts`: keep them in sync with this file), hence `noxelseo-production.up.railway.app` in the CSP connect-src of vercel.json
- **Testing**: Use Stripe test keys in .env.example; switch to live keys in production

### 8. Known Gotchas & Pièges
- **Supabase JS client**: `insert()`, `update()` return `{ error }` on failure (no exception); must check explicitly
- **Cron timezone**: forgeBadgeCron hardcoded to 9AM EST; adjust if company moves timezones
- **Alfred API costs**: Each submission review calls claude-sonnet-4-6 API; monitor Anthropic account credits
- **WebAuthn domains**: Changing domain breaks all existing passkeys (security requirement)
- **Spam gate**: spamGate.service.ts runs asynchronously; may not catch all spam before publication
- **CORS origin**: Mismatch between .env CORS_ORIGIN and actual deploy URL breaks browser requests
- **Unknown addresses** (Dec 5, 2026): `/admin`, `/dashboard`, `/pricing` redirect to their `/forge/...` page; any other unknown route shows `pages/forge/ForgeNotFound.tsx` (fr/en, noindex) instead of a black page
- **Age of a site on a hosting platform** (Dec 5, 2026, `signals/rdap.ts`): for a subdomain of `PLATEFORMES` (blogspot.com, wordpress.com, github.io, netlify.app…) the age is the first Internet Archive capture (`source: 'wayback'`), never the platform's registration date; an old cached RDAP age of such a site is collected again
- **Build types in dependencies** (Dec 3, 2026): TypeScript and every `@types/*` the build needs are in `dependencies`, not `devDependencies`, so `npm install` with `NODE_ENV=production` (Railway) still compiles. NOXEL MARKETING failed on Dec 3 with TS7016 for that reason; keep new build-time packages there too

- **Network guidelines** (`/forge/guidelines`, `pages/forge/ForgeGuidelines.tsx` fr/en + static text in `scripts/route-pages.mjs`): sites refused whatever their niche (sexual content/nudity, violence, weapons sales, drugs, gambling, hate, scams, illegal activities, dangerous misinformation, link manipulation); legal regulated activities that inform without promoting stay accepted (e.g. sport shooting club). The same list is in the Alfred prompt (`alfred.forge.service.ts`): change both together. Choosing the niche "Other" (submit form and join form) asks for the niche in a text field (sent as `Other: <text>`, 60 chars, server cap 80) and shows the guidelines notice

### 8b. Public pages and canonical
- `/` redirects to `/forge` (301), so the home canonical is `https://noxelforge.com/forge`
- `/forge/pricing`, `/forge/partners`, `/forge/submit`, `/forge/badge` get their own HTML at build time (`frontend/scripts/route-pages.mjs`, run after `vite build`): title, description, canonical, og/twitter, breadcrumb and fallback text of the page; `frontend/vercel.json` rewrites them before the SPA catch-all. `CanonicalUpdater` (App.tsx) only fixes the canonical after React starts, which a crawler reading raw HTML never sees. A new public page goes in ROUTE_PAGES, the rewrite and `public/sitemap.xml`; keep its prices in sync with ForgePricing.tsx
- **French version (Loi 96, Nov 21, 2026)**: every public page also exists in French: `/fr/forge`, `/fr/forge/pricing|partners|submit|badge|guidelines` (static text in `frontend/scripts/route-pages-fr.mjs`, `<html lang="fr">`, own canonical). Each English page and its French twin point to each other with hreflang en / fr / x-default (= English) and a visible link in the static footer; the English home is now `/forge.html` (rewrite) so index.html stays generic for the app routes. `frontend/public/sitemap.xml` lists both languages with xhtml:link alternates. In the app, `/fr/...` routes render the same pages in French (`useForgeT` forces fr on a /fr address), and changing language on a public page opens that page in the other language. A change of price, rule or promise on a public page is made in both languages
- Partners page: the "Recommended for you" block is shown (and fetched) only for a signed-in member, so visitors get no layout shift

### 9. Look commun NOXEL Shell 1.3 (1.2.1 : textes discrets à 62 % de blanc, contraste 4,5:1)
- `frontend/src/noxel-shell.css` is copied identically into noxel360, noxelforge and noxelspectra (model: NOXEL SEO); any change goes everywhere with a version bump in its header
- Shell 1.3 (Nov 14, 2026): "Search app or guides" field in the top bar between Alfred and the pills, like NOXEL SEO: `src/nx-search.js` (NOXEL Search, identical in the 3 repos, no outside call, index loaded on first use) through `components/NxSearch.tsx`; Forge's index is the hand-written `public/search-index.json` (app pages, privacy, other modules): add a public page there too
- Header: `components/ForgeTopbar.tsx` on every page (logo · nav · Submit · language · tier medal · account menu with the Stripe portal); the tier medal shows for every signed-in account once the member status is read (Bronze when no paid plan or not yet a member), like NOXEL SEO; footer: `components/Footer.tsx` (same file as NOXEL360); pricing page uses `.nx-pricing-grid` / `.nx-pcard`
- Module names always uppercase: NOXEL360, NOXEL SEO, NOXEL FORGE, NOXEL NEXUS, NOXEL SPECTRA
- Shell 1.1 (Nov 13, 2026): same top bar on the 4 sites, NOXEL SEO included; logo in a 150 × 150 px box at 100 % zoom (`.nx-bar__logo`, 46 px on mobile); the bar is no longer sticky (166 px). Alfred (`public/alfred-header.webp`, `.nx-bar__mascot`, defined in noxel-shell.css since 1.2) stands in the bar before the right-hand pills, hidden under 1100 px, like Chroma in SPECTRA and Noxel in NOXEL SEO

## Agent Roles

### 🧪 `testeur_forge` — Test & Validation Agent
**Access**: Full codebase read, test runners, API client, Stripe test keys (no real deployments)

**Responsibilities**:
- Test matchmaking algorithm (input → sorted partner list)
- Validate Trust Score calculations (6-signal model)
- Verify tier submission caps are enforced
- Test Auth flows (all 5 methods: Google, Microsoft, LinkedIn, Magic, Passkeys)
- Test Stripe subscription workflows (create → update → cancel)
- Verify badge cron runs and Alfred reviews submissions
- Check domain ownership verification flow
- Test anti-spam detection (spamGate.service.ts)
- Validate email notifications (submission confirmations, badge status, refunds)
- Test Supabase FK constraints (no orphans allowed)

**Reports**: Matchmaking accuracy, tier enforcement, auth success rate, Stripe reconciliation, data integrity

---

### 🔍 `relecteur_forge` — Code Review Agent
**Access**: Full codebase read+write, no deployments, can commit with approval

**Responsibilities**:
- Review matchmaking algorithm for fairness (niche proximity, score delta, freshness)
- Audit Trust Score service (trustScore.service.ts) for correctness
- Check API route contracts (forge.routes.ts, stripe.forge.routes.ts)
- Verify Supabase schema + FK constraints
- Review Auth middleware and OAuth implementations
- Fix structural errors (missing exports, type mismatches, route binding)
- Validate TypeScript compilation (tsconfig.json rules)
- Check Stripe webhook signature verification
- Review Alfred AI service integration (claude-sonnet-4-6 calls, prompt quality)
- Audit badge cron logic and grace period handling
- Check environment variable usage (.env.example coverage)

**Fixes**: Type errors, missing handlers, algorithm bugs, payment flow breaks, auth failures

---

### ✍️ `redacteur_forge` — Copy & Localization Agent
**Access**: Frontend text, UI strings, localization files

**Responsibilities**:
- Write/review French UI copy (component labels, error messages, modal text)
- Manage tier descriptions and pricing tier copy
- Create/update badge status messages (approved, pending, rejected)
- Review brand voice consistency (Forge tone vs NSE tone vs NOXEL brand)
- Write Help Center / FAQ content
- Update email templates (subscription confirmations, badge status, refunds)
- Translate UI strings into target languages
- Ensure terms/conditions clarity (refund policy, T&Cs)
- Review payment confirmation messaging
- Check for typos and grammar across all user-facing text

**Outputs**: French strings, UI translations, email templates, help content

---

## Common Tasks

### Running the Backend Locally
```bash
cd backend
cp .env.example .env
npm install
npm run dev
# → http://localhost:4000
```

### Running the Frontend Locally
```bash
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

### Test Matchmaking
```bash
curl -X GET "http://localhost:4000/api/forge/matchmaking/suggestions?limit=20" \
  -H "Authorization: Bearer YOUR_TEST_JWT"
```

### Test Trust Score Calculation
```bash
# Verify score = (Tech×0.25 + Authority×0.25 + Spam×0.20 + Content×0.15 + Age×0.10 + Freq×0.05) / 100
```

### Deploy (User Action Only)
Backend: Push to GitHub → Railway auto-deploys
Frontend: Push to GitHub → Vercel auto-deploys

---

## Backlog & Known Gaps

### High Priority
- **Tier badges**: the pages show 96 px PNG exports (`frontend/public/tiers/*_tier.png`, ~15–20 kB) rendered from the vector masters `frontend/public/*_tier.svg` (traced 1254 px, 200–600 kB, kept as sources). Re-export the PNG if a master changes
- **Alfred safety guardrails**: Add additional checks to prevent Alfred from approving spam submissions

### Medium Priority
- **Matchmaking V1.5**: Add "opportune moment" signals (user just published, high engagement this week)
- **Match justification text**: Have Alfred explain why two partners were matched (transparency)
- **Dynamic pricing**: Tier pricing should adjust by company size / domain age (future experiment)
- **Blacklist UI**: Admin interface to manually revoke badges for abuse

### Low Priority
- **Passive activity signals**: Derive activity from page views, submission timestamps (not yet captured)
- **Regional preference**: Allow users to filter by geographic region/language
- **Content categories**: Expand niche taxonomy beyond current 15 categories

---

## Useful Commands

| Command | Purpose |
|---------|---------|
| `npm run build` | Build frontend (Vite) |
| `npm run lint` | ESLint check |
| `npm run type-check` | TypeScript compilation check |
| `npm run deploy` | (User-only) Push to GitHub |
| `npm run dev` | Start dev server (backend or frontend) |

---

## Git Workflow

- **Agents fix errors, commit with approval-required message**
- **User reviews commits before push**
- **Shallow clone used** (--depth 1); fetch full history if needed for blame/log: `git fetch --depth=1000 origin BRANCH`
- **Before push from shallow clone**: Run `git fetch origin main` to avoid re-uploading entire tree

---

## Resources

- **Trust Score Forge Framework**: See /areas/noxel-forge.md in user memory
- **Product Roadmap**: V1 live with matchmaking; V1.5 adds exchange history
- **Pricing Model**: See /areas/noxel-forge.md for tier details + early bird strategy
- **Known Issues Tracker**: See Backlog & Known Gaps section above

---

## Environment Variables

See `backend/.env.example`:
- `STRIPE_SECRET_KEY`: Test or Live (Stripe Dashboard)
- `ANTHROPIC_API_KEY`: For Alfred AI reviewer
- `SUPABASE_URL`, `SUPABASE_KEY`: Supabase project
- `CORS_ORIGIN`: Must match frontend deploy domain (e.g., `https://noxelforge.com`)
- `JWT_SECRET`: Session signing key
- `FORGE_ADMIN_EMAILS`: comma-separated admin e-mails allowed to enter authority/spam signals
- `NSE_FULL_SCAN_URL` (optional): NOXEL SEO full-scan route, default `https://api.noxelseo.com/api/seo/full-scan` (called with `?url=https://<domain>/`)
- `SMTP_*`: Email service credentials (Resend, SendGrid, etc.)

---

Last updated: October 10, 2026
Agents: testeur_forge, relecteur_forge, redacteur_forge

## Consentement cookies — NOXEL Consent 1.6.0 (commun aux sites NOXEL)

- **Fichiers** : `frontend/public/consent/` (`noxel-consent.js`, `noxel-consent.css`, `sites.js`), chargés dans le `<head>` AVANT tout outil facultatif. Le même moteur est copié à l'identique dans noxel360, noxelseo, noxelforge et noxelspectra : toute modification se fait partout, version incrémentée dans l'en-tête du fichier.
- **Tout traceur passe par le kit** : script facultatif écrit `<script type="text/plain" data-consent="analytics|marketing|preferences" data-src="…">`, SDK démarré par `NoxelConsent.register()` ou rendu seulement si `NoxelConsent.has(catégorie)` (hook `src/components/consent/useNoxelConsent.ts`). Jamais de GTM, gtag, pixel, `<noscript>` de suivi ou widget tiers actif en direct. Déclarer l'outil dans `providers` et, pour un composant React, sa catégorie dans `enabledCategories`.
- **Vercel Web Analytics** (28 nov. 2026) : `components/consent/ConsentedAnalytics.tsx` (copie de NOXEL SPECTRA) monté dans `main.tsx`, `<Analytics />` de `@vercel/analytics/react` rendu seulement avec le consentement « analytics ». À activer dans le projet Vercel (onglet Analytics). Politique de confidentialité et `policyVersion` mises à jour (sites.js 1.6.1).
- **Mémoire entre les sites** : le choix voyage dans les liens vers les autres sites NOXEL (`#nxc=…`, sans identifiant, accepté seulement si la page d'origine est un site NOXEL). Donc **pas de `noreferrer`** sur un lien vers noxel360.com, noxelseo.com, noxelforge.com ou noxelspectra.com (`rel="noopener"` suffit) ; pour `window.open`, passer l'adresse par `NoxelConsent.relayUrl(url)`.
- **Politique** : noxelforge.com pointe vers `/policies/privacy.html` (frontend/public/policies/ de Forge) ; noxelspectra.com et app.noxelspectra.com pointent vers la politique de la vitrine (`https://www.noxelspectra.com/#confidentialite`). Changer d'outil ou de finalité = incrémenter `policyVersion` du site dans `sites.js`.
- **Look** (1.2.0) : charte NOXEL (fond #1a1a1a, textes #f5f5f5/#888, vert #3ddc84, violet #A855F7) et boutons HUD (dessins `cancel`, `ok`, `apply-filters`, `save-recipe`, `remove-image`, `protect` copiés tels quels de hud-data.ts du kit HUD de Spectra, intégrés au moteur).
- **Petite bannière à l'arrivée** (1.6.0, `openOnArrival: false` dans `sites.js`) : tant qu'aucun choix n'existe, une petite bannière en bas à gauche (une phrase, lien Confidentialité) propose Refuser / Accepter, de même taille et même style, et Personnaliser, qui ouvre la fenêtre de préférences complète. La croix = continuer sans accepter. `openOnArrival: true` rouvrirait la grande fenêtre (1.4.0). Catégories et outils du réseau définis une seule fois dans `NOXEL_CONSENT_NETWORK` (`sites.js`) — ne pas redéclarer de `providers` dans les pages. « Fermer sans modifier » (ou Échap) = continuer sans accepter. Interface en `translate="no"` (déjà fr/en).
- **Chargement** : `sites.js` puis `noxel-consent.js` sont en `defer` dans `index.html` et `public/policies/privacy.html` (ordre conservé, aucun script bloquant dans `<head>`). La fenêtre de connexion (`ForgeAccessModal`, passkeys) est chargée à l'ouverture (`lazy` dans ForgeTopbar et ForgeLanding) ; vite.config.ts ne force plus tous les paquets dans un seul morceau `vendor`.
- **Textes bilingues** (1.5.0) : dans `sites.js`, `siteName`, `privacyUrl` et le `name` / `purpose` de chaque outil acceptent une chaîne ou `{ fr, en }` ; la fenêtre affiche la langue du visiteur. Tout nouvel outil déclaré reçoit ses deux textes.
- Le kit (README, tests `core`, `relay`, `consent`) et le plan d'exécution sont la référence ; le kit ne gère que fr/en.

## NOXEL Brand 1.0 — Profil de marque commun aux modules (3 déc. 2026)

- **Données** (projet Supabase partagé) : `noxel_companies` (entreprise : nom, domaines, secteur, région, adresse publique, langues, offre, clientèle, ton, réseaux, courriel public, `sharing` par module), `noxel_brand_kits` (couleurs avec rôle, polices, logos color/white/black/icon, slogan, mission, nuancier, version), `noxel_company_members` (owner / editor / viewer : un compte peut gérer plusieurs entreprises), `noxel_events` (journal commun : module, type, domaine, données ; 12 mois, purge à chaque lecture du profil). Logos dans le dépôt Storage public `noxel-brand` (PNG / JPG / WebP, 2 Mo, type lu dans les octets). Migration : noxelseo `backend/supabase/migration_2026-12-03_noxel_brand.sql` (à lancer à la main) ; avant, `/api/brand` répond 503 `brand_disabled` et les modules font comme avant. Rien de financier dans le profil.
- **Backend** : `noxelBrand.ts` copié À L'IDENTIQUE dans les 4 backends (ici `backend/src/lib/noxelBrand.ts` ; seo `src/shared/`, forge `src/lib/`, spectra `src/account/`, marketing `src/lib/`) : validation pure (`nettoyerEntreprise`, `nettoyerKit`, `domaineDe`, `typeImage`, `resumeActivite`, testés), `routeurMarque({ module, getSupabase, requireAuth, userIdOf })` monté sur `/api/brand` avec la session du site (GET profils + forfait + domaines prouvés par FORGE ; POST/PUT/DELETE entreprise ; POST `/companies/:id/merge` complète sans rien effacer ; PUT `/companies/:id/logo/:variant` corps brut ; membres ; activité), `noterEvenement(getSupabase, …)` qui ne bloque jamais. Entreprises par compte selon le meilleur forfait dans les modules (`users.tier`, `spectra_members.tier`, `forge_members.tier_abonnement`, `marketing_members.tier` depuis 1.0.1) : 1 / 1 / 3 / 10 / 25. Un domaine prouvé dans NOXEL FORGE (`forge_members` / `forge_sites`) est affiché prouvé partout. Toute modification se fait dans les 4 copies, version incrémentée (`NOXEL_BRAND_VERSION`).
- **Événements écrits** : NOXEL SEO `seo:scan.done` (audit complet d'un compte connecté, score global), NOXEL FORGE `forge:trust.updated` (Trust Score calculé), NOXEL MARKETING `marketing:plan.created` (objectif). NOXEL SPECTRA `spectra:images.optimized` depuis 1.2 (image allégée dans Convertir, Redimensionner ou Réseaux sociaux quand l'onglet vient du lien « Optimiser dans NOXEL SPECTRA » de NOXEL SEO, qui passe `?site=` : `frontend/src/siteNoxel.ts`, `GainEstimate`, `POST /api/journal/images` de SPECTRA ; domaine, outil, tailles avant / après, jamais l'image) ; le rapport en fait une section (90 jours).
- **Frontend** : `src/components/brand/` copié À L'IDENTIQUE dans les 4 sites : `noxelBrandClient.ts` (`useNoxelBrand`, `entrepriseActive` (localStorage `noxel-brand-active`), `fusionnerDansProfil`, `couleursOrdonnees`, `openBrandProfile`, évènements `noxel-brand-open` / `noxel-brand-changed`), `NoxelBrandProfile.tsx` (fenêtre fr/en autonome, `NoxelBrandHost` monté en lazy dans App, entrée « Profil de marque » du menu du compte ; lien direct `?profil=marque` dans l'adresse ; bouton du rapport « État de la visibilité » (1.1) : `GET /api/brand/companies/:id/report?lang=`, page A4 de `rapportVisibilite` : marque, dernier audit `scan_runs` du compte (ou public sans courriel), Trust Score si le site FORGE est un domaine de l'entreprise, dernier plan `marketing_plans` du domaine, prochaines étapes `prochainesEtapes` ; une section sans données le dit, jamais d'estimation) et `noxel-brand.css` (préfixe `nxb-`). 1.2.1 (5 déc. 2026) : sites séparés par virgules ou espaces acceptés, bande du bouton collée au bas, rapport sur une page sans étiquettes internes (`sansEtiquette`) et pastilles de couleur imprimées. Les modules proposent, jamais sans clic, et respectent `sharing[module]`.
- **Lectures** : NOXEL FORGE : `ForgeDashboard.tsx` propose le site du profil dans le formulaire d'adhésion.
- **Politiques** : section « Profil de marque NOXEL » dans les politiques de confidentialité des 4 sites (fr, en) : fin nommée, journal 12 mois, logos publics, rien de financier, suppression.
- **À venir** : NOXEL360 relié aux comptes partagés (NOXEL SSO + lien vers `users`) pour devenir la maison du profil et de l'onglet Projets ; événements SPECTRA ; profil dans NOXEL ADAPT.
