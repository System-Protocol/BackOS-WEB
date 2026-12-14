"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const api = require("../lib/api-address");

function serve(status, headers = {}) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      res.writeHead(status, headers);
      res.end("{}");
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}/api` }));
  });
}

test("normalizeUrl : nettoie et complète", () => {
  assert.equal(api.normalizeUrl("https://192.168.1.20:4803/api/"), "https://192.168.1.20:4803/api");
  assert.equal(api.normalizeUrl("  https://10.8.0.1:4803  "), "https://10.8.0.1:4803/api");
  assert.equal(api.normalizeUrl("https://demo.example.org/api"), "https://demo.example.org/api");
});

test("http:// n'est accepté que pour CETTE machine ; toute autre adresse doit être en https://", () => {
  for (const local of ["http://localhost:4803/api", "http://127.0.0.1:4803", "http://[::1]:4803/api", "http://dev.localhost:3000/api"]) {
    assert.ok(api.normalizeUrl(local), local);
  }
  for (const remote of ["http://192.168.1.20:4803/api", "http://10.8.0.1:4803", "http://demo.example.org/api", "http://localhost.evil.example/api"]) {
    assert.equal(api.normalizeUrl(remote), null, remote);
    assert.equal(api.checkUrl(remote).error, "insecure", remote);
  }
  assert.equal(api.checkUrl("pas une adresse").error, "invalid");
  assert.equal(api.isLoopbackHost("127.0.0.1"), true);
  assert.equal(api.isLoopbackHost("128.0.0.1"), false);
});

test("BACKOS_ALLOW_INSECURE_HTTP=1 lève la règle (dépannage), et rien d'autre ne le fait", () => {
  const before = process.env.BACKOS_ALLOW_INSECURE_HTTP;
  try {
    process.env.BACKOS_ALLOW_INSECURE_HTTP = "true";
    assert.equal(api.normalizeUrl("http://192.168.1.20:4803/api"), null);
    process.env.BACKOS_ALLOW_INSECURE_HTTP = "1";
    assert.equal(api.normalizeUrl("http://192.168.1.20:4803/api"), "http://192.168.1.20:4803/api");
  } finally {
    if (before === undefined) delete process.env.BACKOS_ALLOW_INSECURE_HTTP;
    else process.env.BACKOS_ALLOW_INSECURE_HTTP = before;
  }
});

test("parseListDetailed : explique pourquoi une adresse est refusée", () => {
  const { urls, rejected } = api.parseListDetailed("https://a:1/api\nhttp://192.168.1.20:4803/api\nn'importe quoi\n\nhttps://a:1/api/");
  assert.deepEqual(urls, ["https://a:1/api"]);
  assert.deepEqual(rejected, [
    { input: "http://192.168.1.20:4803/api", reason: "insecure" },
    { input: "n'importe quoi", reason: "invalid" },
  ]);
});

test("normalizeUrl : refuse ce qui n'est pas une adresse http(s) sûre", () => {
  assert.equal(api.normalizeUrl(""), null);
  assert.equal(api.normalizeUrl("pas une adresse"), null);
  assert.equal(api.normalizeUrl("ftp://exemple.org/api"), null);
  assert.equal(api.normalizeUrl("javascript:alert(1)"), null);
  assert.equal(api.normalizeUrl("http://user:mdp@exemple.org/api"), null);
});

test("parseList : ordre conservé, doublons et lignes invalides retirés", () => {
  const list = api.parseList("https://a:1/api\nn'importe quoi\nhttps://b:2/api, https://a:1/api/");
  assert.deepEqual(list, ["https://a:1/api", "https://b:2/api"]);
});

test("probeOne : 200 et 503 comptent comme joignable, 404 non", async () => {
  const ok = await serve(200, { "access-control-allow-origin": "*" });
  const degraded = await serve(503);
  const notFound = await serve(404);
  try {
    const a = await api.probeOne(ok.base, "http://localhost:3000");
    assert.equal(a.reachable, true);
    assert.equal(a.corsOk, true);
    const b = await api.probeOne(degraded.base, "http://localhost:3000");
    assert.equal(b.reachable, true);
    assert.equal(b.corsOk, false);
    const c = await api.probeOne(notFound.base, "http://localhost:3000");
    assert.equal(c.reachable, false);
  } finally {
    for (const s of [ok, degraded, notFound]) s.server.close();
  }
});

test("probeOne : un port fermé n'est pas joignable", async () => {
  const r = await api.probeOne("http://127.0.0.1:1/api", "http://localhost:3000", 1000);
  assert.equal(r.reachable, false);
});

test("pickFirstReachable : la première de la liste qui répond, même si une suivante est plus rapide", async () => {
  const second = await serve(200);
  try {
    const dead = "http://127.0.0.1:1/api";
    const results = await api.probeAll([dead, second.base], "http://localhost:3000", 1000);
    assert.equal(api.pickFirstReachable(results), second.base);
    assert.equal(api.pickFirstReachable(await api.probeAll([dead], "http://localhost:3000", 1000)), null);
  } finally {
    second.server.close();
  }
});

test("loadApiUrls : réglage utilisateur > defaults.json > adresse de repli", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "backos-"));
  const defaults = path.join(dir, "defaults.json");

  assert.deepEqual(api.loadApiUrls(dir, defaults), [api.DEFAULT_API_URL]);

  fs.writeFileSync(defaults, JSON.stringify({ apiUrls: ["https://10.8.0.1:4803", "https://192.168.1.20:4803/api"] }));
  assert.deepEqual(api.loadApiUrls(dir, defaults), ["https://10.8.0.1:4803/api", "https://192.168.1.20:4803/api"]);

  api.saveApiUrls(dir, ["https://autre:4803/api"]);
  assert.deepEqual(api.loadApiUrls(dir, defaults), ["https://autre:4803/api"]);

  fs.writeFileSync(path.join(dir, "config.json"), "{ pas du json");
  assert.deepEqual(api.loadApiUrls(dir, defaults), ["https://10.8.0.1:4803/api", "https://192.168.1.20:4803/api"]);
});

test("defaults.json avec une adresse http:// distante : refusée, retour à l'adresse locale de repli", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "backos-"));
  const defaults = path.join(dir, "defaults.json");
  fs.writeFileSync(defaults, JSON.stringify({ apiUrls: ["http://192.168.1.20:4803/api"] }));
  assert.deepEqual(api.loadApiUrls(dir, defaults), [api.DEFAULT_API_URL]);
});

test("empreintes épinglées : sauvegarde indépendante des adresses, normalisées, jamais perdues par une sauvegarde d'adresses", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "backos-"));
  const fp = "AB".repeat(32);
  api.savePinnedCas(dir, [fp]);
  assert.deepEqual(api.loadPinnedCas(dir), [fp]);
  api.saveApiUrls(dir, ["https://a:1/api"]); // ne doit pas effacer l'épingle
  assert.deepEqual(api.loadPinnedCas(dir), [fp]);
  assert.deepEqual(api.loadApiUrls(dir, path.join(dir, "none.json")), ["https://a:1/api"]);
  api.savePinnedCas(dir, []);
  assert.deepEqual(api.loadPinnedCas(dir), []);
  assert.deepEqual(api.loadApiUrls(dir, path.join(dir, "none.json")), ["https://a:1/api"]); // adresses conservées
  // Une valeur corrompue dans le fichier est ignorée, pas acceptée.
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ pinnedCas: ["n'importe quoi", fp.toLowerCase(), 42] }));
  assert.deepEqual(api.loadPinnedCas(dir), [fp]);
});

test("probeOne : un échec de certificat est distingué d'un serveur injoignable", async () => {
  const certFail = await api.probeOne("https://192.168.1.20:4803/api", "http://localhost:3000", 1000, async () => {
    throw new TypeError("net::ERR_CERT_AUTHORITY_INVALID");
  });
  assert.equal(certFail.reachable, false);
  assert.equal(certFail.error, "certificate");
  const down = await api.probeOne("https://192.168.1.20:4803/api", "http://localhost:3000", 1000, async () => {
    throw new TypeError("net::ERR_CONNECTION_REFUSED");
  });
  assert.equal(down.error, "unreachable");
});
