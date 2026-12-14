import type { ComponentType } from "react";

/**
 * The FRONT END half of an optional feature.
 *
 * An optional feature is a piece of BackOS that people switch on with `ENABLED_FEATURES` on the
 * server (see the back end's `docs/FEATURES.md`). The server owns the switch: this app only asks
 * `GET /api/features` which ones are on, and shows the screens of those. The name of a feature is
 * the SAME on both sides: the folder `src/features/<name>/` here, and `src/features/<name>/` in the
 * back end.
 *
 * Conventions and a step-by-step guide: `src/features/README.md`.
 */
export interface FeaturePageProps {
  /**
   * What follows `/features/<name>` in the address, split on `/`. For `/features/my-feature/a/b`
   * it is `["a", "b"]`; for `/features/my-feature` it is `[]`. The feature draws its own screens
   * from it (for example a list at `[]` and a detail at `["<id>"]`).
   */
  path: string[];
}

export interface FrontFeature {
  /** kebab-case, identical to the folder name and to the back end feature's name. */
  name: string;
  /** Shown in the navigation and the command palette. */
  title: string;
  /** One sentence, in English. */
  description: string;
  /**
   * Add the feature to the navigation. Omit it for a feature that has no screen of its own (it
   * can still use `useFeature(name)` to adapt other screens).
   */
  nav?: {
    /** One character, like the other navigation icons (for example "◇"). */
    icon: string;
  };
  /**
   * The user needs at least one of these permissions to see the navigation entry and to open the
   * page. Use the permission keys the back end feature declares (`<name>.read`...). Without it,
   * everybody who is signed in can open the page.
   */
  requiresAnyPermission?: string[];
  /** The component shown at `/features/<name>/...`. It must be a client component. */
  Page: ComponentType<FeaturePageProps>;
}

export const FEATURE_NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Names that cannot be a feature: they have a meaning in `ENABLED_FEATURES` on the server. */
const RESERVED_NAMES = new Set(["all"]);

/**
 * Declares a feature. Use it as the default export of `src/features/<name>/feature.ts`. It checks
 * the manifest and throws a clear error at once (at build time, since the registry imports it),
 * rather than letting a mistake show up as a broken screen.
 */
export function defineFrontFeature(feature: FrontFeature): FrontFeature {
  const fail = (message: string): never => {
    throw new Error(`Invalid feature${feature?.name ? ` "${feature.name}"` : ""}: ${message}`);
  };

  if (!feature || typeof feature !== "object") return fail("the manifest must be an object.");
  if (typeof feature.name !== "string" || !FEATURE_NAME_PATTERN.test(feature.name)) {
    return fail("`name` must be kebab-case (lowercase letters, digits and single dashes, starting with a letter).");
  }
  if (RESERVED_NAMES.has(feature.name)) return fail(`"${feature.name}" is a reserved name.`);
  if (typeof feature.title !== "string" || feature.title.trim() === "") return fail("`title` is required.");
  if (typeof feature.description !== "string" || feature.description.trim() === "") {
    return fail("`description` is required.");
  }
  if (feature.nav !== undefined) {
    if (typeof feature.nav.icon !== "string" || feature.nav.icon.trim() === "") {
      return fail("`nav.icon` must be a non-empty string.");
    }
  }
  if (feature.requiresAnyPermission !== undefined) {
    const keys = feature.requiresAnyPermission;
    if (!Array.isArray(keys) || keys.length === 0 || keys.some((key) => typeof key !== "string" || key === "")) {
      return fail("`requiresAnyPermission` must be a non-empty list of permission keys.");
    }
  }
  if (typeof feature.Page !== "function") return fail("`Page` must be a React component.");

  return Object.freeze(feature);
}
