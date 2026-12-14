# Optional features (front end)

Everything in `src/` outside this folder is the **base**: what every installation gets. A **feature** is
something new that some people may not want. It lives here, one folder each, and the server decides whether
it is on (`ENABLED_FEATURES`).

> **About the names in this page.** `my-feature` is a **placeholder**: no optional feature is installed yet.
> Replace it with the name of your own. (Excalidraw, the whiteboard tool, is only an *illustration* of what could
> one day be a feature: it is not part of BackOS.)

Not sure whether your change is a feature or an improvement? A feature is something a person could want to
*not have* (a new screen, a new service, new data). Tests, speed and fixes are improvements and go in the base.

The full guide is [`docs/FEATURES.md`](../../docs/FEATURES.md). In short:

```bash
pnpm feature:new my-feature     # creates src/features/my-feature/
```

```
src/features/my-feature/
├── feature.ts          the manifest, the default export (required)
├── MyFeaturePage.tsx   the screen served at /features/my-feature
├── feature.test.ts
└── README.md
```

- The folder, the manifest `name` and the **back end feature** have the **same name**.
- You never edit `src/app`, the navigation or a shared component: the entry and the screens are found by name.
- A folder that only holds shared code starts with `_` (`_shared/`): it is not a feature.
- `registry.generated.ts` is built by `pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint` and
  `pnpm features:generate`. It is not committed.
