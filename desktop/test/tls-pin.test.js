"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fx = require("./fixtures/pki");
const {
  normalizeFingerprint,
  formatFingerprint,
  parseFingerprints,
  verifyPinnedChain,
  declaresCa,
  chainFromElectronCertificate,
  createCertificateVerifier,
} = require("../lib/tls-pin");

const NOW = new Date(fx.TEST_NOW);
const day = 86_400_000;
const pins = new Set([fx.caFingerprint]);
const verify = (over = {}) =>
  verifyPinnedChain({ chainPems: [fx.leafPem, fx.caPem], hostname: "192.168.1.20", pins, now: NOW, ...over });

test("empreintes : accepte les écritures usuelles, refuse le reste", () => {
  const spaced = formatFingerprint(fx.caFingerprint);
  assert.match(spaced, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  for (const form of [fx.caFingerprint, spaced, spaced.toLowerCase(), `SHA256:${spaced}`, `sha-256 ${fx.caFingerprint.toLowerCase()}`, `  ${spaced}  `]) {
    assert.equal(normalizeFingerprint(form), fx.caFingerprint, form);
  }
  for (const bad of ["", "abc", fx.caFingerprint.slice(2), `${fx.caFingerprint}00`, "Z".repeat(64), null, undefined]) {
    assert.equal(normalizeFingerprint(bad), null, String(bad));
  }
});

test("empreintes : liste multi-lignes, doublons ignorés, invalides signalées", () => {
  const { pins: list, invalid } = parseFingerprints(`${formatFingerprint(fx.caFingerprint)}\n${fx.caFingerprint.toLowerCase()}, ${fx.evilCaFingerprint}; pas-une-empreinte\n\n`);
  assert.deepEqual(list, [fx.caFingerprint, fx.evilCaFingerprint]);
  assert.deepEqual(invalid, ["pas-une-empreinte"]);
});

test("accepte le serveur légitime pour chacune de ses adresses", () => {
  for (const hostname of ["192.168.1.20", "10.8.0.1", "127.0.0.1", "::1", "[::1]", "localhost", "host.docker.internal"]) {
    const r = verify({ hostname });
    assert.equal(r.ok, true, `${hostname}: ${r.reason}`);
    assert.equal(r.caFingerprint, fx.caFingerprint);
  }
});

test("refuse une adresse que le certificat ne couvre pas", () => {
  for (const hostname of ["192.168.1.99", "10.8.0.2", "evil.example", "localhost.evil.example", ""]) {
    assert.equal(verify({ hostname }).reason, "hostname-mismatch", hostname);
  }
});

test("CA non épinglée : refus, et l'empreinte présentée est rapportée pour que l'utilisateur la compare", () => {
  const r = verify({ pins: new Set() });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "unpinned");
  assert.equal(r.caFingerprint, fx.caFingerprint);
});

test("refuse un serveur d'une AUTRE CA, même avec les mêmes adresses", () => {
  const r = verify({ chainPems: [fx.evilLeafPem, fx.evilCaPem] });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "unpinned");
  assert.equal(r.caFingerprint, fx.evilCaFingerprint);
});

test("refuse un certificat FORGÉ qui porte le nom de la CA épinglée mais n'est pas signé par elle", () => {
  // Le serveur présente la VRAIE CA (donc l'empreinte est épinglée) avec une feuille signée par une autre clé.
  const r = verify({ chainPems: [fx.forgedLeafPem, fx.caPem] });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "bad-signature");
});

test("refuse une feuille signée par une autre CA même si le serveur y joint la CA épinglée", () => {
  assert.equal(verify({ chainPems: [fx.evilLeafPem, fx.evilCaPem, fx.caPem] }).reason, "bad-signature");
});

test("refuse un certificat expiré ou pas encore valide", () => {
  assert.equal(verify({ now: new Date(NOW.getTime() + 200 * day) }).reason, "expired");
  assert.equal(verify({ now: new Date(NOW.getTime() - 30 * day) }).reason, "not-yet-valid");
  assert.equal(verify({ now: new Date(NOW.getTime() + 100 * day) }).ok, true); // toujours valable à J+100
});

test("refuse un certificat qui n'est pas fait pour un serveur, ou qui est lui-même une CA", () => {
  assert.equal(verify({ chainPems: [fx.clientOnlyLeafPem, fx.caPem] }).reason, "not-a-server-certificate");
  assert.equal(verify({ chainPems: [fx.caAsLeafPem, fx.caPem] }).reason, "server-certificate-is-a-ca");
});

test("declaresCa : lit BasicConstraints même sans l'usage keyCertSign (Node.ca renvoie alors false)", () => {
  const { X509Certificate } = require("node:crypto");
  const der = (pem) => new X509Certificate(pem).raw;
  assert.equal(declaresCa(der(fx.leafPem)), false);
  assert.equal(declaresCa(der(fx.clientOnlyLeafPem)), false);
  assert.equal(declaresCa(der(fx.caPem)), true);
  assert.equal(declaresCa(der(fx.caAsLeafPem)), true);
  assert.equal(new X509Certificate(fx.caAsLeafPem).ca, false); // la raison d'être de declaresCa
  assert.equal(declaresCa(Buffer.from("rien à voir")), false);
});

test("refuse quand le serveur ne présente pas sa CA, ou envoie n'importe quoi", () => {
  assert.equal(verify({ chainPems: [fx.leafPem] }).reason, "no-ca-presented");
  assert.equal(verify({ chainPems: [] }).reason, "no-certificate");
  assert.equal(verify({ chainPems: ["not a pem"] }).reason, "unreadable-certificate");
  assert.equal(verify({ chainPems: [fx.leafPem, "garbage"] }).reason, "unreadable-certificate");
});

test("épingler le certificat de la FEUILLE ne suffit pas (seule une CA peut être épinglée)", () => {
  const { fingerprintOf } = require("../lib/tls-pin");
  const { X509Certificate } = require("node:crypto");
  const leafFp = fingerprintOf(new X509Certificate(fx.leafPem));
  const r = verifyPinnedChain({ chainPems: [fx.leafPem, fx.leafPem], hostname: "192.168.1.20", pins: new Set([leafFp]), now: NOW });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "pinned-certificate-is-not-a-ca");
});

// ----- adaptation à Electron ------------------------------------------------------------------

const electronCert = (...pems) => pems.reduceRight((issuer, data) => ({ data, issuerCert: issuer }), undefined);

test("chaîne Electron : le certificat puis ses émetteurs, boucles et excès ignorés", () => {
  assert.deepEqual(chainFromElectronCertificate(electronCert(fx.leafPem, fx.caPem)), [fx.leafPem, fx.caPem]);
  const loop = { data: fx.leafPem };
  loop.issuerCert = loop;
  assert.deepEqual(chainFromElectronCertificate(loop), [fx.leafPem]);
  assert.deepEqual(chainFromElectronCertificate(undefined), []);
  assert.ok(chainFromElectronCertificate(electronCert(...Array(20).fill(fx.caPem))).length <= 5);
});

function run(verifier, hostname, certificate) {
  let code;
  verifier({ hostname, certificate }, (c) => (code = c));
  return code;
}

test("vérificateur : accepte (0) uniquement les adresses configurées avec une CA épinglée valide", () => {
  const seen = [];
  const verifier = createCertificateVerifier({
    getHosts: () => new Set(["192.168.1.20", "10.8.0.1"]),
    getPins: () => pins,
    onPresented: (h, r) => seen.push([h, r.ok, r.reason ?? null]),
    now: () => NOW,
  });
  const good = electronCert(fx.leafPem, fx.caPem);
  assert.equal(run(verifier, "192.168.1.20", good), 0);
  assert.equal(run(verifier, "10.8.0.1", good), 0);
  // Adresse NON configurée : jamais d'acceptation par épinglage (-3 = laisser Chromium décider, qui refusera).
  assert.equal(run(verifier, "127.0.0.1", good), -3);
  assert.equal(run(verifier, "evil.example", good), -3);
  // Configurée mais certificat d'une autre CA / forgé : pas d'acceptation.
  assert.equal(run(verifier, "192.168.1.20", electronCert(fx.evilLeafPem, fx.evilCaPem)), -3);
  assert.equal(run(verifier, "192.168.1.20", electronCert(fx.forgedLeafPem, fx.caPem)), -3);
  assert.deepEqual(seen.map((s) => s.slice(1)).slice(0, 4), [
    [true, null],
    [true, null],
    [false, "unpinned"],
    [false, "bad-signature"],
  ].slice(0, 0).concat([[true, null], [true, null], [false, "unpinned"], [false, "bad-signature"]]));
});

test("vérificateur : sans épingle, rien n'est accepté par ce mécanisme ; une erreur interne ne devient jamais une acceptation", () => {
  const none = createCertificateVerifier({ getHosts: () => new Set(["192.168.1.20"]), getPins: () => new Set(), now: () => NOW });
  assert.equal(run(none, "192.168.1.20", electronCert(fx.leafPem, fx.caPem)), -3);
  const boom = createCertificateVerifier({ getHosts: () => { throw new Error("boom"); }, getPins: () => pins });
  assert.equal(run(boom, "192.168.1.20", electronCert(fx.leafPem, fx.caPem)), -3);
  const noCert = createCertificateVerifier({ getHosts: () => new Set(["192.168.1.20"]), getPins: () => pins, now: () => NOW });
  assert.equal(run(noCert, "192.168.1.20", undefined), -3);
});
