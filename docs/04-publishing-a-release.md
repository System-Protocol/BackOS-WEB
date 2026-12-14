# For maintainers: publishing a release

[← Back to the README](../README.md)

This page is for the person who maintains the app. Users never need it: they install the app once from the [Releases](https://github.com/System-Protocol/BackOS-WEB/releases) page and it updates itself.

| At a glance        |                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------- |
| **To ship a version** | `git tag v1.0.1` then `git push origin v1.0.1`                                                 |
| **What happens**   | GitHub builds the Windows installer (~10 min) and publishes it as a Release                       |
| **Users**          | Their app finds the new version by itself and offers to restart                                   |

**On this page:** [How it works](#how-it-works) · [One-time setup](#one-time-setup) · [Publish a version](#publish-a-version) · [What the CI checks](#what-the-ci-checks) · [Develop locally](#develop-locally) · [Good to know](#good-to-know)

---

## How it works

- The Next.js front (`output: "standalone"`) is **embedded in the application**. At launch it starts on `127.0.0.1:24173` (never exposed to the network) and is shown in a native window (Electron).
- The **server address is not built in**. The app tests the addresses of the user's list and hands the one that answers to the page. See [Automatic address selection](03-automatic-address-selection.md).
- The code of the application is in `desktop/`. It has its own `package.json` and `pnpm-lock.yaml`, so Electron never enters the Docker image or the web build.
- Updates come from this repository's GitHub Releases (`electron-updater`).

---

## One-time setup

1. Push the project to GitHub (branch `main`).
2. **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   - Name: `NEXT_PUBLIC_API_URL`
   - Value: the **default** address(es) the installer proposes, comma-separated, preferred first. For example `https://192.168.1.20:4803/api,https://10.8.0.1:4803/api`.

   This is only a **default for new installations**. Each user can change it in the app (**File → Server address…**) without any new release. The release workflow refuses to run if the variable is missing, so it never ships an app that defaults to `localhost`.
3. The server must accept the origin **`http://localhost:24173`** (`CORS_ORIGIN`; the default `*` already does).
4. **The repository must be public** (or a separate public repository must host the Releases). The installed apps read the Releases anonymously: with a private repository they never find an update. Note that a public Releases page publishes the application's code (it is inside the installer).
5. Optional but recommended: **Settings → Branches → Add rule → Require status checks** so a Pull Request with a red CI cannot be merged.

---

## Publish a version

```bash
git tag v1.0.1
git push origin v1.0.1
```

The workflow **Release application de bureau** builds the Windows installer and creates the Release with `BACKOS-Control-Setup-1.0.1.exe` and `latest.yml` (the file installed apps read to find updates). The version number **is the tag**: there is nothing to edit in the files. Use a higher number each time (`v1.0.2`, …): apps only update to a higher version.

> **Dry run:** **Actions → Release application de bureau → Run workflow**. It builds the installer without publishing anything; the `.exe` can be downloaded from the run.

**What users get is what you tag, not every commit.** An unfinished commit on `main` never reaches anyone's computer. The flow is: you develop → the CI validates → you tag when you want to ship.

---

## What the CI checks

`.github/workflows/ci.yml`, on every push to `main` and every Pull Request, in parallel:

- **Lint** and **typecheck** of the front, plus the syntax and **unit tests** of the application (`desktop/test/`: choosing the server address).
- **Build** of the Next.js front.
- **Build of the Docker image** (not published).

A new push cancels the run still going on the same branch. Dependabot proposes weekly updates of dependencies, GitHub Actions and the Docker image.

---

## Develop locally

```bash
# Try the application as it will be delivered (from the repository root):
pnpm install && pnpm build
cd desktop && pnpm install && pnpm start

# See the application while you edit the front (hot reload):
pnpm dev                      # terminal 1, at the root (port 9173)
cd desktop && pnpm dev        # terminal 2

# Run the application's tests:
cd desktop && node --test test/*.test.js

# Build the installer on your machine (result in desktop/dist/):
cd desktop && pnpm dist
```

In `pnpm dev` mode the app shows the dev server on port `9173`, so it does not clash with an installed app (port `24173`).

---

## Good to know

- **Fixed port `24173` on purpose.** The session is kept in the browser's `localStorage`, which is tied to the port: a random port would sign users out at every launch. `24173` is a rarely used port, chosen to avoid clashes with the many development tools that use `3000`. Servers whose CORS setting is not `*` must accept `http://localhost:24173`. It can be overridden with the `BACKOS_DESKTOP_PORT` environment variable.
- **Links built with `window.location.origin`.** The testimonial invitation link (`clients/[id]/page.tsx`) is built this way: in the app it becomes `http://localhost:24173/...`, which a client cannot open. If you send those links from the app, add a public-URL setting.
- **Icon.** `desktop/build/icon.png` is a placeholder. Replace it with your logo (square PNG, 512×512 at least, for example a copy of `public/icon-512.png`).
- **Windows only** for now. macOS and Linux need other build targets (and, on macOS, an Apple developer account for updates to work).
- **SmartScreen.** The installer is not signed, so Windows warns on the first installation. A code-signing certificate removes the warning.
- **Node 20.** The `Dockerfile` still uses `node:20`; the CI uses Node 22. Align them when you can.
