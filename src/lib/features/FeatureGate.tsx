"use client";

import { useFeature } from "./FeaturesContext";

/**
 * Shows `children` only when the optional feature is available (installed in this front end and
 * switched on by the server). Use it to add a piece of one feature inside a screen that belongs to
 * the base, for example a button; a whole screen of a feature goes in `src/features/<name>/` instead.
 *
 * While the server has not answered yet, nothing is shown (`fallback` is shown if given): a button
 * that appears a moment later is better than one that appears and vanishes.
 */
export function FeatureGate({
  name,
  fallback = null,
  children,
}: {
  name: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}) {
  return useFeature(name) ? <>{children}</> : <>{fallback}</>;
}
