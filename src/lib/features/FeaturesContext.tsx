"use client";

import { createContext, useContext, useMemo } from "react";
import { featuresApi } from "@/lib/api/features";
import { useApiData } from "@/lib/hooks/useApiData";
import { FRONT_FEATURES } from "@/features/registry.generated";
import { enabledFeatureNames, featureNavItems, isFeatureAvailable, type FeatureInfo, type FeatureNavItem } from "./logic";

interface FeaturesContextValue {
  /** Every feature installed on the server, as it reports them (switched on or not). */
  features: FeatureInfo[];
  /** True until the first answer (or failure) of the server. */
  isLoading: boolean;
  /** True when the feature exists in this front end AND the server has switched it on. */
  isEnabled: (name: string) => boolean;
  /** The navigation entries contributed by the features that are available. */
  navItems: FeatureNavItem[];
}

const FeaturesContext = createContext<FeaturesContextValue | null>(null);

/**
 * Loads once, after sign-in, which optional features the server has switched on.
 *
 * A failure is deliberately NOT shown to the user: the app is fully usable without optional
 * features, so a server that does not know the endpoint (an older back end), or a hiccup, just
 * means that no feature is shown. Reloading the page asks again.
 */
export function FeaturesProvider({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useApiData(() => featuresApi.list().catch(() => [] as FeatureInfo[]), []);

  const value = useMemo<FeaturesContextValue>(() => {
    const features = data ?? [];
    const enabled = enabledFeatureNames(features);
    return {
      features,
      isLoading,
      isEnabled: (name) => isFeatureAvailable(FRONT_FEATURES, enabled, name),
      navItems: featureNavItems(FRONT_FEATURES, enabled),
    };
  }, [data, isLoading]);

  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>;
}

export function useFeatures(): FeaturesContextValue {
  const context = useContext(FeaturesContext);
  if (!context) throw new Error("useFeatures must be used inside <FeaturesProvider>.");
  return context;
}

/** `true` when the feature is available (installed here and switched on by the server). */
export function useFeature(name: string): boolean {
  return useFeatures().isEnabled(name);
}
