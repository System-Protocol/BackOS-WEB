# C. Automatic address selection

[← Back to the README](../README.md)

Use this when you **move between situations**: at home (same network as the server) and away (through WireGuard). Instead of editing the address every time you move, you give the app **several addresses**, and it **picks the one that works** by itself.

| At a glance        |                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| **You set**        | A list of addresses in **File → Server address…**, one per line, preferred first                          |
| **The app does**   | Tests each address, uses the first one that answers, and tests again if the network changes               |
| **Needs**          | Guides [A](01-same-network.md) **and** [B](02-from-anywhere-wireguard.md) done once                       |

> [!NOTE]
> This is built into the desktop app: there is nothing to install or to code. It is **not** available in the Docker/web version (see the README's [Advanced](../README.md#path-c-run-it-in-a-browser-with-docker) section).

**On this page:** [How it works](#how-it-works) · [Set it up](#set-it-up) · [Rules to respect](#rules-to-respect) · [Check which address is used](#check-which-address-is-used) · [Troubleshooting](#troubleshooting) · [For maintainers](#for-maintainers)

---

## How it works

```
App starts
   │
   ├─ asks every address on your list, at the same time:  GET <address>/health
   │       https://192.168.1.20:4803/api/health   ← at home: answers in a few milliseconds
   │       https://10.8.0.1:4803/api/health       ← away: this one answers (tunnel on)
   │
   ├─ keeps the FIRST address of the list that answered
   │
   └─ while you work, it checks that address about every 20 seconds.
      Two failures in a row (about 40 s): it tests the list again,
      switches to the first address that answers and reloads the page.
      It also tests again a few seconds after the computer wakes up from sleep.
```

- The list is **in order of preference**. Put the fastest first: the local address, then WireGuard.
- Each test waits at most about **2.5 seconds**, and all tests run at the same time, so an address that is out of reach never makes the others wait.
- An answer of `200` (healthy) or `503` (reachable but degraded) both count as "the server is there".
- While you work, the app switches **only when the address in use stops answering**. It never jumps to a "better" address while the current one works, so a page you are filling in is not reloaded under your hands. A better address is picked up the next time you start the app, or when the computer wakes up from sleep (the app then chooses again, from the top of your list).

---

## Set it up

### 1. Do guides A and B once

You need both ways to work **separately** first: the local address must answer when you are at home (`curl --cacert backos-ca.crt https://192.168.1.20:4803/api/health`), and the WireGuard address must answer when you are away and the tunnel is on (`curl --cacert backos-ca.crt https://10.8.0.1:4803/api/health`).

### 2. Put both addresses in the app

Open **File → Server address…** (`Ctrl` + `,`) and type one address per line, **local address first**:

```
https://192.168.1.20:4803/api
https://10.8.0.1:4803/api
```

Click **Test addresses**. At home you expect ✓ on the first line and ✗ on the second (the tunnel is off): that is normal. Click **Save and apply**.

### 3. Use it

- **At home:** the local address answers first, so it is used. The WireGuard tunnel does not need to be on.
- **Away:** switch the WireGuard tunnel **on**, then open the app (or wait a minute if it is already open). The local address does not answer, the WireGuard one does.
- **You leave home while the app is open:** within about a minute the app tests the list again and switches. Switch the tunnel on first. If you are in a hurry, press `Ctrl` + `R` after the tunnel is up.

> [!TIP]
> Your administrator can put this list in the installer, so everyone gets it from the start. See [For maintainers](#for-maintainers).

---

## Rules to respect

1. **Only list addresses that lead to the same server.** The app treats them as interchangeable. Never put the **public demo** in the list: it is a different instance with different data, and you could sign in to it believing it is the real one. To use the demo, replace the list by the demo address alone, and put yours back afterwards.
2. **The server must accept the app's origin** (its `CORS_ORIGIN` setting): `http://localhost:24173`. With the default `CORS_ORIGIN=*` there is nothing to do. If it was restricted, the administrator must add that origin. **Test addresses** shows ⚠ when it looks refused.
3. **Away from home, switch the tunnel on.** With neither network available, no address answers: the app keeps the first address of the list and shows its usual *Network error*.

---

## Check which address is used

Open **Help → About BACKOS Control**: the line **Server in use** shows the address the app currently talks to.

---

## Troubleshooting

| Symptom                                                          | Cause and fix                                                                                                                                                       |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I use the slow address while the fast one is available           | The list order decides. Put the preferred address **first**, then save. The app does not change address while the current one works: restart it to pick the best one. |
| Away from home, it keeps failing                                 | The local address does not answer, so the app tries the next one. If it still fails, the tunnel is off, or the WireGuard address does not work: test it with `curl` (guide B). |
| Both addresses are ✓ in **Test addresses**, but actions fail      | Rare: the two addresses do not lead to the same server, or the server refuses the app's origin (rule 2). Check the ⚠ warning.                                       |
| The page reloads by itself once                                  | The address in use stopped answering and the app switched to another one. Expected when you change network.                                                         |
| *"The BackOS server does not answer"* at startup                 | No address of the list answers. Check the network or the tunnel, or click **Change the address…**.                                                                 |
| My list is back to the team's default                            | You deleted the settings folder (`%APPDATA%\BACKOS Control`). Set your list again.                                                                                 |

---

## For maintainers

- **Default list in the installer.** The GitHub repository variable `NEXT_PUBLIC_API_URL` accepts several addresses separated by commas, preferred first (for example `https://192.168.1.20:4803/api,https://10.8.0.1:4803/api`). The release workflow writes them to `desktop/defaults.json`, shipped inside the installer. Users get them until they save their own list, which is stored in `%APPDATA%\BACKOS Control\config.json` and wins. Details in [Publishing a release](04-publishing-a-release.md).
- **Where it lives.**
  - `desktop/lib/api-address.js`: normalising addresses, testing, choosing (unit-tested in `desktop/test/`).
  - `desktop/main.js`: tests at startup, the 20-second check, the wake-up check, the settings screen.
  - `desktop/preload.js`: hands the chosen address to the page as `window.backosDesktop.apiUrl`.
  - `src/config/site.config.ts`: reads that value on every access (falling back to the build-time `NEXT_PUBLIC_API_URL`, first address only, in a normal browser).
- **Tests run in the app, not in the page**, so they are not subject to the browser's CORS rules. The app sends the same `Origin` header as the page and warns when the server does not seem to allow it.

---

## Next

- Back to [A. Same network](01-same-network.md) or [B. From anywhere with WireGuard](02-from-anywhere-wireguard.md).
- Back to the [README](../README.md).
