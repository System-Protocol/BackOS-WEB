# Optional features

[← README](../README.md)

BackOS comes in two parts:

- the **base**: what everyone gets, always on;
- **optional features**: extras that the server's administrator switches on. They are **off by default**.

This page explains how the **front end** takes part. The switch itself belongs to the **server**:
see the back end's `docs/FEATURES.md` for how an administrator turns a feature on.

**On this page:** [How it works](#how-it-works) · [What you see](#what-you-see) · [Add a feature](#add-a-feature) · [Rules](#rules) · [Testing](#testing) · [Troubleshooting](#troubleshooting)

---

## How it works

A feature exists on **both sides, under the same name**:

| Side           | Where it lives                              | What it holds                                        |
| -------------- | ------------------------------------------- | ---------------------------------------------------- |
| **Server**     | `src/features/<name>/` in the back end      | The routes, the data, the permissions                |
| **This app**   | `src/features/<name>/` in this repository   | The screens, and the entry in the navigation         |

```
 server: ENABLED_FEATURES=my-feature
        │
        ▼
 GET /api/features  ──▶  this app (after sign-in)  ──▶  shows the navigation entry and the screens
```

1. After you sign in, the app asks the server `GET /api/features`: which features are installed, and which are on.
2. A feature is **available** only when **both** are true: this app contains it, **and** the server has switched it on.
3. An available feature adds an entry to the navigation (and the command palette) and is served at `/features/<name>`.

Nothing in the base is edited to add a feature. The screens of every feature are served by **one** route
(`src/app/(dashboard)/features/[feature]/[[...path]]`), which finds the feature by its name in a list built
automatically from the folders of `src/features/`.

## What you see

| Situation                                                        | Result                                                                  |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| The server has no optional feature on                            | The app is the base. Nothing extra.                                     |
| A feature is on, and this app contains it                        | Its entry appears in the navigation; its screens work.                  |
| A feature is on, but this copy of the app does not contain it    | Nothing is shown for it.                                                |
| This app contains a feature, but the server has it off           | Nothing is shown. Typing its address gives the usual "not found" screen.|
| The server is an older version, without `/api/features`          | No optional feature is shown. There is no error screen.                 |
| The user lacks the feature's permission                          | No navigation entry, and the page says it is not allowed.               |

The app never shows an error because of this endpoint: the base is fully usable without it.

## Add a feature

You write the screens. The server part is a separate task in the back end, with **the same name**.

### 1. Create the skeleton

```bash
pnpm feature:new <name>        # for example: pnpm feature:new my-feature
```

`my-feature` is only a placeholder: use the name of the back end feature, in kebab-case. This creates:

```
src/features/my-feature/
├── feature.ts          the manifest (name, title, navigation entry, permissions)
├── MyFeaturePage.tsx   the first screen
├── feature.test.ts     red until you replace every TODO
└── README.md           what the feature does
```

### 2. Fill in the manifest

```ts
// src/features/my-feature/feature.ts
import { defineFrontFeature } from "@/lib/features/define-feature";
import MyFeaturePage from "./MyFeaturePage";

export default defineFrontFeature({
  name: "my-feature",                           // identical to the folder and to the back end feature
  title: "My feature",                          // navigation and command palette
  description: "What it adds, in one sentence.",
  nav: { icon: "◇" },                           // remove it for a feature without a screen of its own
  requiresAnyPermission: ["my-feature.read"],   // the permissions the back end feature declares
  Page: MyFeaturePage,                          // a client component
});
```

### 3. Draw the screens

`Page` receives `path`: what follows `/features/<name>` in the address.

| Address                            | `path`            |
| ---------------------------------- | ----------------- |
| `/features/my-feature`             | `[]`              |
| `/features/my-feature/abc`         | `["abc"]`         |
| `/features/my-feature/abc/edit`    | `["abc", "edit"]` |

Use the components of the base (`@/components/ui`, `@/components/layout`) and `@/lib/api/client` for the
requests, so that the screens look and behave like the rest.

### 4. Try it

1. Create and switch on the same feature in the back end (`ENABLED_FEATURES=my-feature`).
2. Run `pnpm dev`. The list of features is rebuilt first. If you add a feature **while `pnpm dev` is already
   running**, run `pnpm features:generate`, then reload.
3. Sign in: the entry is in the navigation, and the screens are at `/features/my-feature`.

### Use a feature from a screen of the base (rare)

Prefer a whole screen in `src/features/<name>/`. When a feature must add one piece to a screen that belongs to
the base, wrap it:

```tsx
import { FeatureGate } from "@/lib/features/FeatureGate";

<FeatureGate name="my-feature">
  <MyFeatureButton />
</FeatureGate>
```

or read it with `const enabled = useFeature("my-feature")`. This edits a base file, so it is a **separate
"Improvement" pull request**, sent before the feature itself.

## Rules

1. **Same name on both sides.** The folder, the `name` of the manifest and the back end feature are the same word.
2. **Add files, edit none.** A feature must not edit the base: no change in `src/app`, in the navigation or in
   shared components. If the base needs a hook, send it first as a separate "Improvement".
3. **Permissions come from the server.** Use the keys the back end feature declares. Hiding a screen is a
   convenience: the server is the one that really refuses.
4. **A client component.** `Page` runs in the browser.
5. **Test it.** The skeleton's test stays red until the placeholders are gone; add your own next to it.

## Testing

```bash
pnpm test
```

runs the tests of the features support, of the scripts, and of the desktop app. The pure logic
(`src/lib/features/logic.ts`) has no React in it, so it is tested with Node's own test runner.

## Troubleshooting

| Symptom                                                    | Cause and fix                                                                                                                    |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| My feature does not appear in the navigation              | The server has it off (check `ENABLED_FEATURES` on the server, then restart it), or this app does not contain it. Reload the page. |
| `/features/<name>` says "not found"                        | Same two causes. Also check that the folder name, the manifest `name` and the server's feature name are identical.              |
| I added a feature and nothing changed                      | Run `pnpm features:generate` (the list is rebuilt by `pnpm dev` only when it starts), then reload.                                |
| `Cannot find module '@/features/registry.generated'`       | The list has never been built in this folder. Run `pnpm features:generate`, or any of `pnpm dev`, `build`, `typecheck`, `lint`.  |
| `src/features/<name>/ has no feature.ts`                   | Every folder of `src/features/` needs its manifest. Start the folder name with `_` if it only holds shared helper code.         |
| The build says `Invalid feature "<name>": …`               | The manifest is wrong; the message says which rule it breaks.                                                                    |
