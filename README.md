# BackOS Front

**The control panel of BackOS** a desktop application (also available in a browser) to design your data, generate complete backends from it, and run and manage them from one place.

![CI](https://github.com/System-Protocol/BackOS-WEB/actions/workflows/ci.yml/badge.svg)

**In a hurry?** Jump to [Path A: install the desktop app](#path-a-install-the-desktop-app). It takes about five minutes and needs no technical tools.

**On this page:** [What is BackOS Front?](#what-is-backos-front) · [What can you do with it?](#what-can-you-do-with-it) · [How it fits together](#how-it-fits-together) · [Built with](#built-with) · [Choose your path](#choose-your-path) · [Before you start](#before-you-start) · [Path A](#path-a-install-the-desktop-app) · [Path B](#path-b-get-the-source-code-and-run-it) · [Path C](#path-c-run-it-in-a-browser-with-docker) · [Everyday use](#everyday-use-of-the-desktop-app) · [Troubleshooting](#troubleshooting) · [Optional features](#optional-features) · [Project layout](#project-layout) · [Documentation](#documentation)

---

## What is BackOS Front?

BackOS is a **backend generator**. Instead of writing a server by hand, you *describe* what your application manages for example *clients*, *projects* and *invoices*, with the fields of each one and the links between them and BackOS **generates a working backend** for it: database, API, permissions.

**BackOS Front is the screen you do all of this from.** It is the part you see and click on. On its own it holds no data and does no heavy work: it talks to a **BackOS server** (the *back end*), which stores everything and does the generating. Think of it as a remote control, and of the server as the machine it controls.

| Part                | What it is                                                         | Where it lives                                                      |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **BackOS Front**    | The interface you use. **This repository.**                        | On **your** computer (installed app), or in a browser               |
| **BackOS server**   | The engine: database, API, generator, generated backends           | On another machine, or the same one [BackOS-API](https://github.com/System-Protocol/BackOS-API) |

You need both. This page gets the **front** running and connected to a server that already exists. Setting the server up is covered in the back-end [deployment guides](https://github.com/System-Protocol/BackOS-API/blob/main/docs/deployments/README.md).

---

## What can you do with it?

**Build a backend, visually**

- **Platforms**: one platform = one backend. Create, archive, restore (archived platforms are kept for a retention period, 30 days by default, then deleted), or delete permanently.
- **Entities and fields**: define the things your platform manages and what each one contains (text, numbers, dates…).
- **Relations**: link entities together (one-to-one, one-to-many, many-to-many).
- **Enums and services**: reusable lists of values, and optional building blocks you can switch on for a platform.
- **Generations**: launch the generation of the backend and follow it.
- **Runtime**: control the running backend that was generated.

**Work with the real data**

- **Records**: browse and edit the actual data of a generated backend. The forms build themselves from your entities and relations — no hand-made screen per platform.
- **Platform users, members and roles**: who can do what inside each platform.

**Run your activity**

- **Clients and contracts**, **projects**, **messages**, **planning** (calendar and recurring schedules).
- **Users, roles and permissions** of BackOS itself, an **audit log** of what happened, **backups**, and your **profile**.

**Secure by design**

- There is **no password**. You sign in with your e-mail or username and a **6-digit code from an authenticator app** (Google Authenticator, Authy, 1Password…). One-time **recovery codes** exist in case you lose that app.
- After a period without activity, the app returns to a welcome screen.

---

## How it fits together

```
  Your computer                                    The BackOS server
┌──────────────────────┐   the address you      ┌──────────────────────────┐
│  BackOS Front        │   give the front       │  BackOS API    :4803     │
│  (this repository)   │ ───────────────────▶   │  + PostgreSQL, Redis     │
│                      │   (local network,      │  + your generated        │
└──────────────────────┘    WireGuard or HTTPS) │    backends              │
                                                └──────────────────────────┘
```

The only thing that links the two is **the address of the server's API** (for example `https://192.168.1.20:4803/api`). Getting that address right is the main job when you set the front up, and it is what the rest of this page is about.

> The API has **no web page of its own**. If you open the server's address in a browser you will only see technical answers. Use the front to work with BackOS.

---

## Built with

| Layer            | Choice                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------- |
| Interface        | [Next.js](https://nextjs.org) 16 (App Router), [React](https://react.dev) 19, TypeScript     |
| Style            | [Tailwind CSS](https://tailwindcss.com) 4, dark theme                                        |
| Desktop app      | [Electron](https://www.electronjs.org): the interface is embedded in a native window         |
| Updates          | `electron-updater` reading this repository's GitHub Releases                                 |
| Quality          | GitHub Actions: lint, type check, build and tests on every change; installers built on tag  |
| Package manager  | [pnpm](https://pnpm.io)                                                                      |

---

## Choose your path

There are three ways to run BackOS Front. Pick **one**.

| I want to…                                                                          | Take                                                                | Time      | You need                          |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------- | --------------------------------- |
| **Just use BackOS** on my Windows computer                                          | **[Path A: install the desktop app](#path-a-install-the-desktop-app)** | ~5 min    | Nothing to install first          |
| **Get the code**: try it from the source, change it, or build the installer myself  | **[Path B: get the source code and run it](#path-b-get-the-source-code-and-run-it)** | ~20 min | Git, Node.js, pnpm                |
| **Use it in a browser**, or host it on a server for several people                  | **[Path C: run it in a browser with Docker](#path-c-run-it-in-a-browser-with-docker)** | ~15 min | Git, Docker                       |

Not sure? Take **Path A**. You can always do the others later.

---

## Before you start

Whatever the path, you need **a BackOS server that is running** and **its address**. The front cannot do anything without it.

### 1. Is there a server?

Someone has to have set one up: you, or whoever gave you access. If nobody has, start with the back-end [deployment guides](https://github.com/System-Protocol/BackOS-API/blob/main/docs/deployments/README.md).

### 2. What is its address?

The address always **ends with `/api`**. Pick the row that matches **where your computer is compared to the server**; each has a short guide that gives you the address and tests it.

| Where are you?                                                              | Address you will use                        | Guide                                                              |
| --------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------ |
| **A. Same network** as the server (same box, same Wi-Fi)                    | `https://<local IP of the server>:4803/api`  | [Same network](docs/01-same-network.md)                            |
| **B. Somewhere else** (café, 4G, another home), through a WireGuard tunnel  | `https://10.8.0.1:4803/api`                  | [From anywhere with WireGuard](docs/02-from-anywhere-wireguard.md) |
| **C. Both**, and you do not want to think about it                          | A list of addresses; the app picks one      | [Automatic address selection](docs/03-automatic-address-selection.md) |
| **D. Just look around** with a read-only demo account                       | `https://<demo domain>/api`                 | See below                                                          |

Not sure which? Ask yourself: *"Is my computer on the same network as the server right now?"* Yes → A. No → B. **Sometimes yes, sometimes no** → C.

> **The public demo.** If the administrator runs one, it is reachable from anywhere over HTTPS, with no tunnel, and you sign in with a read-only `demo` account (ask the administrator for it). It is a **different instance** with its own data: never mix it up with the real server. Use only its address while you use it, and sign out before switching back.

### 3. Does it answer?

Test the address **before** involving the front. In a terminal (on Windows PowerShell, write `curl.exe`, not `curl`):

```bash
curl --cacert backos-ca.crt https://192.168.1.20:4803/api/health
```

(Use your own address.) You must get a **`200`** answer.

| Result                                  | Meaning                                                                                       |
| --------------------------------------- | --------------------------------------------------------------------------------------------- |
| ✅ An answer, status `200`               | The server is there and reachable. Continue.                                                  |
| ❌ *Timed out*                           | Wrong network, server off, firewall, or tunnel not switched on. Follow your guide's *Check* step. |
| ❌ *Connection refused*                  | The machine is reachable but BackOS is not running on it. Start the server.                   |
| ❌ *Could not resolve host*              | Typo in the address, or a name that does not exist.                                           |

> [!TIP]
> Do not skip this test. It is the fastest way to know whether a later problem comes from the network or from the front.

---

## Path A: install the desktop app

Best for: **using BackOS every day.** You get an icon on your desktop, a window of its own (no browser, no address bar), and automatic updates. You do **not** need Git, Node.js or Docker.

**You need:** Windows 10 or 11 (64-bit), and the [address of your server](#before-you-start).

### A1. Download the installer

1. Open the [**Releases** page](https://github.com/System-Protocol/BackOS-WEB/releases/latest) of this repository.
2. Under **Assets**, click `BACKOS-Control-Setup-<version>.exe` to download it.

> Ignore the other files (`latest.yml`, "Source code"): they are for the update system.

### A2. Install it

1. Double-click the downloaded file.
2. Windows may show a blue box, *"Windows protected your PC"*. The installer is not digitally signed yet, which is why. Click **More info**, then **Run anyway**. You will only see this once.
3. The installation takes a few seconds and needs **no administrator rights**.

When it ends, the app **opens by itself**, and a **BACKOS Control** icon appears on your desktop and in the Start menu.

You should see a dark welcome screen titled **BACKOS Control**.

### A3. Tell the app where the server is

> [!NOTE]
> If your administrator already set a default address for your team, the app may be ready already. Go to [A4](#a4-sign-in-for-the-first-time) — if the server does not answer, a message will offer to change the address.

1. Press `Ctrl` + `,` — or press `Alt` to reveal the menu, then **File → Server address…**.
2. In the window, type your address, **one per line**:

   ```
   https://192.168.1.20:4803/api
   ```

3. Click **Test addresses**. Each line gets a result:

   | You see                                           | It means                                                                                              |
   | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
   | ✓ reachable                                       | The server answers. You are good.                                                                     |
   | ⚠ reachable, but the server may refuse this app   | It answers, but its **CORS** setting may block the app. See [Troubleshooting](#troubleshooting).      |
   | ✗ not reachable                                   | Nothing answers there: wrong address, tunnel off, server off, or another network.                     |

4. Click **Save and apply**. No restart is needed.

If several addresses lead to the **same** server (for example one at home, one through WireGuard), list them all with the preferred one first: the app uses the first that answers and switches by itself when you change network. See [Automatic address selection](docs/03-automatic-address-selection.md).

### A4. Sign in for the first time

There is no password: you sign in with a **code from an authenticator app**, set up when you *activate* your account.

1. **Get your activation link.** The server's administrator receives a one-time link for the *owner* account when the server starts for the first time. Everyone else receives an **invitation by e-mail**. Both look like:

   ```
   http://<some address>/activate?token=...
   ```

   > On a server that runs in containers (the LAN, Local, Demo and Production modes of the back end), the administrator reads the owner's link from a private file inside the server's API container, **not** from its logs: the back end guides explain how. The start of the link is the server's `FRONTEND_URL` setting: if it does not start with your own address, that is fine, see step 3.

2. **Do not click it.** Select it and copy it (`Ctrl` + `C`).
3. In the app, choose **File → Open link from clipboard** (or press `Ctrl` + `Shift` + `V`). The app keeps everything from `/activate` onwards, whatever the start of the link was.
4. On the **Activate your account** screen, follow the steps:
   - scan the **QR code** with an authenticator app (Google Authenticator, Authy, 1Password…) and type the 6-digit code it shows;
   - **save your recovery codes** somewhere safe. They are shown **once**, and each can be used one time if you lose your authenticator app.

### A5. Sign in, every time after

Enter your **e-mail or username** and the current **6-digit code** from your authenticator app. If you lost the app: *Lost access to your authenticator?* → use a recovery code.

✅ **You are done.** The app will find new versions by itself (see [Everyday use](#everyday-use-of-the-desktop-app)).

---

## Path B: get the source code and run it

Best for: **developers**, or anyone who wants to look at the code, try changes, or build the installer. Take your time on the first two steps: they are the ones people trip on.

You will type commands in a **terminal**:

| System  | How to open one                                                                                     |
| ------- | --------------------------------------------------------------------------------------------------- |
| Windows | Press the Windows key, type **PowerShell**, press Enter. (Or install *Windows Terminal* from the Store.) |
| macOS   | `Cmd` + `Space`, type **Terminal**, press Enter.                                                    |
| Linux   | `Ctrl` + `Alt` + `T`, or search for *Terminal*.                                                     |

Each grey box below is a command: type it (or copy-paste it), then press **Enter**, and wait for it to finish before the next one.

### B1. Install the three tools

| Tool        | Needed version           | Check with        | Install                                              |
| ----------- | ------------------------ | ----------------- | ---------------------------------------------------- |
| **Git**     | any recent               | `git --version`   | <https://git-scm.com/downloads>                      |
| **Node.js** | **22** (20.9 is the minimum) | `node --version`  | <https://nodejs.org> — choose the **LTS** version    |
| **pnpm**    | **10.30.3**              | `pnpm --version`  | see below                                            |

**Installing pnpm.** Node.js comes with a helper called *Corepack* that installs the right pnpm for you:

```bash
corepack enable
pnpm --version
```

The second command should print `10.30.3` (the first time it may ask to download it: answer **Y**).

- On Windows, if `corepack enable` says **EPERM** or *permission denied*, close the terminal and reopen it **as administrator** (right-click → *Run as administrator*), or skip Corepack and use: `npm install -g pnpm@10.30.3`.
- If `corepack` is *not recognized* (recent Node versions no longer include it): `npm install -g pnpm@10.30.3`.

> [!IMPORTANT]
> After installing Git or Node.js, **close the terminal and open a new one**. Otherwise it does not see the new programs and says *"command not found"* / *"is not recognized"*.

### B2. Get the code

**Option 1 (recommended): with Git.** First go to the folder where you want the project (for example your Documents), then download it:

```bash
cd Documents
git clone https://github.com/System-Protocol/BackOS-WEB.git
cd BackOS-WEB
```

This creates a folder named after the repository and moves you into it. Every command below is typed **inside this folder**.

- If Git asks you to **sign in** (the repository is private): a browser window opens on Windows and macOS; sign in to GitHub there. You must have been given access to the repository first. If it says *"repository not found"* while you are sure of the name, you are not signed in with the right account or you do not have access.
- If `git` is not recognized: see the note above, then open a new terminal.

**Option 2: without Git.** On the repository's GitHub page, click the green **Code** button → **Download ZIP**. Extract it, then open a terminal **in that folder**. On Windows: open the folder in File Explorer, click the address bar, type `powershell` and press Enter. You will not be able to update with `git pull` later; you will download the ZIP again.

To **update** later with Option 1: `git pull`, then `pnpm install` (B3) again.

### B3. Install the project's dependencies

```bash
pnpm install
```

This downloads the libraries the project uses. It takes one to a few minutes the first time and ends with a line like `Done in 12s`. A few yellow warnings are normal; red **ERR** lines are not (see [Troubleshooting](#troubleshooting)).

### B4. Run it

Choose how you want to see it. **Option 1** is the quickest way to see the code working; **Option 2** is the real application.

#### Option 1 — In a browser, for development

1. Create your settings file. This copies the example one:

   | System             | Command                                           |
   | ------------------ | ------------------------------------------------- |
   | macOS / Linux / Git Bash | `cp .env.local.example .env.local`          |
   | Windows PowerShell | `Copy-Item .env.local.example .env.local`         |
   | Windows cmd        | `copy .env.local.example .env.local`              |

2. Open `.env.local` in any text editor and put **your server's address** (ending with `/api`):

   ```ini
   NEXT_PUBLIC_API_URL=https://192.168.1.20:4803/api
   ```

3. Start the development server:

   ```bash
   pnpm dev
   ```

4. Wait for `Ready`, then open **<http://localhost:9173>** in your browser.

To stop it, press `Ctrl` + `C` in the terminal. If you change `.env.local`, **stop and start it again**.

> [!NOTE]
> The server must accept the page's origin (its **CORS** setting): here `http://localhost:9173`. The default `*` already does. See [Troubleshooting](#troubleshooting).

#### Option 2 — As the desktop application

This builds the interface, then opens it in the application window, exactly as a user would see it.

```bash
pnpm build
cd desktop
pnpm install
pnpm start
```

What each command does:

| Command         | What it does                                                                                      | Time      |
| --------------- | ------------------------------------------------------------------------------------------------- | --------- |
| `pnpm build`    | Builds the interface for production.                                                              | 1–3 min   |
| `cd desktop`    | Moves into the `desktop/` folder, where the application's code lives.                             | instant   |
| `pnpm install`  | Installs the application's tools (a separate set from step B3).                                   | ~30 s     |
| `pnpm start`    | Packs the built interface and opens the window. **The first time, it downloads Electron (~100 MB).** | 1–2 min first time |

The application window opens. Then give it the address of your server: press `Ctrl` + `,`, enter your address, **Test addresses**, **Save and apply** (see [A3](#a3-tell-the-app-where-the-server-is)). You do **not** need `.env.local` for this option.

Close the window to stop everything. After a `git pull`, run `pnpm build` and `pnpm start` again.

> [!NOTE]
> The desktop application uses port **24173** (a rarely used port, on purpose). If another program uses it, the app tells you and does not start. See [Troubleshooting](#troubleshooting).

#### Option 3 — Build the installer yourself

On **Windows**, after `pnpm build` at the root:

```bash
cd desktop
pnpm install
pnpm dist
```

The installer appears in `desktop/dist/` as `BACKOS-Control-Setup-<version>.exe`. You do not normally need this: the official installers are built automatically by GitHub when a version is released (see [Publishing a release](docs/04-publishing-a-release.md)).

### B5. Sign in

Same as Path A: see [A4](#a4-sign-in-for-the-first-time) and [A5](#a5-sign-in-every-time-after).

- In the **desktop app** (Option 2): copy the activation link, then **File → Open link from clipboard**.
- In the **browser** (Option 1): paste the link in the address bar, but replace everything **before** `/activate` with `http://localhost:9173`. For example `http://192.168.1.20:3000/activate?token=abc` becomes `http://localhost:9173/activate?token=abc`.

### B6. Useful commands

Run from the project's root folder unless stated otherwise.

| I want to…                                   | Command                                                    |
| -------------------------------------------- | ---------------------------------------------------------- |
| Start the development server (browser)       | `pnpm dev`                                                 |
| Check the code style                         | `pnpm lint`                                                |
| Check the types                              | `pnpm typecheck`                                           |
| Build for production                         | `pnpm build`                                               |
| See the desktop app follow my edits live     | `pnpm dev` in one terminal, then `cd desktop && pnpm dev` in another |
| Run the desktop app's tests                  | `cd desktop && node --test test/*.test.js`                 |
| Run every test (desktop app and features)    | `pnpm test`                                                |
| Create the skeleton of an optional feature   | `pnpm feature:new <name>`                                  |
| Rebuild the list of optional features        | `pnpm features:generate`                                   |

---

## Path C: run it in a browser with Docker

Best for: **hosting** the front on a server so several people use it from a browser, or using it without installing the desktop app. Docker packs the front and its tools in a ready-made box, so you do not install Node.js or pnpm.

**You need:** Git, and **Docker** (Docker Desktop on Windows and macOS: <https://docs.docker.com/get-docker/>). Docker must be **running**: `docker info` should print information, not an error.

**1. Get the code** — see [B2](#b2-get-the-code).

**2. Create your settings file** — see the table in [B4, Option 1](#option-1--in-a-browser-for-development), then set the address:

```ini
NEXT_PUBLIC_API_URL=https://192.168.1.20:4803/api
```

**3. Start it:**

```bash
docker compose -f docker-compose.local.yml --env-file .env.local up -d --build
```

The first start builds the image and can take a few minutes. Then check the container is up:

```bash
docker ps
```

**4. Open <http://localhost:3000>** and sign in (see [A4](#a4-sign-in-for-the-first-time); paste the activation link in the browser, replacing the start of the link with `http://localhost:3000`).

| I want to…                      | Command                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------- |
| Stop it                         | `docker compose -f docker-compose.local.yml --env-file .env.local down`           |
| See its logs                    | `docker compose -f docker-compose.local.yml --env-file .env.local logs -f`        |
| **Change the server's address** | Edit `.env.local`, then start again **with `--build`**                            |
| Update to a new version         | `git pull`, then start again **with `--build`**                                   |

> [!IMPORTANT]
> In this path the address is **built into the front when it is built**, not read when it starts. **Every time you change it, rebuild** (`--build`), or the front keeps the old one. There is also **no automatic choice** between several addresses: only the first is used. The desktop app has neither limit.

---

## Everyday use of the desktop app

| I want to…                              | Do this                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| Open the app                            | Double-click the **BACKOS Control** icon.                                                 |
| Close it                                | Close the window. Everything stops.                                                       |
| Show the menu                           | Press `Alt`.                                                                              |
| **Change the server's address**         | `Ctrl` + `,` (**File → Server address…**), then **Save and apply**.                       |
| Open an activation or invitation link   | Copy it, then `Ctrl` + `Shift` + `V` (**File → Open link from clipboard**).               |
| Reload the page                         | `Ctrl` + `R`.                                                                             |
| Zoom                                    | `Ctrl` + `+`, `Ctrl` + `-`, `Ctrl` + `0`.                                                 |
| See the version and the server in use   | **Help → About BACKOS Control**.                                                          |
| Uninstall                               | Windows **Settings → Apps → BACKOS Control → Uninstall**. Your settings are kept.         |
| Start again from scratch                | Uninstall, then delete the folder `%APPDATA%\BACKOS Control`.                             |

**Updates are automatic.** When it starts, then every few hours, the app looks for a newer version on this repository's [Releases](https://github.com/System-Protocol/BackOS-WEB/releases) page. If there is one, it downloads it quietly and offers **Restart now / Later**. Choose *Later* and it installs the next time you close the app. Your settings and session are kept.

---

## Troubleshooting

Find your symptom, then read across. Symptoms are grouped by the moment they happen.

### While getting and installing

| Symptom                                                                    | Cause and fix                                                                                                                                                  |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `git` / `node` / `pnpm` *is not recognized* or *command not found*         | The tool is not installed, or the terminal was opened before installing it. Install it (B1), then **close the terminal and open a new one**.                   |
| `git clone` says *repository not found* or asks for a login that fails     | You do not have access, or you are signed in to GitHub with another account. Ask for access, and sign in with the right account.                                |
| `corepack enable` fails with *EPERM* / *permission denied*                 | Open the terminal **as administrator**, or use `npm install -g pnpm@10.30.3` instead.                                                                           |
| `pnpm --version` does not print `10.30.3`                                  | Another pnpm is installed. Run `corepack enable`, or `npm install -g pnpm@10.30.3`, and open a new terminal.                                                    |
| A message about an **unsupported Node version**                            | Node.js is too old. Install the **LTS** version (22) from <https://nodejs.org>, open a new terminal, and check `node --version`.                                |
| `pnpm install` fails with network errors (`ETIMEDOUT`, `ECONNRESET`)      | No Internet, or a company proxy/firewall. Try another network, then run `pnpm install` again. Behind a proxy, ask your IT team for the proxy settings.          |
| `pnpm install` fails with *EACCES* / permission errors                     | The folder belongs to another user or is in a protected place. Clone the project in your own folder (Documents), never in `C:\Windows` or `Program Files`.        |
| *"Windows protected your PC"* when installing the app                      | The installer is not signed yet. **More info → Run anyway** (first installation only).                                                                          |

### While starting

| Symptom                                                                   | Cause and fix                                                                                                                                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| *"Another program already answers at this address"* (desktop app)         | Port `24173` is used by another program (rare). Close it and start the app again, or set the `BACKOS_DESKTOP_PORT` environment variable to another port (the server's CORS must then accept that origin). To see who holds the port on Windows: `netstat -ano \| findstr :24173`. |
| `port 9173 is in use` / *EADDRINUSE* with `pnpm dev`                      | Another `pnpm dev` is already running (or the desktop app in dev mode). Close it. To see who holds the port on Windows: `netstat -ano \| findstr :9173`, then `taskkill /PID <number> /F`. |
| `port is already allocated` on `3000` (Docker)                            | Another program uses port 3000. Close it, or change the published port in `docker-compose.local.yml`.                                                  |
| `Cannot connect to the Docker daemon`                                     | Docker is not running. Start Docker Desktop (or the Docker service).                                                                                                                |
| `pnpm start` seems stuck on *Downloading Electron binary…*                | It is downloading ~100 MB. Wait. If it fails, check your Internet access (some company networks block GitHub downloads) and run `pnpm start` again.                                 |
| `pnpm dist` fails with *Cannot create symbolic link*                      | Windows blocks a tool from creating links. Enable **Developer Mode** (Windows 11: Settings → System → For developers; Windows 10: Settings → Update & Security → For developers) or run the terminal as administrator, then try again.                      |
| `pnpm build` fails                                                        | Read the **first** red error line: it names the file and line. Run `pnpm typecheck` for a clearer list. Make sure `pnpm install` finished without errors and Node is version 20.9 or newer. |
| The window stays black or blank (desktop app)                             | Press `Ctrl` + `R`. If it persists, close the app and open it again.                                                                                                                |

### While connecting to the server

| Symptom                                                                          | Cause and fix                                                                                                                                                              |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| *"The BackOS server does not answer"* when the app starts                        | No address of your list answers. Check your network (or switch your WireGuard tunnel **on**), or click **Change the address…**. **Test addresses** shows which line fails. |
| The page loads but every action fails, or you see *Network error*                | The front cannot reach the server. First run the `curl` test of [Before you start](#before-you-start). If `curl` fails, it is the network, not the front: follow your guide's *Check* step. |
| The `curl` works (or **Test addresses** shows ✓) but actions still fail          | The server refuses the front's origin (**CORS**). Its `CORS_ORIGIN` setting must allow the front's address: **`http://localhost:24173`** for the desktop app, **`http://localhost:3000`** for Docker, **`http://localhost:9173`** for `pnpm dev`. The default `*` allows everything. Ask the server's administrator. |
| **Test addresses** shows ⚠                                                       | Same as the row above: the server answers but does not seem to allow the app's origin.                                                                                      |
| I changed the address and nothing changed                                        | *Desktop app*: use **Save and apply**. *`pnpm dev`*: stop and start it again. *Docker*: start again **with `--build`**.                                                      |
| It worked yesterday, not today                                                   | Local address: the server's IP changed — ask the administrator to reserve a fixed IP for it. WireGuard: switch the tunnel on. With several addresses in the desktop app, it switches by itself within about a minute. |
| The page is served over `https://` but the server address is `http://`           | Browsers block this (*mixed content*). Serve the front over `http://localhost`, as in this guide, or give the server an HTTPS address.                                      |

### While signing in

| Symptom                                                         | Cause and fix                                                                                                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| The activation link opens nothing, or the wrong page            | *Desktop app*: do not click it; copy it and use **File → Open link from clipboard**. *Browser*: replace everything before `/activate` with your front's address. |
| *Invalid or expired* activation link                            | Activation links are **single-use** and may expire. Ask the administrator for a new one.                                                             |
| The 6-digit code is refused                                     | The code changes every 30 seconds: type the current one. Also check that your computer's **clock** is correct, as the code depends on the time. |
| I lost my authenticator app                                     | On the sign-in screen, click *Lost access to your authenticator?* and use one of the **recovery codes** you saved. If you have none, ask the administrator. |
| I am signed out after changing the server's address             | Normal if it is a **different** server: sessions are not shared between servers. Sign in again.                                                  |

### While updating

| Symptom                                    | Cause and fix                                                                                                                                              |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The update never arrives                   | The repository (or its separate releases repository) must be **public**, and the computer needs Internet access to GitHub. Check that a newer version exists on the Releases page. |
| I want the new version right now           | Download the installer from the Releases page and run it: it replaces the old version and keeps your settings.                                              |

More help for a connection problem is at the end of each guide in [`docs/`](docs/).

---

## Optional features

BackOS has a **base** that everyone gets, and **optional features** that the server's administrator switches on (`ENABLED_FEATURES` on the server). They are off by default: if you never heard of them, nothing changes for you.

The server tells this app which ones are on, and the app shows only their screens (in the navigation, and at `/features/<name>`). A feature exists on **both sides**, under the same name: the server part and the screens in `src/features/<name>/` here. A server of an older version, or a feature this copy of the app does not contain, simply shows nothing extra.

To add a feature, see [Optional features](docs/FEATURES.md).

---

## Project layout

```
.
├── src/                 The interface (Next.js)
│   ├── app/             Pages. (dashboard)/ holds everything behind sign-in; login, activate and testimonials are public
│   ├── components/      Reusable parts: buttons, tables, dynamic data forms, planning calendar…
│   ├── lib/             Talking to the server (lib/api), sign-in, shared logic
│   ├── features/        Optional features, one folder each (see docs/FEATURES.md)
│   └── config/          site.config.ts: the one place for product name, server address, timers
├── desktop/             The desktop application (Electron): window, updates, choice of the server address
├── scripts/             Helpers: the list of optional features, the skeleton of a new one
├── docs/                Guides (connecting to the server, publishing a release) and developer notes
├── .github/             Automatic checks (CI) and release building
├── Dockerfile           Packaging for Path C
└── docker-compose.local.yml
```

---

## Documentation

- [A. Same network](docs/01-same-network.md)
- [B. From anywhere with WireGuard](docs/02-from-anywhere-wireguard.md)
- [C. Automatic address selection](docs/03-automatic-address-selection.md)
- [Optional features](docs/FEATURES.md)
- [For maintainers: publishing a release](docs/04-publishing-a-release.md)
- [E. Passkeys and session security](docs/05-passkeys-and-session-security.md)
- [F. Signing the Windows installer](docs/06-code-signing.md)
- [Developer notes (French)](docs/README.md): architecture, how the front maps to the server's API
- The server side, in the back-end repository: [BackOS deployment guides](https://github.com/System-Protocol/BackOS-API/blob/main/docs/deployments/README.md)
