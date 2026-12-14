"use strict";

/**
 * Politique de sécurité du contenu (CSP) appliquée aux pages de l'application.
 *
 * Elle limite ce que la page peut faire même si du code injecté s'y exécutait : se connecter
 * uniquement à l'application et au(x) serveur(s) BackOS configurés, ne jamais charger d'objets/plugins,
 * ne pas pouvoir être mise dans un cadre, ne pas poster de formulaire ailleurs.
 *
 * Limite assumée : `script-src` garde 'unsafe-inline' parce que Next.js injecte des scripts en ligne
 * pour l'hydratation. Passer à des "nonces" demanderait de rendre chaque page dynamiquement.
 */
function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function buildCsp({ origin, apiUrls = [], dev = false }) {
  const apiOrigins = [...new Set(apiUrls.map(originOf).filter(Boolean))];
  const api = apiOrigins.join(" ");
  const join = (...parts) => parts.filter(Boolean).join(" ");

  const directives = {
    "default-src": "'self'",
    "script-src": join("'self'", "'unsafe-inline'", dev && "'unsafe-eval'"),
    // Polices : la feuille de style vient de Google Fonts (voir src/app/layout.tsx).
    "style-src": "'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src": "'self' data: https://fonts.gstatic.com",
    "img-src": join("'self'", "data:", "blob:", api),
    "media-src": join("'self'", "blob:", "data:", api),
    "connect-src": join("'self'", api, dev && origin && origin.replace(/^http/, "ws")),
    "worker-src": "'self'",
    "manifest-src": "'self'",
    "frame-src": "'none'",
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": "'self'",
    "frame-ancestors": "'none'",
  };
  return Object.entries(directives)
    .map(([name, value]) => `${name} ${value}`)
    .join("; ");
}

module.exports = { buildCsp };
