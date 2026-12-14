"use strict";

/**
 * Opérations de session faites PAR LE PROCESSUS PRINCIPAL, afin que le jeton de rafraîchissement ne
 * quitte jamais ce processus (voir session-store.js). La page ne reçoit que le jeton d'accès (15 min).
 *
 * Résultats de refresh() :
 *   { status: "ok", accessToken }  session renouvelée (le nouveau jeton de rafraîchissement est déjà enregistré)
 *   { status: "none" }             aucune session enregistrée
 *   { status: "invalid" }          le serveur a refusé le jeton (expiré, révoqué...) : il est supprimé
 *   { status: "unavailable" }      serveur injoignable ou en erreur : le jeton est CONSERVÉ pour réessayer
 */
const TIMEOUT_MS = 10_000;

function createSessionService({ store, getApiUrl, fetchImpl = globalThis.fetch }) {
  let inFlight = null;

  async function doRefresh() {
    const token = store.load();
    if (!token) return { status: "none" };
    const apiUrl = getApiUrl();
    if (!apiUrl) return { status: "unavailable" };

    let res;
    try {
      res = await fetchImpl(`${apiUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: token }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return { status: "unavailable" };
    }

    if (res.status === 400 || res.status === 401 || res.status === 403) {
      store.clear();
      return { status: "invalid" };
    }
    if (!res.ok) return { status: "unavailable" };

    let data;
    try {
      data = await res.json();
    } catch {
      return { status: "unavailable" };
    }
    if (typeof data?.accessToken !== "string" || typeof data?.refreshToken !== "string") {
      return { status: "unavailable" };
    }
    store.save(data.refreshToken); // rotation : l'ancien jeton n'est plus valable
    return { status: "ok", accessToken: data.accessToken };
  }

  return {
    /** Deux demandes simultanées partagent le même appel : un seul renouvellement (rotation) côté serveur. */
    refresh() {
      if (!inFlight) {
        inFlight = doRefresh().finally(() => {
          inFlight = null;
        });
      }
      return inFlight;
    },

    /** Enregistre le jeton de rafraîchissement reçu à la connexion. */
    store(refreshToken) {
      return store.save(refreshToken);
    },

    /** Termine la session : jeton supprimé en local d'abord (toujours), puis révoqué côté serveur si possible. */
    async logout(accessToken) {
      const token = store.load();
      store.clear();
      const apiUrl = getApiUrl();
      if (!token || !apiUrl) return { ok: true };
      try {
        await fetchImpl(`${apiUrl}/auth/logout`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(typeof accessToken === "string" && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ refreshToken: token }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        // la déconnexion locale a déjà eu lieu
      }
      return { ok: true };
    },

    clear() {
      store.clear();
      return { ok: true };
    },
  };
}

module.exports = { createSessionService };
