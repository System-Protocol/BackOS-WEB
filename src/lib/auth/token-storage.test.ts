import assert from "node:assert/strict";
import test from "node:test";
import { tokenStorage } from "./token-storage.ts";

type Win = { localStorage: Storage; backosDesktop?: unknown };

function fakeStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    key: (i: number) => [...data.keys()][i] ?? null,
  } as Storage;
}

function fakeDesktop(refreshResult: unknown = { status: "none" }) {
  const calls: Array<[string, unknown?]> = [];
  return {
    calls,
    bridge: {
      apiUrl: "http://x/api",
      session: {
        store: async (t: string) => (calls.push(["store", t]), { ok: true }),
        refresh: async () => (calls.push(["refresh"]), refreshResult),
        logout: async (a: string) => (calls.push(["logout", a]), { ok: true }),
        clear: async () => (calls.push(["clear"]), { ok: true }),
      },
    },
  };
}

function setWindow(w: Win | undefined) {
  (globalThis as { window?: Win }).window = w;
}

test.afterEach(() => {
  tokenStorage.clear();
  setWindow(undefined);
});

test("navigateur : comportement historique, les deux jetons dans localStorage", async () => {
  const ls = fakeStorage();
  setWindow({ localStorage: ls });
  assert.equal(tokenStorage.isDesktop(), false);
  await tokenStorage.setTokens({ accessToken: "ACC", refreshToken: "REF" });
  assert.equal(ls.getItem("bpg_access_token"), "ACC");
  assert.equal(ls.getItem("bpg_refresh_token"), "REF");
  assert.equal(tokenStorage.getAccessToken(), "ACC");
  assert.equal(tokenStorage.getRefreshToken(), "REF");
  tokenStorage.clear();
  assert.equal(ls.getItem("bpg_access_token"), null);
  assert.equal(tokenStorage.getRefreshToken(), null);
});

test("bureau : le jeton de rafraîchissement est confié au processus principal et JAMAIS écrit dans la page", async () => {
  const ls = fakeStorage();
  const d = fakeDesktop();
  setWindow({ localStorage: ls, backosDesktop: d.bridge });
  assert.equal(tokenStorage.isDesktop(), true);

  await tokenStorage.setTokens({ accessToken: "ACC", refreshToken: "REF" });
  assert.deepEqual(d.calls, [["store", "REF"]]);
  assert.equal(tokenStorage.getAccessToken(), "ACC"); // en mémoire
  assert.equal(tokenStorage.getRefreshToken(), null); // la page ne le possède pas
  assert.equal(ls.length, 0); // rien dans localStorage
});

test("bureau : init() renouvelle la session et migre les anciens jetons du localStorage", async () => {
  const ls = fakeStorage({ bpg_access_token: "OLD-ACC", bpg_refresh_token: "OLD-REF" });
  const d = fakeDesktop({ status: "ok", accessToken: "FRESH" });
  setWindow({ localStorage: ls, backosDesktop: d.bridge });

  await tokenStorage.init();

  assert.deepEqual(d.calls, [["store", "OLD-REF"], ["refresh"]]); // migré AVANT d'être effacé, puis renouvelé
  assert.equal(ls.length, 0); // l'ancien jeton en clair a disparu de la page
  assert.equal(tokenStorage.getAccessToken(), "FRESH");
});

test("bureau : init() sans session enregistrée ou refusée => aucun jeton d'accès", async () => {
  for (const status of ["none", "invalid", "unavailable"]) {
    const d = fakeDesktop({ status });
    setWindow({ localStorage: fakeStorage(), backosDesktop: d.bridge });
    await tokenStorage.init();
    assert.equal(tokenStorage.getAccessToken(), null, status);
    tokenStorage.clear();
  }
});

test("bureau : logout() passe par le processus principal puis efface tout", async () => {
  const d = fakeDesktop();
  setWindow({ localStorage: fakeStorage(), backosDesktop: d.bridge });
  await tokenStorage.setTokens({ accessToken: "ACC", refreshToken: "REF" });
  d.calls.length = 0;
  let serverLogoutCalled = false;
  await tokenStorage.logout(async () => void (serverLogoutCalled = true));
  assert.deepEqual(d.calls.slice(0, 1), [["logout", "ACC"]]);
  assert.equal(serverLogoutCalled, false); // la page n'a pas de jeton à envoyer
  assert.equal(tokenStorage.getAccessToken(), null);
});

test("navigateur : logout() révoque le jeton côté serveur puis efface tout, même si le serveur échoue", async () => {
  const ls = fakeStorage();
  setWindow({ localStorage: ls });
  await tokenStorage.setTokens({ accessToken: "ACC", refreshToken: "REF" });
  let sent = "";
  await tokenStorage.logout(async (rt) => {
    sent = rt;
    throw new Error("offline");
  });
  assert.equal(sent, "REF");
  assert.equal(ls.getItem("bpg_refresh_token"), null);
  assert.equal(tokenStorage.getAccessToken(), null);
});

test("session de récupération : le jeton d'accès reste en mémoire, jamais dans localStorage", () => {
  const ls = fakeStorage();
  setWindow({ localStorage: ls });
  tokenStorage.setSessionOnlyAccessToken("RECOVERY");
  assert.equal(tokenStorage.getAccessToken(), "RECOVERY");
  assert.equal(ls.length, 0);
  tokenStorage.clear();
  assert.equal(tokenStorage.getAccessToken(), null);
});
