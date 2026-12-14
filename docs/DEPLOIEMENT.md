# Déploiement du frontend

Ce document part du principe que le backend tourne déjà quelque part (voir `docs/README.md` et
`docs/deployments/DEPLOIEMENT_*.md` du dépôt backend). Il couvre : comment construire et servir ce frontend,
et comment obtenir sur l'appareil qui l'utilisera au quotidien une **icône sur le bureau qui
l'ouvre comme une application** - pas un onglet de navigateur avec une barre d'adresse.

## 1. Un point essentiel à comprendre avant de commencer

`NEXT_PUBLIC_API_URL` est **injecté dans le bundle JavaScript au moment du build**, pas lu au
démarrage du serveur (comportement standard de Next.js pour toute variable `NEXT_PUBLIC_*`).
Concrètement : cette adresse doit être **celle que le navigateur de l'utilisateur final** (PC2)
utilisera réellement pour joindre le backend - jamais `localhost` (ne fonctionnerait que depuis
la machine qui sert le front elle-même), jamais un nom de service Docker interne (ne se résout
pas depuis un navigateur).

Reprenant l'architecture déjà documentée côté backend (PC1 = serveur, PC2 = poste utilisateur) :

- Si PC2 est sur le même réseau local que PC1 → l'IP LAN de PC1 (ex.
  `https://192.168.1.x:4803/api`).
- Si PC2 est ailleurs → l'adresse WireGuard de PC1 (ex. `https://10.8.0.1:4803/api`, voir
  `docs/deployments/DEPLOIEMENT_WIREGUARD.md` côté backend) - **jamais** l'IP LAN dans ce cas, elle ne serait
  pas joignable depuis l'extérieur.

Si l'adresse change un jour (nouvelle IP, nouveau tunnel), il faut **reconstruire** le frontend -
un simple redémarrage ne suffit pas, la valeur est figée dans les fichiers JS déjà générés.

## 2. Construire et servir le frontend

### Option A - conteneur Docker (recommandée, cohérente avec le reste du projet)

```bash
cp .env.local.example .env.local
# Édite NEXT_PUBLIC_API_URL dans .env.local selon §1

docker compose -f docker-compose.local.yml --env-file .env.local up -d --build
```

Sert sur `http://<IP-de-cette-machine>:3000` (port configurable via `LOCAL_FRONTEND_PORT`).
Aucune donnée propre à ce service (`restart: unless-stopped` suffit, rien à sauvegarder) -
`docker compose ... down` puis `up -d --build` à volonté pour reconstruire après un changement de
config.

Peut tourner sur PC1 (à côté du backend, un conteneur de plus, coût en ressources minime) ou sur
n'importe quelle autre machine/VPS accessible depuis PC2 - le frontend n'a aucune dépendance
réseau vers le backend au moment de sa propre exécution, seulement au moment où le navigateur de
l'utilisateur l'exécute (voir §1).

### Option B - nativement, sans Docker

```bash
pnpm install
pnpm exec prisma generate 2>/dev/null || true   # sans effet ici, juste par habitude - pas de Prisma côté front
NEXT_PUBLIC_API_URL=http://<adresse-du-backend>/api pnpm run build
pnpm run start   # sert sur http://localhost:3000 par défaut
```

## 3. L'icône sur le bureau (PWA installable)

C'est la partie qui transforme "un onglet de navigateur" en "une application avec sa propre
icône, sa propre fenêtre, qui se lance depuis le bureau". Le frontend est déjà préparé pour ça -
`src/app/manifest.ts` (convention Next.js, servie automatiquement à `/manifest.webmanifest` et
liée automatiquement dans le `<head>` de chaque page) déclare le nom, les icônes
(`public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`) et
`display: "standalone"` - c'est ce dernier réglage qui masque la barre d'adresse du navigateur
une fois l'app installée.

### Étapes, sur PC2 (Chrome ou Edge - les deux fonctionnent identiquement)

1. Ouvre `http://<adresse-du-frontend>:3000` (l'adresse choisie en §2) dans Chrome ou Edge.
2. Connecte-toi une première fois pour vérifier que tout fonctionne (§1 mal réglé = page qui ne
   charge jamais les données, symptôme le plus courant).
3. Clique sur l'icône d'installation dans la barre d'adresse (⊕ ou une icône d'écran avec une
   flèche, selon le navigateur) - ou : menu ⋮ → **Installer BackOS Client...**
   (le nom exact vient de `siteConfig.name`, voir `src/config/site.config.ts`).
4. Confirme. Une icône apparaît sur le bureau (et dans le menu Démarrer sous Windows) - double-clic
   dessus ouvre l'app dans sa propre fenêtre, sans barre d'adresse ni onglets, exactement comme
   n'importe quelle autre application installée.

### Si l'option d'installation n'apparaît pas

- Vérifie `http://<adresse>:3000/manifest.webmanifest` répond bien avec le JSON attendu -
  si ce n'est pas le cas, le build n'a pas été fait correctement ou le serveur ne tourne pas.
- Chrome/Edge exigent soit **HTTPS**, soit **`localhost`** pour autoriser l'installation d'une
  PWA - une IP brute en HTTP simple (`http://192.168.1.x:3000`) peut être refusée selon la
  version du navigateur. Si c'est le cas chez toi : passe par le tunnel WireGuard et accède au
  frontend via son adresse WireGuard plutôt que son IP LAN brute (souvent traité comme plus
  fiable par le navigateur), ou mets un reverse-proxy TLS léger devant (Caddy avec un certificat
  auto-signé accepté manuellement, par exemple) si le problème persiste.
- Un service worker minimal (`public/sw.js`) est déjà enregistré au chargement de l'app
  (`ServiceWorkerRegistration`) précisément pour satisfaire ce critère sur les navigateurs qui le
  vérifient encore - il ne fait rien d'autre (pas de cache, pas de mode hors-ligne : l'app a de
  toute façon besoin du backend en direct pour être utile).

### Désinstaller / réinstaller après un changement d'adresse backend

Si `NEXT_PUBLIC_API_URL` change (§1), reconstruis le frontend (§2) - **pas besoin de désinstaller
et réinstaller l'icône**, l'app installée recharge simplement le nouveau bundle JS au prochain
lancement, exactement comme rafraîchir une page web.

## 4. Avantages de cette approche (PWA plutôt qu'Electron/Tauri)

- Zéro dépendance lourde supplémentaire ajoutée au projet - le mécanisme d'installation est
  entièrement géré par le navigateur, déjà présent sur toute machine Windows/macOS/Linux
  récente.
- Mises à jour transparentes : reconstruire et redéployer le frontend suffit, aucun
  réinstallateur à distribuer.
- Cohérent avec le reste du projet : léger, pas de framework supplémentaire juste pour
  l'emballage.

## 5. Limites à connaître

- Contrairement à un vrai exécutable natif, l'app installée dépend toujours du navigateur sous-
  jacent (Chrome/Edge) pour fonctionner - ce n'est pas un process totalement indépendant.
- Le critère HTTPS/`localhost` pour l'installation (§3) peut demander un peu plus de mise en
  place réseau selon le navigateur exact et sa version.
- Si un jour un vrai exécutable natif devient nécessaire (accès système, tray icon propre au
  frontend comme celui du backend, etc.), il faudra migrer vers Electron ou Tauri - la PWA ne
  couvre que "icône + fenêtre sans barre d'adresse", pas un accès système étendu.

## 6. Ce qui a été corrigé pour que ce guide soit vrai

En vérifiant ce dépôt avant d'écrire ce document, `next.config.ts` n'activait pas
`output: "standalone"` alors que `Dockerfile` copie `.next/standalone` dans l'image finale - le
build Docker aurait échoué à l'étape `COPY --from=builder /app/.next/standalone ./`. Corrigé et
revérifié : `pnpm run build` produit maintenant bien ce dossier. Les mentions de Tailscale dans
`docker-compose.local.yml` (repris d'un brouillon antérieur) ont aussi été remplacées par LAN/
WireGuard, pour rester cohérent avec le choix réellement fait côté backend (voir
`docs/deployments/DEPLOIEMENT_INTERNE_TAILSCALE.md` du backend).
