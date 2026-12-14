"use strict";

/**
 * Assemble le dossier `desktop/server/` embarqué dans l'application à partir du build Next.js
 * "standalone" de la racine du dépôt (`pnpm build`, voir next.config.ts : output "standalone").
 *
 * Next.js ne copie PAS automatiquement `.next/static` ni `public/` dans le dossier standalone
 * (c'est normalement le rôle du Dockerfile) : on le fait ici, à l'identique.
 *
 * `dereference: true` remplace les liens symboliques de pnpm par de vrais fichiers : un
 * installeur Windows ne doit pas dépendre de liens symboliques.
 */

const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const standalone = path.join(root, ".next", "standalone");
const staticDir = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");
const out = path.resolve(__dirname, "..", "server");

const standaloneServer = path.join(standalone, "server.js");

if (!fs.existsSync(standaloneServer)) {
  console.error(
    `\n[prepare-server] ${standaloneServer} introuvable.\n` +
      `Lance d'abord le build web à la racine du dépôt :  pnpm build\n` +
      `(next.config.ts doit contenir output: "standalone").\n`,
  );
  process.exit(1);
}

fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(standalone, out, { recursive: true, dereference: true });
fs.cpSync(staticDir, path.join(out, ".next", "static"), { recursive: true });
if (fs.existsSync(publicDir)) {
  fs.cpSync(publicDir, path.join(out, "public"), { recursive: true });
}

// Adresse(s) du serveur BackOS proposée(s) par défaut dans l'installeur : la variable GitHub
// NEXT_PUBLIC_API_URL (une adresse, ou plusieurs séparées par des virgules, par ordre de préférence).
// L'utilisateur peut ensuite les modifier dans l'application (File > Server address).
const defaults = (process.env.NEXT_PUBLIC_API_URL || "")
  .split(/[\n,;]+/)
  .map((s) => s.trim())
  .filter(Boolean);
fs.writeFileSync(path.resolve(__dirname, "..", "defaults.json"), JSON.stringify({ apiUrls: defaults }, null, 2));

console.log(`[prepare-server] serveur embarqué prêt : ${out}`);
console.log(`[prepare-server] adresse(s) par défaut : ${defaults.join(", ") || "(aucune : localhost sera utilisé)"}`);
