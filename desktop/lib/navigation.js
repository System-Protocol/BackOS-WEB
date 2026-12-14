"use strict";

/**
 * Faut-il laisser la fenêtre principale naviguer vers cette adresse ?
 *
 * Oui seulement si l'ORIGINE (protocole + hôte + port) est exactement celle de l'application, ou si
 * c'est l'une des pages internes listées. Une comparaison de préfixe (`startsWith`) est dangereuse :
 * "http://localhost:3000.evil.example/" ou "http://localhost:3000@evil.example/" commencent bien par
 * "http://localhost:3000" mais ne sont PAS l'application.
 */
function isAllowedNavigation(rawUrl, origin, exactAllowed = []) {
  if (typeof rawUrl !== "string") return false;
  if (exactAllowed.includes(rawUrl)) return true;
  try {
    return new URL(rawUrl).origin === origin;
  } catch {
    return false;
  }
}

/** Seules les adresses http(s) peuvent être confiées au navigateur par défaut. */
function isSafeExternalUrl(rawUrl) {
  try {
    const { protocol } = new URL(rawUrl);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

module.exports = { isAllowedNavigation, isSafeExternalUrl };
