"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { createSessionStore } = require("../lib/session-store");
const { createSessionService } = require("../lib/session-service");
const { isAllowedNavigation, isSafeExternalUrl } = require("../lib/navigation");
const { buildCsp } = require("../lib/csp");

// "Chiffrement" de test réversible mais NON lisible en clair : prouve que le disque ne contient pas le jeton.
const fakeSafeStorage = (available = true) => ({
  isEncryptionAvailable: () => available,
  encryptString: (s) => Buffer.from(Buffer.from(s).reverse().toString("base64")),
  decryptString: (b) => Buffer.from(Buffer.from(b.toString(), "base64").reverse()).toString(),
});
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "backos-session-"));

test("session-store : le jeton est chiffré sur le disque, jamais en clair", () => {
  const dir = tmp();
  const store = createSessionStore({ dir, safeStorage: fakeSafeStorage() });
  assert.equal(store.save("SECRET-REFRESH-TOKEN"), true);
  const onDisk = fs.readFileSync(path.join(dir, "session.bin"));
  assert.ok(!onDisk.includes("SECRET-REFRESH-TOKEN"));
  // Un second démarrage (nouvelle instance, mémoire vide) le retrouve.
  assert.equal(createSessionStore({ dir, safeStorage: fakeSafeStorage() }).load(), "SECRET-REFRESH-TOKEN");
});

test("session-store : sans chiffrement système, RIEN n'est écrit sur le disque", () => {
  const dir = tmp();
  const store = createSessionStore({ dir, safeStorage: fakeSafeStorage(false) });
  assert.equal(store.save("SECRET"), false);
  assert.equal(fs.existsSync(path.join(dir, "session.bin")), false);
  assert.equal(store.load(), "SECRET"); // gardé en mémoire pour la durée de l'exécution
  assert.equal(createSessionStore({ dir, safeStorage: fakeSafeStorage(false) }).load(), null); // perdu au redémarrage
});

test("session-store : clear() efface mémoire et disque ; un fichier corrompu est ignoré et supprimé", () => {
  const dir = tmp();
  const store = createSessionStore({ dir, safeStorage: fakeSafeStorage() });
  store.save("T");
  store.clear();
  assert.equal(store.load(), null);
  assert.equal(fs.existsSync(path.join(dir, "session.bin")), false);

  fs.writeFileSync(path.join(dir, "session.bin"), "pas du tout chiffré \u0000\u0001");
  const broken = { ...fakeSafeStorage(), decryptString: () => { throw new Error("bad"); } };
  assert.equal(createSessionStore({ dir, safeStorage: broken }).load(), null);
  assert.equal(fs.existsSync(path.join(dir, "session.bin")), false);
});

test("session-store : un jeton vide ou non textuel efface au lieu d'enregistrer", () => {
  const store = createSessionStore({ dir: tmp(), safeStorage: fakeSafeStorage() });
  store.save("T");
  assert.equal(store.save(""), false);
  assert.equal(store.load(), null);
});

function makeService(responder, token = "OLD-REFRESH") {
  const store = createSessionStore({ dir: tmp(), safeStorage: fakeSafeStorage() });
  if (token) store.save(token);
  const calls = [];
  const service = createSessionService({
    store,
    getApiUrl: () => "http://10.8.0.1:4803/api",
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      return responder(url, init);
    },
  });
  return { store, service, calls };
}
const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

test("refresh : renvoie le jeton d'accès SEUL et enregistre le nouveau jeton de rafraîchissement", async () => {
  const { store, service, calls } = makeService(() => json(200, { accessToken: "ACCESS", refreshToken: "NEW-REFRESH" }));
  const result = await service.refresh();
  assert.deepEqual(result, { status: "ok", accessToken: "ACCESS" });
  assert.ok(!JSON.stringify(result).includes("REFRESH"));
  assert.equal(store.load(), "NEW-REFRESH");
  assert.equal(calls[0].url, "http://10.8.0.1:4803/api/auth/refresh");
  assert.equal(JSON.parse(calls[0].init.body).refreshToken, "OLD-REFRESH");
});

test("refresh : jeton refusé (401) => supprimé ; serveur injoignable ou en erreur => conservé", async () => {
  const invalid = makeService(() => json(401, {}));
  assert.deepEqual(await invalid.service.refresh(), { status: "invalid" });
  assert.equal(invalid.store.load(), null);

  const down = makeService(() => { throw new Error("ECONNREFUSED"); });
  assert.deepEqual(await down.service.refresh(), { status: "unavailable" });
  assert.equal(down.store.load(), "OLD-REFRESH");

  const broken = makeService(() => json(502, {}));
  assert.deepEqual(await broken.service.refresh(), { status: "unavailable" });
  assert.equal(broken.store.load(), "OLD-REFRESH");

  const garbage = makeService(() => json(200, { accessToken: 1 }));
  assert.deepEqual(await garbage.service.refresh(), { status: "unavailable" });
  assert.equal(garbage.store.load(), "OLD-REFRESH");
});

test("refresh : sans session enregistrée => none, sans appel réseau", async () => {
  const { service, calls } = makeService(() => json(200, {}), null);
  assert.deepEqual(await service.refresh(), { status: "none" });
  assert.equal(calls.length, 0);
});

test("refresh : deux appels simultanés = UN seul appel réseau (pas de double rotation)", async () => {
  let n = 0;
  const { service, calls } = makeService(async () => { n++; await new Promise((r) => setTimeout(r, 20)); return json(200, { accessToken: "A", refreshToken: "R" }); });
  const [a, b] = await Promise.all([service.refresh(), service.refresh()]);
  assert.deepEqual(a, b);
  assert.equal(calls.length, 1);
  assert.equal(n, 1);
});

test("logout : le jeton est supprimé en local même si le serveur est injoignable", async () => {
  const { store, service, calls } = makeService(() => { throw new Error("offline"); });
  await service.logout("ACCESS");
  assert.equal(store.load(), null);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers.Authorization, "Bearer ACCESS");
  assert.equal(JSON.parse(calls[0].init.body).refreshToken, "OLD-REFRESH");
});

test("navigation : seule l'origine EXACTE de l'application est autorisée", () => {
  const origin = "http://localhost:3000";
  assert.equal(isAllowedNavigation("http://localhost:3000/dashboard?x=1#y", origin), true);
  for (const bad of [
    "http://localhost:3000.evil.example/",
    "http://localhost:3000@evil.example/",
    "http://localhost:30001/",
    "http://localhost:3000:80@evil.example/",
    "https://localhost:3000/",
    "http://evil.example/http://localhost:3000",
    "data:text/html,<script>alert(1)</script>",
    "javascript:alert(1)",
    "file:///C:/Windows/win.ini",
    "pas une url",
    "",
    null,
    undefined,
  ]) {
    assert.equal(isAllowedNavigation(bad, origin), false, String(bad));
  }
  const loading = "data:text/html;charset=utf-8,loading";
  assert.equal(isAllowedNavigation(loading, origin, [loading]), true);
  assert.equal(isAllowedNavigation(`${loading}<script>`, origin, [loading]), false);
});

test("navigation : seul http(s) peut être ouvert dans le navigateur par défaut", () => {
  assert.equal(isSafeExternalUrl("https://example.org/x"), true);
  assert.equal(isSafeExternalUrl("http://example.org"), true);
  for (const bad of ["file:///C:/x.exe", "javascript:alert(1)", "ms-msdt:/id", "smb://host/share", "x"]) {
    assert.equal(isSafeExternalUrl(bad), false, bad);
  }
});

test("csp : ne laisse la page parler qu'à elle-même et aux serveurs BackOS configurés", () => {
  const csp = buildCsp({ origin: "http://localhost:3000", apiUrls: ["http://10.8.0.1:4803/api", "https://demo.example.org/api", "n'importe quoi"] });
  const directive = (name) => csp.split("; ").find((d) => d.startsWith(`${name} `));
  assert.equal(directive("connect-src"), "connect-src 'self' http://10.8.0.1:4803 https://demo.example.org");
  assert.match(directive("img-src"), /blob:/);
  for (const must of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "frame-src 'none'"]) {
    assert.ok(csp.includes(must), must);
  }
  assert.ok(!directive("script-src").includes("unsafe-eval"));
  assert.ok(!csp.includes("ws://"));
});

test("csp : le mode développement autorise seulement l'évaluation et le WebSocket du serveur de dev", () => {
  const csp = buildCsp({ origin: "http://localhost:9173", apiUrls: [], dev: true });
  assert.ok(csp.includes("script-src 'self' 'unsafe-inline' 'unsafe-eval'"));
  assert.ok(csp.includes("connect-src 'self' ws://localhost:9173"));
});
