// NOXEL Sentry 1.0 : rapports d'erreurs du serveur (même réglage que NOXEL SPECTRA).
// Importé en premier dans le fichier de démarrage, avant express.
// Sans la variable SENTRY_DSN (Railway), rien n'est envoyé : le SDK reste inactif.
//
// Vie privée (Loi 25) : aucune donnée personnelle envoyée à Sentry (pas d'IP, pas de
// corps de requête, pas de cookies, pas de query string, pas d'utilisateur, pas de
// variables locales). Seuls le message d'erreur et la trace technique partent.
// Pas de suivi des performances (aucun tracesSampleRate) : seulement les erreurs.
import * as Sentry from "@sentry/node";

const SENSITIVE_HEADERS = ["cookie", "authorization", "x-forwarded-for", "x-real-ip", "forwarded", "referer", "user-agent"];

Sentry.init({
  dsn: process.env.SENTRY_DSN || undefined,
  environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || "production",
  // @sentry/node 11 a remplacé `sendDefaultPii` par `dataCollection` :
  // on coupe explicitement chaque catégorie de données personnelles.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { deny: SENSITIVE_HEADERS }, response: false },
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
  integrations: [Sentry.httpIntegration({ maxRequestBodySize: "none" })],
  beforeSend(event) {
    if (event.request) {
      delete event.request.data;
      delete event.request.cookies;
      delete event.request.query_string;
      const headers = event.request.headers;
      if (headers) {
        for (const key of Object.keys(headers)) {
          if (SENSITIVE_HEADERS.includes(key.toLowerCase())) delete headers[key];
        }
      }
    }
    delete event.user;
    return event;
  },
});

export { Sentry };
