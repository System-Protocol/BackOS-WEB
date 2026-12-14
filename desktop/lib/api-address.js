"use strict";

/**
 * Choix de l'adresse du serveur BackOS (API), sans rien reconstruire.
 *
 * L'utilisateur peut déclarer plusieurs adresses du MEME serveur, par ordre de préférence
 * (par exemple : l'adresse locale, puis l'adresse WireGuard). L'application utilise la première
 * qui répond à `GET <adresse>/health`. Ce module ne dépend pas d'Electron : il est testé seul
 * (desktop/test/).
 */

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_API_URL = "http://localhost:4803/api";
const PROBE_TIMEOUT_MS = 2500;

/** Cette machine elle-même : le trafic n'en sort jamais, un serveur de développement local peut rester en http. */
function isLoopbackHost(hostname) {
  const host = String(hostname ?? "").replace(/^\[|\]$/g, "").toLowerCase();
  return host === "localhost" || host.endsWith(".localhost") || host === "::1" || /^127\.\d+\.\d+\.\d+$/.test(host);
}

/**
 * Juge une adresse saisie. http(s) obligatoire, pas de "/" final, "/api" ajouté si l'adresse n'a pas de chemin.
 *
 * RÈGLE : une adresse http:// (non chiffrée) n'est acceptée QUE pour cette machine. Jetons de connexion, codes et
 * données passeraient sinon en clair sur le réseau. BACKOS_ALLOW_INSECURE_HTTP=1 lève la règle (dépannage seulement).
 *
 * @returns {{ url: string } | { error: "invalid" | "insecure" }}
 */
function checkUrl(input) {
  const raw = String(input ?? "").trim();
  if (!raw) return { error: "invalid" };
  let url;
  try {
    url = new URL(raw);
  } catch {
    return { error: "invalid" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { error: "invalid" };
  if (url.username || url.password) return { error: "invalid" };
  if (url.protocol === "http:" && !isLoopbackHost(url.hostname) && process.env.BACKOS_ALLOW_INSECURE_HTTP !== "1") {
    return { error: "insecure" };
  }
  const pathname = url.pathname.replace(/\/+$/, "") || "/api";
  return { url: `${url.origin}${pathname}` };
}

/** Adresse normalisée, ou null si elle est inutilisable ou non chiffrée. */
function normalizeUrl(input) {
  return checkUrl(input).url ?? null;
}

/** Texte (une adresse par ligne, ou séparées par des virgules) -> adresses retenues et adresses refusées (avec la raison). */
function parseListDetailed(text) {
  const seen = new Set();
  const urls = [];
  const rejected = [];
  for (const part of String(text ?? "").split(/[\n,;]+/)) {
    if (!part.trim()) continue;
    const checked = checkUrl(part);
    if (checked.error) rejected.push({ input: part.trim(), reason: checked.error });
    else if (!seen.has(checked.url)) {
      seen.add(checked.url);
      urls.push(checked.url);
    }
  }
  return { urls, rejected };
}

/** Transforme un texte en liste propre (les adresses refusées sont simplement ignorées). */
function parseList(text) {
  return parseListDetailed(text).urls;
}

/**
 * Teste une adresse. `reachable` = le serveur répond (200 = sain, 503 = joignable mais dégradé).
 * `corsOk` indique si le serveur semble accepter l'origine de l'application (info, jamais bloquant).
 */
async function probeOne(base, origin, timeoutMs = PROBE_TIMEOUT_MS, fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Dans l'application on passe `net.fetch` d'Electron : il passe par la vérification de certificats de la
    // session (voir tls-pin.js). Le `fetch` de Node, lui, ne connaît pas l'épinglage.
    const res = await fetchImpl(`${base}/health`, {
      signal: controller.signal,
      cache: "no-store",
      headers: { Origin: origin },
    });
    const allow = res.headers.get("access-control-allow-origin");
    await res.arrayBuffer().catch(() => {});
    return {
      url: base,
      reachable: res.status === 200 || res.status === 503,
      status: res.status,
      corsOk: allow === "*" || allow === origin,
      error: null,
    };
  } catch (err) {
    const timedOut = err && err.name === "AbortError";
    // "certificate" = le serveur répond mais son certificat n'est pas digne de confiance (CA non épinglée...).
    const certificate = /ERR_CERT|ERR_SSL|certificate|self[- ]signed|SSL|TLS/i.test(String(err && (err.message || err.cause?.message || err)));
    return {
      url: base,
      reachable: false,
      status: null,
      corsOk: null,
      error: timedOut ? "no answer" : certificate ? "certificate" : "unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Teste toutes les adresses en même temps : une adresse injoignable ne fait pas attendre les autres. */
function probeAll(urls, origin, timeoutMs, fetchImpl) {
  return Promise.all(urls.map((u) => probeOne(u, origin, timeoutMs, fetchImpl)));
}

/** La première adresse de la liste (donc la préférée) qui répond, sinon null. */
function pickFirstReachable(results) {
  const hit = results.find((r) => r.reachable);
  return hit ? hit.url : null;
}

/**
 * Liste d'adresses par défaut, livrée avec l'installeur (desktop/defaults.json, écrit au build à
 * partir de la variable GitHub NEXT_PUBLIC_API_URL). Peut contenir plusieurs adresses.
 */
function loadDefaults(defaultsFile) {
  try {
    const data = JSON.parse(fs.readFileSync(defaultsFile, "utf8"));
    const list = parseList((data.apiUrls ?? []).join("\n"));
    if (list.length) return list;
  } catch {
    // pas de fichier : valeur de repli ci-dessous
  }
  return [DEFAULT_API_URL];
}

/** Réglage de l'utilisateur (userData/config.json) s'il existe, sinon les valeurs par défaut. */
function loadApiUrls(userDataDir, defaultsFile) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(userDataDir, "config.json"), "utf8"));
    const list = parseList((data.apiUrls ?? []).join("\n"));
    if (list.length) return list;
  } catch {
    // pas encore de réglage : on utilise les valeurs par défaut
  }
  return loadDefaults(defaultsFile);
}

/** Contenu de userData/config.json ({} s'il n'existe pas ou est illisible). */
function readConfig(userDataDir) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(userDataDir, "config.json"), "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** Fusionne `patch` dans config.json sans effacer le reste (adresses et empreintes se sauvegardent séparément). */
function writeConfig(userDataDir, patch) {
  fs.mkdirSync(userDataDir, { recursive: true });
  const file = path.join(userDataDir, "config.json");
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ ...readConfig(userDataDir), ...patch }, null, 2));
  fs.renameSync(tmp, file);
}

function saveApiUrls(userDataDir, urls) {
  writeConfig(userDataDir, { apiUrls: urls });
}

/** Empreintes (SHA-256) des CA privées que l'utilisateur a choisi d'épingler. */
function loadPinnedCas(userDataDir) {
  const { parseFingerprints } = require("./tls-pin");
  const stored = readConfig(userDataDir).pinnedCas;
  return Array.isArray(stored) ? parseFingerprints(stored.join("\n")).pins : [];
}

function savePinnedCas(userDataDir, pins) {
  writeConfig(userDataDir, { pinnedCas: pins });
}

module.exports = {
  DEFAULT_API_URL,
  isLoopbackHost,
  checkUrl,
  normalizeUrl,
  parseList,
  parseListDetailed,
  probeOne,
  probeAll,
  pickFirstReachable,
  loadDefaults,
  loadApiUrls,
  saveApiUrls,
  loadPinnedCas,
  savePinnedCas,
};
