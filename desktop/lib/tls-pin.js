"use strict";

/**
 * Épinglage de l'autorité de certification (CA) du serveur BackOS.
 *
 * Contexte : la pile LAN sert du HTTPS avec une CA PRIVÉE (voir DEPLOIEMENT_LAN.md côté serveur). Windows ne
 * la connaît pas, et on ne veut PAS l'installer dans le magasin de certificats de Windows (elle deviendrait
 * une autorité de confiance pour tout le système). À la place, l'application mémorise l'EMPREINTE (SHA-256)
 * de cette CA, que l'utilisateur a recopiée depuis le serveur, et ne lui fait confiance que pour les adresses
 * BackOS qu'il a configurées.
 *
 * Ce module ne dépend pas d'Electron : il vérifie, avec les fonctions cryptographiques de Node, que
 *   1. le serveur présente la CA épinglée (son empreinte est dans la liste) ;
 *   2. le certificat du serveur est RÉELLEMENT signé par cette CA (la signature est vérifiée : un faux
 *      certificat qui porte simplement le nom de la CA est refusé) ;
 *   3. il est valide aujourd'hui, utilisable pour un serveur TLS, qu'il n'est pas lui-même une CA ;
 *   4. il couvre l'adresse à laquelle on s'est connecté.
 */
const { X509Certificate, createHash } = require("node:crypto");
const net = require("node:net");

const SERVER_AUTH_OID = "1.3.6.1.5.5.7.3.1";
const MAX_CHAIN_LENGTH = 5;

/** Met une empreinte au format canonique (64 chiffres hexadécimaux en majuscules). null si invalide. */
function normalizeFingerprint(input) {
  const hex = String(input ?? "")
    .trim()
    .replace(/^sha-?256\s*[:/=]?\s*/i, "")
    .replace(/[\s:]/g, "")
    .toUpperCase();
  return /^[0-9A-F]{64}$/.test(hex) ? hex : null;
}

/** "AB:CD:..." : plus facile à comparer à l'œil. */
function formatFingerprint(hex) {
  return hex.match(/.{2}/g).join(":");
}

function fingerprintOf(cert) {
  return createHash("sha256").update(cert.raw).digest("hex").toUpperCase();
}

/** Texte (une empreinte par ligne, ou séparées par virgule / point-virgule) -> { pins, invalid }. */
function parseFingerprints(text) {
  const pins = [];
  const invalid = [];
  for (const part of String(text ?? "").split(/[\n,;]+/)) {
    if (!part.trim()) continue;
    const fp = normalizeFingerprint(part);
    if (!fp) invalid.push(part.trim());
    else if (!pins.includes(fp)) pins.push(fp);
  }
  return { pins, invalid };
}

/**
 * Le certificat porte-t-il BasicConstraints CA:TRUE ? On lit l'extension nous-mêmes : la propriété `ca`
 * de Node renvoie false pour un certificat marqué CA:TRUE sans l'usage keyCertSign, ce qui laisserait passer
 * comme "certificat de serveur" un certificat qui se déclare autorité.
 */
function declaresCa(der) {
  const OID = Buffer.from([0x06, 0x03, 0x55, 0x1d, 0x13]); // BasicConstraints (2.5.29.19)
  const at = der.indexOf(OID);
  if (at < 0) return false;
  let pos = at + OID.length;
  const readLength = () => {
    const first = der[pos++];
    if (first < 0x80) return first;
    const bytes = first & 0x7f;
    let length = 0;
    for (let i = 0; i < bytes; i++) length = (length << 8) | der[pos++];
    return length;
  };
  if (der[pos] === 0x01) pos += 3; // BOOLEAN "critical"
  if (der[pos++] !== 0x04) return false; // OCTET STRING enveloppant l'extension
  readLength();
  if (der[pos++] !== 0x30) return false; // SEQUENCE BasicConstraints
  readLength();
  return der[pos] === 0x01 && der[pos + 1] === 0x01 && der[pos + 2] !== 0x00; // cA BOOLEAN TRUE
}

function parseChain(chainPems) {
  return chainPems.slice(0, MAX_CHAIN_LENGTH).map((pem) => new X509Certificate(pem));
}

/**
 * @param {object} p
 * @param {string[]} p.chainPems  certificats présentés par le serveur, le sien d'abord, puis ceux qui le certifient
 * @param {string}   p.hostname   adresse (IP ou nom) à laquelle on s'est connecté
 * @param {Iterable<string>} p.pins  empreintes de CA acceptées (format canonique)
 * @param {Date} [p.now]
 * @returns {{ ok: true, caFingerprint: string } | { ok: false, reason: string, caFingerprint?: string }}
 */
function verifyPinnedChain({ chainPems, hostname, pins, now = new Date() }) {
  let chain;
  try {
    chain = parseChain(chainPems);
  } catch {
    return { ok: false, reason: "unreadable-certificate" };
  }
  if (chain.length === 0) return { ok: false, reason: "no-certificate" };
  const [leaf, ...issuers] = chain;
  if (issuers.length === 0) return { ok: false, reason: "no-ca-presented" };

  const pinSet = new Set(pins);
  const presentedCa = issuers[issuers.length - 1];
  const ca = issuers.find((c) => pinSet.has(fingerprintOf(c)));
  if (!ca) return { ok: false, reason: "unpinned", caFingerprint: fingerprintOf(presentedCa) };

  const caFingerprint = fingerprintOf(ca);
  const fail = (reason) => ({ ok: false, reason, caFingerprint });

  if (!ca.ca) return fail("pinned-certificate-is-not-a-ca");
  if (leaf.ca || declaresCa(leaf.raw)) return fail("server-certificate-is-a-ca");
  // La signature est vérifiée avec la CLÉ de la CA épinglée : porter le même nom ne suffit pas.
  if (!leaf.checkIssued(ca) || !leaf.verify(ca.publicKey)) return fail("bad-signature");

  for (const cert of [leaf, ca]) {
    if (now < cert.validFromDate) return fail("not-yet-valid");
    if (now > cert.validToDate) return fail("expired");
  }
  if (!Array.isArray(leaf.keyUsage) || !leaf.keyUsage.includes(SERVER_AUTH_OID)) return fail("not-a-server-certificate");

  const host = String(hostname ?? "").replace(/^\[|\]$/g, "");
  const covered = net.isIP(host) ? leaf.checkIP(host) : leaf.checkHost(host);
  if (covered === undefined) return fail("hostname-mismatch");

  return { ok: true, caFingerprint };
}

/**
 * Transforme le certificat d'une demande de vérification Electron (`request.certificate`) en liste de PEM :
 * le sien, puis les certificats d'émetteur que le serveur a présentés.
 */
function chainFromElectronCertificate(certificate) {
  const pems = [];
  for (let c = certificate; c && pems.length < MAX_CHAIN_LENGTH; c = c.issuerCert) {
    if (typeof c.data !== "string") break;
    pems.push(c.data);
    if (c.issuerCert === c) break;
  }
  return pems;
}

/**
 * Fonction à donner à `session.setCertificateVerifyProc`. Codes de retour d'Electron : 0 = accepter,
 * -2 = refuser, -3 = laisser Chromium décider (certificats publics normaux : la démo, par exemple).
 *
 * L'épinglage n'AJOUTE de la confiance que pour les adresses https configurées par l'utilisateur ; pour toute
 * autre adresse, ou en cas d'échec, c'est le comportement normal de Chromium (qui refuse une CA inconnue).
 */
function createCertificateVerifier({ getHosts, getPins, onPresented = () => {}, now = () => new Date() }) {
  return (request, callback) => {
    try {
      const hostname = String(request.hostname ?? "").replace(/^\[|\]$/g, "");
      if (!getHosts().has(hostname)) return callback(-3);

      const result = verifyPinnedChain({
        chainPems: chainFromElectronCertificate(request.certificate),
        hostname,
        pins: getPins(),
        now: now(),
      });
      onPresented(hostname, result);
      return callback(result.ok ? 0 : -3);
    } catch {
      return callback(-3);
    }
  };
}

module.exports = {
  normalizeFingerprint,
  formatFingerprint,
  fingerprintOf,
  parseFingerprints,
  verifyPinnedChain,
  declaresCa,
  chainFromElectronCertificate,
  createCertificateVerifier,
};
