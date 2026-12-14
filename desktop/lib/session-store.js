"use strict";

/**
 * Stockage du jeton de rafraîchissement (refresh token) côté application de bureau.
 *
 * Pourquoi : dans un navigateur, ce jeton (valable 7 jours) vivait dans le localStorage, lisible par
 * TOUT script de la page. Une seule faille XSS suffisait à le voler et à rester connecté en tant que
 * l'utilisateur pendant une semaine, depuis n'importe quel ordinateur. Ici il est gardé par le
 * processus principal d'Electron, chiffré par le système (DPAPI sous Windows, via `safeStorage`),
 * et la page ne le voit JAMAIS : elle ne peut que demander "renouvelle ma session" (voir session-service.js).
 *
 * Si le chiffrement système n'est pas disponible, rien n'est écrit sur le disque : la session ne
 * survit alors pas à un redémarrage (on préfère redemander la connexion que stocker en clair).
 */
const fs = require("node:fs");
const path = require("node:path");

const FILE_NAME = "session.bin";

function createSessionStore({ dir, safeStorage }) {
  const file = path.join(dir, FILE_NAME);
  let memory = null;

  // Sous Linux sans trousseau de clés, Electron "chiffre" avec une clé en dur ("basic_text") : ce
  // n'est pas une protection. On ne considère le stockage disponible que s'il est réellement protégé.
  function canPersist() {
    try {
      if (!safeStorage || !safeStorage.isEncryptionAvailable()) return false;
      // Contrôle propre à Linux (sous Windows/macOS le chiffrement système est toujours un vrai coffre).
      if (process.platform === "linux" && typeof safeStorage.getSelectedStorageBackend === "function") {
        const backend = safeStorage.getSelectedStorageBackend();
        if (backend === "basic_text" || backend === "unknown") return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function removeFile() {
    try {
      fs.rmSync(file, { force: true });
    } catch {
      // non critique
    }
  }

  return {
    /** Retient le jeton (mémoire + disque chiffré si possible). Renvoie true s'il est aussi sur le disque. */
    save(token) {
      if (typeof token !== "string" || token.length === 0) {
        this.clear();
        return false;
      }
      memory = token;
      if (!canPersist()) {
        removeFile();
        return false;
      }
      try {
        fs.mkdirSync(dir, { recursive: true });
        const tmp = `${file}.tmp`;
        fs.writeFileSync(tmp, safeStorage.encryptString(token), { mode: 0o600 });
        fs.renameSync(tmp, file); // écriture atomique : jamais de fichier à moitié écrit
        return true;
      } catch {
        removeFile();
        return false;
      }
    },

    load() {
      if (memory) return memory;
      if (!canPersist()) return null;
      try {
        if (!fs.existsSync(file)) return null;
        memory = safeStorage.decryptString(fs.readFileSync(file));
        return memory || null;
      } catch {
        // Fichier illisible (autre utilisateur Windows, profil réinitialisé, corruption) : on repart de zéro.
        removeFile();
        return null;
      }
    },

    clear() {
      memory = null;
      removeFile();
    },
  };
}

module.exports = { createSessionStore, FILE_NAME };
