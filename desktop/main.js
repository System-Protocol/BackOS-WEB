"use strict";

/**
 * BACKOS Control - application de bureau (Electron).
 *
 * Principe : le frontend Next.js (build "standalone") est embarqué dans l'application. Au
 * lancement, on démarre ce serveur en local (127.0.0.1, jamais exposé au réseau), puis on
 * affiche son contenu dans une fenêtre native.
 *
 * Adresse du serveur BackOS (l'API) : elle n'est PAS figée dans le build. L'utilisateur déclare une
 * ou plusieurs adresses (écran "Server address", menu File) ; l'application teste chacune et
 * transmet à la page la première qui répond (voir lib/api-address.js et preload.js). Si cette
 * adresse cesse de répondre (changement de réseau, tunnel WireGuard allumé ou éteint, sortie de
 * veille), l'application en choisit une autre toute seule.
 *
 * Mises à jour : au démarrage puis toutes les 4 h, l'app interroge les Releases GitHub du dépôt
 * (electron-updater), télécharge en arrière-plan et installe au prochain redémarrage.
 *
 * Modes :
 *   - installé / `pnpm start` : lance le serveur embarqué (desktop/server, voir prepare-server.js)
 *   - `pnpm dev` (--dev)      : ne lance rien, affiche le `next dev` déjà démarré sur le port 9173
 */

const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, net: electronNet, powerMonitor, safeStorage, session, shell, utilityProcess } = require("electron");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const fs = require("node:fs");

const addressBook = require("./lib/api-address");
const { buildCsp } = require("./lib/csp");
const { isAllowedNavigation, isSafeExternalUrl } = require("./lib/navigation");
const { createSessionService } = require("./lib/session-service");
const { createSessionStore } = require("./lib/session-store");
const { createCertificateVerifier, formatFingerprint, parseFingerprints } = require("./lib/tls-pin");

const APP_TITLE = "BACKOS Control";
// Nom fixe : il détermine le dossier de données de l'utilisateur (%APPDATA%\BACKOS Control).
app.setName(APP_TITLE);

const DEV_MODE = !app.isPackaged && process.argv.includes("--dev");

// Port FIXE, volontairement. Le jeton de session est stocké dans le localStorage du navigateur,
// lequel est cloisonné par origine (protocole + hôte + PORT) : un port aléatoire déconnecterait
// l'utilisateur à chaque lancement. 24173 est un port RARE, choisi exprès : 3000 est utilisé par une
// foule d'outils de développement (React, Next, Express, Docker...) et provoquerait des conflits chez
// les utilisateurs. Si le CORS du serveur n'est pas à "*", il doit accepter http://localhost:24173.
// En développement (--dev) on affiche `next dev`, qui écoute sur 9173.
const PORT = DEV_MODE ? 9173 : Number(process.env.BACKOS_DESKTOP_PORT) || 24173;
const ORIGIN = `http://localhost:${PORT}`;

const BG_COLOR = "#0a0b0f"; // identique à background_color du manifest.ts
const UPDATE_CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;
const SERVER_START_TIMEOUT_MS = 40_000;
const ADDRESS_CHECK_INTERVAL_MS = 20_000;

let mainWindow = null;
let settingsWindow = null;
let serverProcess = null;
let serverStderrTail = "";
let serverReady = false;
let serverExited = null;
let pageLoaded = false;
let isQuitting = false;

// Outils de développement : fermés dans l'application installée (une console ouverte permet de lire
// et de modifier la page). BACKOS_DESKTOP_DEVTOOLS=1 les rouvre volontairement pour un dépannage.
const DEVTOOLS_ALLOWED = !app.isPackaged || process.env.BACKOS_DESKTOP_DEVTOOLS === "1";

// Permissions que la page peut obtenir. Tout le reste (caméra, micro, position, notifications...) est refusé.
// "clipboard-sanitized-write" = les boutons "copier" ; "fullscreen" = l'aperçu plein écran des médias.
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write", "fullscreen"]);

let sessionService = null; // jeton de rafraîchissement : géré ici, jamais transmis à la page

let apiUrls = []; // adresses déclarées par l'utilisateur, par ordre de préférence
let pinnedCas = []; // empreintes (SHA-256) des CA privées de confiance, recopiées depuis le serveur
const presentedCerts = new Map(); // adresse -> résultat de la dernière vérification du certificat présenté
let currentApiUrl = ""; // celle que la page utilise en ce moment

const defaultsFile = () => path.join(__dirname, "defaults.json");

// ---------------------------------------------------------------------------------------------
// Instance unique : une seconde ouverture remet simplement la fenêtre existante au premier plan
// (sinon le 2e serveur échouerait sur le port déjà pris).
// ---------------------------------------------------------------------------------------------
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(main);
}

// ---------------------------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------------------------
async function main() {
  sessionService = createSessionService({
    store: createSessionStore({ dir: app.getPath("userData"), safeStorage }),
    getApiUrl: () => currentApiUrl,
    fetchImpl: netFetch,
  });
  applySecurityPolicy();
  registerIpc();
  buildMenu();
  createWindow();

  apiUrls = addressBook.loadApiUrls(app.getPath("userData"), defaultsFile());
  pinnedCas = addressBook.loadPinnedCas(app.getPath("userData"));

  let picked = null;
  try {
    // Le serveur interne démarre pendant qu'on teste les adresses : aucune attente en plus.
    const [, resolved] = await Promise.all([startAndWaitForServer(), resolveAddress()]);
    picked = resolved.picked;
    await mainWindow.loadURL(ORIGIN);
    pageLoaded = true;
  } catch (err) {
    if (isQuitting) return;
    dialog.showErrorBox(
      `${APP_TITLE} - cannot start`,
      `${err.message}\n\n` +
        `If port ${PORT} is already used by another program, close it and start the application again.` +
        (serverStderrTail ? `\n\nTechnical details:\n${serverStderrTail}` : ""),
    );
    app.quit();
    return;
  }

  startAddressMonitoring();
  if (app.isPackaged) setupAutoUpdate();

  if (!picked && mainWindow) {
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "warning",
      title: "Server not reachable",
      message: "The BackOS server does not answer.",
      detail:
        `Tried:\n${apiUrls.join("\n")}\n\n` +
        "Check your network (or switch your WireGuard tunnel on), or change the address.",
      buttons: ["Change the address…", "Continue"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) openSettings();
  }
}

async function startAndWaitForServer() {
  if (!DEV_MODE) {
    // Sans ce contrôle, si "next dev" (ou autre chose) occupe déjà le port, l'app se brancherait sur CE serveur-là.
    if (await isPortInUse()) throw new Error("Another program already answers at this address.");
    startServer();
  }
  await waitForServer();
  serverReady = true;
}

function isPortInUse() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port: PORT });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

function resolveServerEntry() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "server", "server.js")
    : path.join(__dirname, "server", "server.js");
}

function startServer() {
  const entry = resolveServerEntry();
  if (!fs.existsSync(entry)) {
    throw new Error(
      `Embedded server not found (${entry}). In development, run "pnpm prepare-server" ` +
        `in the desktop folder first (after "pnpm build" at the repository root).`,
    );
  }

  serverProcess = utilityProcess.fork(entry, [], {
    cwd: path.dirname(entry),
    stdio: "pipe",
    serviceName: "backos-next-server",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(PORT),
      // Loopback uniquement : le serveur n'est joignable que depuis cette machine.
      HOSTNAME: "127.0.0.1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });

  serverProcess.stderr?.on("data", (chunk) => {
    serverStderrTail = (serverStderrTail + chunk.toString()).slice(-1500);
  });
  serverProcess.stdout?.on("data", () => {}); // on vide le tampon pour ne jamais bloquer le serveur
  serverProcess.on("exit", (code) => {
    serverProcess = null;
    if (isQuitting) return;
    const error = new Error(`The internal server stopped (code ${code}).`);
    if (!serverReady) {
      serverExited = error; // pendant le démarrage : waitForServer() le voit et abandonne
    } else {
      // Pendant l'utilisation : on le dit clairement plutôt que de laisser une page cassée.
      dialog.showErrorBox(`${APP_TITLE} - error`, `${error.message} The application will close.`);
      app.quit();
    }
  });
}

function waitForServer() {
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      if (serverExited) return reject(serverExited);
      if (Date.now() > deadline) {
        return reject(new Error("The internal server did not start in time."));
      }
      const req = http.get({ host: "127.0.0.1", port: PORT, path: "/", timeout: 2000 }, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => setTimeout(attempt, 250));
      req.on("timeout", () => {
        req.destroy();
      });
    };
    attempt();
  });
}

// ---------------------------------------------------------------------------------------------
// Adresse du serveur BackOS
// ---------------------------------------------------------------------------------------------

/** Teste la liste, retient la première adresse qui répond (ou, à défaut, la première de la liste). */
async function resolveAddress() {
  const results = await addressBook.probeAll(apiUrls, ORIGIN, undefined, netFetch);
  const picked = addressBook.pickFirstReachable(results);
  if (picked) currentApiUrl = picked;
  else if (!apiUrls.includes(currentApiUrl)) currentApiUrl = apiUrls[0]; // rien ne répond : on garde la préférée
  return { picked, results };
}

/** Re-teste et, si l'adresse retenue change, recharge la page pour qu'elle utilise la nouvelle. */
async function reselectAddress() {
  const before = currentApiUrl;
  await resolveAddress();
  if (currentApiUrl !== before && mainWindow && pageLoaded) {
    mainWindow.webContents.reloadIgnoringCache();
  }
}

function startAddressMonitoring() {
  let failures = 0;
  let checking = false;

  setInterval(async () => {
    // Avec une seule adresse il n'y a rien à choisir : on ne fait aucun test en arrière-plan.
    if (checking || apiUrls.length < 2 || !pageLoaded) return;
    checking = true;
    try {
      const r = await addressBook.probeOne(currentApiUrl, ORIGIN, undefined, netFetch);
      failures = r.reachable ? 0 : failures + 1;
      // Deux échecs de suite (~40 s) avant de basculer : un petit raté réseau ne recharge pas la page.
      if (failures >= 2) {
        failures = 0;
        await reselectAddress();
      }
    } finally {
      checking = false;
    }
  }, ADDRESS_CHECK_INTERVAL_MS);

  // Sortie de veille : le réseau a très probablement changé (maison <-> ailleurs).
  powerMonitor.on("resume", () => {
    setTimeout(() => reselectAddress().catch(() => {}), 4000);
  });
}

// ---------------------------------------------------------------------------------------------
// Communication avec les pages (IPC)
// ---------------------------------------------------------------------------------------------
function registerIpc() {
  // Appelé par preload.js avant l'affichage de la page : information non sensible, sans contrôle.
  ipcMain.on("backos:get-api-url", (event) => {
    event.returnValue = currentApiUrl;
  });

  // Seule la page de l'application (fenêtre principale, cadre principal, origine exacte) peut toucher à la session.
  const fromMainPage = (event) => {
    const frame = event.senderFrame;
    if (
      !mainWindow ||
      event.sender !== mainWindow.webContents ||
      !frame ||
      frame !== event.sender.mainFrame ||
      !isAllowedNavigation(frame.url, ORIGIN)
    ) {
      throw new Error("Not allowed.");
    }
  };

  ipcMain.handle("session:store", (event, refreshToken) => {
    fromMainPage(event);
    if (typeof refreshToken !== "string" || refreshToken.length === 0 || refreshToken.length > 4096) return { ok: false };
    return { ok: true, persisted: sessionService.store(refreshToken) };
  });
  ipcMain.handle("session:refresh", (event) => {
    fromMainPage(event);
    return sessionService.refresh();
  });
  ipcMain.handle("session:logout", (event, accessToken) => {
    fromMainPage(event);
    return sessionService.logout(typeof accessToken === "string" ? accessToken.slice(0, 4096) : "");
  });
  ipcMain.handle("session:clear", (event) => {
    fromMainPage(event);
    return sessionService.clear();
  });

  const fromSettings = (event) => {
    if (!settingsWindow || event.sender !== settingsWindow.webContents) throw new Error("Not allowed.");
  };

  // La fenêtre envoie { urls, pins } (deux textes). Un simple texte reste accepté (adresses seulement).
  const readSettingsInput = (input) => {
    const raw = typeof input === "string" ? { urls: input } : (input ?? {});
    const parsed = addressBook.parseListDetailed(raw.urls);
    const fingerprints = parseFingerprints(typeof raw.pins === "string" ? raw.pins : pinnedCas.map(formatFingerprint).join("\n"));
    return { ...parsed, ...fingerprints };
  };

  ipcMain.handle("settings:get", (event) => {
    fromSettings(event);
    return { apiUrls, pins: pinnedCas.map(formatFingerprint), current: currentApiUrl, origin: ORIGIN };
  });

  ipcMain.handle("settings:test", async (event, input) => {
    fromSettings(event);
    const { urls, rejected, pins, invalid } = readSettingsInput(input);
    // On essaie les adresses ET les empreintes saisies, sans rien enregistrer.
    presentedCerts.clear();
    const results = await probeWithFreshSession(urls, pins);
    // Pour un échec de certificat, dit à l'utilisateur POURQUOI, et quelle CA le serveur a présentée (à comparer).
    for (const r of results) {
      const seen = presentedCerts.get(hostOf(r.url));
      if (r.error === "certificate" && seen) {
        r.certificate = { reason: seen.reason, caFingerprint: seen.caFingerprint ? formatFingerprint(seen.caFingerprint) : null };
      }
    }
    return { urls, rejected, invalidPins: invalid, results };
  });

  ipcMain.handle("settings:save", async (event, input) => {
    fromSettings(event);
    const { urls, rejected, pins, invalid } = readSettingsInput(input);
    if (rejected.some((r) => r.reason === "insecure")) {
      return { ok: false, error: "An address starts with http:// : unencrypted addresses are only accepted for this computer. Use https://." };
    }
    if (invalid.length) {
      return { ok: false, error: `Not a valid fingerprint: ${invalid[0]}. It is 64 hexadecimal digits (SHA-256), as shown by the server.` };
    }
    if (!urls.length) {
      return { ok: false, error: "Enter at least one valid address (starting with https://)." };
    }
    const pinsChanged = pins.join(",") !== pinnedCas.join(",");
    addressBook.saveApiUrls(app.getPath("userData"), urls);
    addressBook.savePinnedCas(app.getPath("userData"), pins);
    apiUrls = urls;
    pinnedCas = pins;
    if (pinsChanged) {
      // Chromium a gardé en cache le verdict précédent pour ce serveur (voir installCertificateVerifier) : seul un
      // redémarrage garantit que la nouvelle confiance est appliquée, et que celle qu'on retire l'est aussi.
      setTimeout(() => {
        app.relaunch();
        app.exit(0);
      }, 300);
      return { ok: true, restarting: true };
    }
    await resolveAddress();
    if (mainWindow && pageLoaded) mainWindow.webContents.reloadIgnoringCache();
    settingsWindow?.close();
    return { ok: true };
  });

  ipcMain.handle("settings:close", (event) => {
    fromSettings(event);
    settingsWindow?.close();
  });
}

function openSettings() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }
  settingsWindow = new BrowserWindow({
    parent: mainWindow ?? undefined,
    modal: Boolean(mainWindow),
    width: 640,
    height: 760,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: "Server address",
    backgroundColor: BG_COLOR,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "settings-preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  settingsWindow.setMenu(null);
  settingsWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  settingsWindow.webContents.on("will-navigate", (e) => e.preventDefault());
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
  settingsWindow.loadFile(path.join(__dirname, "settings.html"));
}

// ---------------------------------------------------------------------------------------------
// Fenêtre principale et menu
// ---------------------------------------------------------------------------------------------
const stateFile = () => path.join(app.getPath("userData"), "window-state.json");

function loadWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), "utf8"));
    if (Number.isFinite(s.width) && Number.isFinite(s.height)) return s;
  } catch {
    // premier lancement ou fichier illisible : valeurs par défaut
  }
  return { width: 1360, height: 860 };
}

function saveWindowState(win) {
  try {
    const maximized = win.isMaximized();
    const bounds = maximized ? win.getNormalBounds() : win.getBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({ ...bounds, maximized }));
  } catch {
    // non critique
  }
}

const LOADING_HTML =
  "data:text/html;charset=utf-8," +
  encodeURIComponent(`<!doctype html><meta charset="utf-8"><title>${APP_TITLE}</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;background:${BG_COLOR};
color:#9aa0ae;font:15px system-ui,sans-serif"><div style="text-align:center">
<div style="font-size:22px;color:#e8eaf0;letter-spacing:.04em;margin-bottom:10px">${APP_TITLE}</div>Starting…</div>`);

function createWindow() {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    title: APP_TITLE,
    backgroundColor: BG_COLOR,
    autoHideMenuBar: true, // le menu apparaît en appuyant sur Alt
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      // Le site chargé est du web "normal" : aucune API Node n'est exposée à la page.
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (state.maximized) mainWindow.maximize();

  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("close", () => saveWindowState(mainWindow));
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  mainWindow.webContents.on("page-title-updated", (e) => {
    e.preventDefault(); // le titre de la fenêtre reste celui de l'application
  });

  // Tout lien qui sort de l'application s'ouvre dans le navigateur par défaut, jamais dans la fenêtre.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    // Origine EXACTE (pas un simple préfixe : "http://localhost:3000.evil.example" commence par l'origine
    // de l'application) ; seule la page d'attente interne est admise parmi les "data:".
    if (!isAllowedNavigation(url, ORIGIN, [LOADING_HTML])) {
      event.preventDefault();
      openExternal(url);
    }
  });
  if (!DEVTOOLS_ALLOWED) {
    mainWindow.webContents.on("devtools-opened", () => mainWindow?.webContents.closeDevTools());
  }

  mainWindow.loadURL(LOADING_HTML);
}

/**
 * CA privée du serveur BackOS : acceptée si, et seulement si, son empreinte a été épinglée par l'utilisateur,
 * le certificat est réellement signé par elle, et l'adresse est l'une de celles configurées (voir lib/tls-pin.js).
 *
 * PIÈGE : Chromium garde en cache le verdict de chaque certificat pour la durée de la session, sans rappeler ce
 * vérificateur (constaté sur Electron 44 : un seul appel au démarrage, puis plus rien). Un essai raté (empreinte
 * pas encore saisie) resterait donc raté même après correction. D'où deux règles :
 *   - chaque "Test addresses" utilise une session NEUVE (cache vide), voir probeWithFreshSession() ;
 *   - enregistrer de nouvelles empreintes REDÉMARRE l'application (voir settings:save).
 */
function installCertificateVerifier() {
  session.defaultSession.setCertificateVerifyProc(
    createCertificateVerifier({
      getHosts: () => new Set([...apiUrls, currentApiUrl].filter((u) => u.startsWith("https:")).map(hostOf)),
      getPins: () => new Set(pinnedCas),
      onPresented: (host, result) => presentedCerts.set(host, result),
    }),
  );
}

let probeCount = 0;

/** Teste des adresses avec des empreintes d'essai (pas encore enregistrées), dans une session jetable au cache vide. */
async function probeWithFreshSession(urls, pins) {
  // Pas de préfixe "persist:" : la session vit en mémoire seulement et disparaît avec le test.
  const probeSession = session.fromPartition(`backos-probe-${++probeCount}`);
  const hosts = new Set(urls.filter((u) => u.startsWith("https:")).map(hostOf));
  const pinSet = new Set(pins);
  probeSession.setCertificateVerifyProc(
    createCertificateVerifier({
      getHosts: () => hosts,
      getPins: () => pinSet,
      onPresented: (host, result) => presentedCerts.set(host, result),
    }),
  );
  try {
    return await addressBook.probeAll(urls, ORIGIN, undefined, (url, init) => probeSession.fetch(url, init));
  } finally {
    await probeSession.closeAllConnections().catch(() => {});
  }
}

/** Nom d'hôte d'une adresse, sans crochets IPv6 ("" si illisible). */
function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^\[|\]$/g, "");
  } catch {
    return "";
  }
}

/** `fetch` de la pile réseau d'Electron : il passe par la vérification de certificats ci-dessus (celui de Node, non). */
function netFetch(url, init) {
  return electronNet.fetch(url, init);
}

function openExternal(url) {
  if (isSafeExternalUrl(url)) shell.openExternal(url);
}

/**
 * Règles de sécurité de la session Electron : permissions refusées par défaut, CSP sur les pages de
 * l'application, aucun <webview>. BACKOS_DESKTOP_CSP=off désactive uniquement la CSP (dépannage).
 */
function applySecurityPolicy() {
  const ses = session.defaultSession;
  installCertificateVerifier();

  ses.setPermissionRequestHandler((_webContents, permission, callback) => callback(ALLOWED_PERMISSIONS.has(permission)));
  ses.setPermissionCheckHandler((_webContents, permission) => ALLOWED_PERMISSIONS.has(permission));

  if (process.env.BACKOS_DESKTOP_CSP !== "off") {
    ses.webRequest.onHeadersReceived((details, callback) => {
      if (!isAllowedNavigation(details.url, ORIGIN)) return callback({});
      const headers = {};
      for (const [name, value] of Object.entries(details.responseHeaders ?? {})) {
        if (name.toLowerCase() !== "content-security-policy") headers[name] = value;
      }
      headers["Content-Security-Policy"] = [buildCsp({ origin: ORIGIN, apiUrls: [...apiUrls, currentApiUrl], dev: DEV_MODE })];
      callback({ responseHeaders: headers });
    });
  }

  app.on("web-contents-created", (_event, contents) => {
    contents.on("will-attach-webview", (event) => event.preventDefault());
  });
}

/**
 * Ouvre dans l'application un lien BackOS copié ailleurs (lien d'activation, d'invitation...).
 * Le serveur envoie des liens du type http://<adresse>/activate?token=... : on garde le chemin et
 * on le rejoue sur l'adresse de l'application, quel que soit l'hôte du lien d'origine.
 */
function openLinkFromClipboard() {
  if (!mainWindow || !pageLoaded) return;
  let link = null;
  try {
    const u = new URL(clipboard.readText().trim());
    if (u.protocol === "http:" || u.protocol === "https:") link = u;
  } catch {
    // pas un lien
  }
  if (!link) {
    dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "No link found",
      message: "There is no link in the clipboard.",
      detail: "Copy the link you received (for example your activation link), then try again.",
    });
    return;
  }
  mainWindow.loadURL(`${ORIGIN}${link.pathname}${link.search}${link.hash}`);
}

function showAbout() {
  dialog.showMessageBox(mainWindow ?? undefined, {
    type: "info",
    title: `About ${APP_TITLE}`,
    message: `${APP_TITLE} ${app.getVersion()}`,
    detail:
      `Server in use: ${currentApiUrl || "none"}\n` +
      `Configured addresses: ${apiUrls.length}\n` +
      `Settings folder: ${app.getPath("userData")}`,
  });
}

function buildMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        { label: "Server address…", accelerator: "CmdOrCtrl+,", click: openSettings },
        { label: "Open link from clipboard", accelerator: "CmdOrCtrl+Shift+V", click: openLinkFromClipboard },
        { type: "separator" },
        { role: "quit", label: "Quit" },
      ],
    },
    {
      label: "View",
      submenu: [
        { role: "reload", label: "Reload" },
        { type: "separator" },
        { role: "zoomIn", label: "Zoom in" },
        { role: "zoomOut", label: "Zoom out" },
        { role: "resetZoom", label: "Actual size" },
        { type: "separator" },
        { role: "togglefullscreen", label: "Full screen" },
        ...(DEVTOOLS_ALLOWED ? [{ role: "toggleDevTools", label: "Developer tools" }] : []),
      ],
    },
    { label: "Help", submenu: [{ label: `About ${APP_TITLE}`, click: showAbout }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------------------------
// Mises à jour automatiques (GitHub Releases)
// ---------------------------------------------------------------------------------------------
function setupAutoUpdate() {
  // Chargé ici et pas en haut du fichier : electron-updater n'a de sens que dans l'app installée.
  const { autoUpdater } = require("electron-updater");

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on("error", (err) => {
    // Silencieux pour l'utilisateur (pas de réseau, GitHub injoignable...) : on réessaiera plus tard.
    console.error("[auto-update]", err?.message ?? err);
  });

  autoUpdater.on("update-downloaded", async (info) => {
    if (!mainWindow) return;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: "info",
      title: "Update available",
      message: `Version ${info.version} is ready.`,
      detail: "It will be installed the next time you close the application.",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      isQuitting = true;
      autoUpdater.quitAndInstall();
    }
  });

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, UPDATE_CHECK_INTERVAL_MS);
}

// ---------------------------------------------------------------------------------------------
// Fermeture : on arrête proprement le serveur interne
// ---------------------------------------------------------------------------------------------
app.on("before-quit", () => {
  isQuitting = true;
  if (serverProcess) serverProcess.kill();
});

app.on("window-all-closed", () => {
  app.quit();
});
