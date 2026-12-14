"use strict";

/**
 * Configuration d'empaquetage (electron-builder).
 *
 * Le dépôt GitHub qui héberge les mises à jour est détecté automatiquement en CI via la variable
 * GITHUB_REPOSITORY ("proprietaire/depot"), fournie par GitHub Actions : rien à écrire en dur ici.
 * En local (sans cette variable), aucune publication n'est configurée - `pnpm dist` produit juste
 * l'installeur dans desktop/dist/.
 */

const fs = require("node:fs");
const path = require("node:path");

const [owner, repo] = (process.env.GITHUB_REPOSITORY || "").split("/");

// SIGNATURE WINDOWS (Authenticode) - voir docs/06-code-signing.md.
// Sans signature, les mises à jour automatiques ne reposent que sur la sécurité du compte GitHub : qui
// y publierait un faux installeur ferait exécuter son code sur tous les postes. Avec BACKOS_SIGN_PUBLISHER
// (le nom exact du certificat, ex. "BACKOS SAS") :
//   - le build ÉCHOUE s'il n'est pas signé (aucun installeur non signé ne peut partir par erreur) ;
//   - l'application n'installe une mise à jour que si elle est signée par CE même éditeur.
// Le certificat lui-même est fourni par les variables CSC_LINK / CSC_KEY_PASSWORD (jamais dans le dépôt).
// Sans BACKOS_SIGN_PUBLISHER, rien ne change : on ne force pas une vérification qui ferait refuser
// toutes les mises à jour d'un installeur non signé.
const signPublisher = (process.env.BACKOS_SIGN_PUBLISHER || "").trim();

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: "com.backos.control",
  productName: "BACKOS Control",
  copyright: "BACKOS",
  directories: { output: "dist", buildResources: "build" },

  // Le code Electron lui-même (petit). Les dépendances d'exécution (electron-updater) sont ajoutées
  // automatiquement ; le serveur Next.js, lui, part dans extraResources, hors de l'archive asar,
  // car il doit pouvoir être lancé comme un vrai dossier de fichiers.
  files: [
    "main.js",
    "preload.js",
    "settings.html",
    "settings-preload.js",
    "lib/**/*",
    "defaults.json",
    "package.json",
    "build/icon.png",
  ],
  extraResources: [{ from: "server", to: "server" }],

  // PIEGE CONNU d'electron-builder : il retire silencieusement tout dossier "node_modules" des
  // extraResources (même avec un filtre explicite) - le serveur Next.js partirait donc sans ses
  // dépendances et planterait au lancement. On les recopie à la main, juste avant la création de
  // l'installeur. (Vérifié : sans ce hook le dossier server/ pèse 8 Mo au lieu d'environ 47 Mo.)
  afterPack: async (context) => {
    const src = path.join(__dirname, "server", "node_modules");
    const dest = path.join(context.appOutDir, "resources", "server", "node_modules");
    if (!fs.existsSync(src)) {
      throw new Error("desktop/server/node_modules introuvable : lance d'abord `node scripts/prepare-server.js`.");
    }
    fs.cpSync(src, dest, { recursive: true, dereference: true });
  },

  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "build/icon.png",
    ...(signPublisher ? { forceCodeSigning: true, signtoolOptions: { publisherName: [signPublisher] } } : {}),
  },
  nsis: {
    // Installation en un clic, pour l'utilisateur courant, sans droits administrateur : c'est ce
    // qui permet aux mises à jour automatiques de s'installer sans aucune fenêtre ni mot de passe.
    oneClick: true,
    perMachine: false,
    allowToChangeInstallationDirectory: false,
    createDesktopShortcut: "always",
    createStartMenuShortcut: true,
    shortcutName: "BACKOS Control",
    runAfterFinish: true,
    deleteAppDataOnUninstall: false,
    // Sans espaces : le nom du fichier doit être identique dans latest.yml et sur la Release GitHub.
    artifactName: "BACKOS-Control-Setup-${version}.${ext}",
  },

  publish: owner && repo ? [{ provider: "github", owner, repo, releaseType: "release" }] : undefined,
};
