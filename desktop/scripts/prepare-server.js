"use strict";

/**
 * Assemble le dossier `desktop/server/` embarqué dans l'application à partir du build Next.js
 * "standalone" de la racine du dépôt (`pnpm build`, voir next.config.ts : output "standalone").
 *
 * Next.js ne copie PAS automatiquement `.next/static` ni `public/` dans le dossier standalone
 * (c'est normalement le rôle du Dockerfile) : on le fait ici, à l'identique.
 *
 * node_modules : pnpm range les paquets dans `.pnpm/` et les relie par des liens symboliques dont
 * la cible est un chemin ABSOLU de la machine de build. `fs.cpSync(..., { dereference: true })` ne
 * les remplace pas (ils restent des liens vers la machine de build), ce qui donne un serveur qui ne
 * démarre que sur le PC qui l'a construit (erreur MODULE_NOT_FOUND ailleurs). On reconstruit donc
 * ici un `node_modules` plat, en vrais fichiers, sans aucun lien symbolique (voir flattenNodeModules).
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

/**
 * Reconstruit `out/node_modules` en vrais dossiers (sans lien symbolique) à partir du magasin pnpm
 * `standalone/node_modules/.pnpm`, avec la même résolution que Node : chaque paquet est placé à la
 * racine de node_modules s'il n'y est pas déjà (autre version), sinon imbriqué dans le paquet qui
 * en dépend.
 */
function flattenNodeModules(standaloneNodeModules, outNodeModules) {
  const store = path.join(standaloneNodeModules, ".pnpm");
  const entryOf = (realPath) => path.relative(store, realPath).split(path.sep)[0];

  // entrée du magasin -> { name, dir (vrai dossier du paquet), deps: [{ name, entry }] }
  const entries = new Map();
  for (const entry of fs.readdirSync(store)) {
    const nm = path.join(store, entry, "node_modules");
    if (entry === "node_modules" || !fs.existsSync(nm)) continue;
    const names = [];
    for (const child of fs.readdirSync(nm)) {
      if (child.startsWith("@")) {
        for (const sub of fs.readdirSync(path.join(nm, child))) names.push(`${child}/${sub}`);
      } else {
        names.push(child);
      }
    }
    let self = null;
    const deps = [];
    for (const name of names) {
      const full = path.join(nm, name);
      if (fs.lstatSync(full).isSymbolicLink()) {
        deps.push({ name, entry: entryOf(fs.realpathSync(full)) });
      } else {
        self = { name, dir: full };
      }
    }
    if (self) entries.set(entry, { ...self, deps });
  }

  // Paquets placés à la racine : d'abord ceux que le projet demande directement, puis les autres.
  const topLevel = new Map(); // nom -> entrée du magasin
  const direct = fs
    .readdirSync(standaloneNodeModules)
    .filter((n) => n !== ".pnpm" && !n.startsWith("."))
    .flatMap((n) => (n.startsWith("@") ? fs.readdirSync(path.join(standaloneNodeModules, n)).map((m) => `${n}/${m}`) : [n]));
  for (const name of direct) {
    topLevel.set(name, entryOf(fs.realpathSync(path.join(standaloneNodeModules, name))));
  }
  for (const [entry, pkg] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    if (!topLevel.has(pkg.name)) topLevel.set(pkg.name, entry);
  }

  const place = (entry, destDir, ancestors) => {
    const pkg = entries.get(entry);
    fs.cpSync(pkg.dir, destDir, { recursive: true, dereference: true });
    for (const dep of pkg.deps) {
      if (topLevel.get(dep.name) === dep.entry || ancestors.includes(dep.entry)) continue;
      place(dep.entry, path.join(destDir, "node_modules", dep.name), [...ancestors, dep.entry]);
    }
  };
  for (const [name, entry] of topLevel) {
    place(entry, path.join(outNodeModules, name), [entry]);
  }
}

function findSymlinks(dir) {
  const found = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isSymbolicLink()) found.push(full);
    else if (item.isDirectory()) found.push(...findSymlinks(full));
  }
  return found;
}

fs.rmSync(out, { recursive: true, force: true });
const standaloneNodeModules = path.join(standalone, "node_modules");
fs.cpSync(standalone, out, {
  recursive: true,
  dereference: true,
  filter: (src) => src !== standaloneNodeModules,
});
flattenNodeModules(standaloneNodeModules, path.join(out, "node_modules"));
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

// Garde-fous : le serveur doit être autonome (aucun lien symbolique, modules essentiels résolubles
// depuis son propre dossier). Sinon l'installeur ne marcherait que sur la machine de build.
const leftoverLinks = findSymlinks(out);
if (leftoverLinks.length > 0) {
  console.error(`\n[prepare-server] ERREUR : ${leftoverLinks.length} lien(s) symbolique(s) dans le serveur embarqué, par ex. :\n  ${leftoverLinks.slice(0, 3).join("\n  ")}\n`);
  process.exit(1);
}
for (const mod of ["next", "react", "react-dom", "styled-jsx", "@swc/helpers/package.json"]) {
  try {
    require.resolve(mod, { paths: [path.join(out, "node_modules", "next"), out] });
  } catch {
    console.error(`\n[prepare-server] ERREUR : le module "${mod}" est introuvable depuis le serveur embarqué.\n`);
    process.exit(1);
  }
}

console.log(`[prepare-server] serveur embarqué prêt : ${out}`);
console.log(`[prepare-server] adresse(s) par défaut : ${defaults.join(", ") || "(aucune : localhost sera utilisé)"}`);
