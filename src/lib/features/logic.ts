import type { FrontFeature } from "./define-feature";

/**
 * Pure helpers of the optional features support. No React and no network in this file, so that it
 * can be tested with the plain Node test runner (see `logic.test.ts`).
 */

/** What `GET /api/features` returns for each feature installed on the server. */
export interface FeatureInfo {
  name: string;
  description: string;
  enabled: boolean;
}

/** A navigation entry (same shape as `NavItem` in `src/lib/nav/nav-items.ts`). */
export interface FeatureNavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  requiresAnyPermission?: string[];
}

/** Where the generic route (`src/app/(dashboard)/features/[feature]/[[...path]]`) serves a feature. */
export function featureHref(name: string): string {
  return `/features/${name}`;
}

/**
 * Reads the answer of `GET /api/features`. It never throws: an answer that does not look like what
 * we expect (a server of another version, a proxy error page...) simply means "no optional feature".
 */
export function parseFeaturesResponse(raw: unknown): FeatureInfo[] {
  const list = (raw as { features?: unknown } | null | undefined)?.features;
  if (!Array.isArray(list)) return [];

  const features: FeatureInfo[] = [];
  for (const entry of list) {
    const item = entry as Partial<FeatureInfo> | null;
    if (!item || typeof item.name !== "string" || item.name === "") continue;
    features.push({
      name: item.name,
      description: typeof item.description === "string" ? item.description : "",
      enabled: item.enabled === true,
    });
  }
  return features;
}

/** The names of the features that are switched on. */
export function enabledFeatureNames(features: readonly FeatureInfo[]): Set<string> {
  return new Set(features.filter((feature) => feature.enabled).map((feature) => feature.name));
}

/** The feature of that name among the features this front end contains, if any. */
export function findFeature<T extends { name: string }>(registry: readonly T[], name: string): T | undefined {
  return registry.find((feature) => feature.name === name);
}

/**
 * The navigation entries of the features that are BOTH installed in this front end and switched
 * on by the server, and that ask for a navigation entry.
 */
export function featureNavItems(
  registry: readonly Pick<FrontFeature, "name" | "title" | "nav" | "requiresAnyPermission">[],
  enabled: ReadonlySet<string>,
): FeatureNavItem[] {
  return registry
    .filter((feature) => feature.nav && enabled.has(feature.name))
    .map((feature) => ({
      id: `feature:${feature.name}`,
      label: feature.title,
      href: featureHref(feature.name),
      icon: feature.nav!.icon,
      ...(feature.requiresAnyPermission ? { requiresAnyPermission: feature.requiresAnyPermission } : {}),
    }));
}

/**
 * Can this front end show the feature? It must exist in this build AND be switched on by the
 * server. A feature the server runs but this front end does not contain is simply not shown (and
 * the reverse: a front end that contains a feature the server does not run hides it).
 */
export function isFeatureAvailable(
  registry: readonly Pick<FrontFeature, "name">[],
  enabled: ReadonlySet<string>,
  name: string,
): boolean {
  return findFeature(registry, name) !== undefined && enabled.has(name);
}
