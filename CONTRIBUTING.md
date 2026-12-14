# Contributing to BackOS Web

Thank you for wanting to help. This page explains how to propose a change to the BackOS front end
(this repository), and how a maintainer decides what happens to it. The back end lives in
[BackOS-API](https://github.com/System-Protocol/BackOS-API), which has its own
[contribution guide](https://github.com/System-Protocol/BackOS-API/blob/main/CONTRIBUTING.md); the two
are designed to be read together.

## The idea

BackOS has two parts:

- the **base**: what everyone who installs BackOS gets;
- **optional features**: extras that are off by default and that the server's administrator switches on
  (`ENABLED_FEATURES` on the server). See [docs/FEATURES.md](docs/FEATURES.md).

Every pull request is one of four types, and you say which in the pull request description:

| Type              | It is...                                                  | Where it goes                |
| ----------------- | --------------------------------------------------------- | ---------------------------- |
| **Fix**           | Something broken that now works                           | The base                     |
| **Improvement**   | The same thing, done better: tests, speed, clarity        | The base                     |
| **New feature**   | Something new that some people may not want               | `src/features/<name>/`       |
| **Documentation** | Only documentation                                        | `docs/`, `README.md`         |

**Feature or improvement?** Ask yourself:

1. Does the base BackOS still work exactly as before without my change?
2. Does it add something a person could want to *not* have: a new screen, a new service, a heavy dependency?
3. Does it need its own back-end tables, settings or permissions?

A "yes" to the second or third question means it is a feature. When in doubt, ask in an issue before you
write the code.

## Branches

| Branch           | Role                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `main`           | Production. What people get when they clone BackOS Web. Only the maintainers update it, by promoting `develop`. |
| `develop`        | Pre-production. Every change lands here first. **Send your pull requests here.**                       |
| your own branch  | Short-lived. Create it from `develop`, and send it back to `develop`.                                  |

A pull request that targets `main` is refused by an automatic check, unless it is the maintainers'
release (`develop` into `main`) or an urgent `hotfix/...` branch of this repository. Nobody pushes
directly to `main` or `develop`: both are protected.

## Front end and back end together

An optional feature exists on **both sides under the same name**: the server part in BackOS-API
(`src/features/<name>/`) and the screens here (`src/features/<name>/`). They do not have to be written by
the same person, nor merged in a given order:

- a server feature without its screens is simply invisible in the app;
- screens without the server feature are hidden by the app (see the table in
  [docs/FEATURES.md](docs/FEATURES.md)).

What we ask of you:

1. **Use the same name** on both sides (kebab-case, identical folder, manifest `name` and server feature).
2. **Link the other half.** In the "Back end counterpart" section of the pull request, give the matching
   pull request or issue in BackOS-API. If it does not exist yet, open an issue there and link it. If you
   only do one side, say so: a maintainer will label it `needs-front` or `needs-back` so that someone can
   pick up the other half.
3. **Build against a documented contract.** The front end relies on the endpoints of the back-end feature:
   take them from its pull request or README, and do not guess. If the back end changes an endpoint later,
   the front end pull request must follow.
4. **A feature is complete when both halves are merged.** Maintainers only promote `develop` to `main`, and
   announce a feature in the release notes, when both halves are there.

## Set up

Follow the [README](README.md) (run the front end from source) together with the back end's
[development guide](https://github.com/System-Protocol/BackOS-API/blob/main/docs/deployments/DEPLOIEMENT_DEV.md).

## Send a change

1. Fork the repository and clone your fork.
2. Start from `develop` and create your branch: `git switch develop`, then `git switch -c my-change`.
3. Make your change (see below for a new feature).
4. Run the checks:

   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

5. Push your branch to your fork and open a pull request against **`develop`** (not `main`).
6. Fill in the pull request description. Tick one type of change.

If you touch the desktop application (`desktop/`), say how you tested it: the installer is built for
Windows by the release workflow, see [docs/04-publishing-a-release.md](docs/04-publishing-a-release.md).

## Writing a new feature

```bash
pnpm feature:new <name>      # for example: pnpm feature:new my-feature
```

Choose your own name (kebab-case): `my-feature` is only a placeholder. This creates `src/features/<name>/`
with a manifest, a screen and a test. Then:

- do not edit the base to make room for the feature (a hook the base needs is a separate "Improvement"
  pull request, sent first);
- test it switched on and switched off;
- fill in the feature's `README.md`.

All the rules are in [src/features/README.md](src/features/README.md) and [docs/FEATURES.md](docs/FEATURES.md).

## What happens after you open the pull request

1. Automatic checks run: lint and typecheck, unit tests, the Next.js build and a Docker image build. A first
   pull request from a new contributor waits for a maintainer to approve the run.
2. A maintainer reviews it. They may ask for changes, or move it to another type. At least one maintainer
   approval is required, and every conversation must be resolved.
3. If it is a fix or an improvement, it is merged into `develop` and becomes part of the base. If it is a
   feature, it is merged into `develop` too, but switched off by default: people who do not want it notice
   nothing.
4. The maintainers test `develop` as if it were in production. When everything is in harmony (including the
   back-end half of every feature), they promote it to `main`: that is when your change reaches the people
   who use BackOS.

## Conventions

- Code, comments, commit messages and documentation are written in English.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `fix:`, `feat:`,
  `docs:`, `chore:`, `refactor:`, `test:`; for example `fix(desktop): ship a symlink-free node_modules`.
- Keep a pull request to one purpose. A big change is easier to review as several small ones.
- Never commit secrets: `.env*` files are ignored by Git, only `.env.local.example` is tracked.
- Do not report a security problem in a public issue: use the repository's private security reporting
  (the **Security** tab), if it is enabled, or contact a maintainer directly.
