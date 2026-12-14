"use client";

import { useParams } from "next/navigation";
import { NotFoundState } from "@/components/layout/NotFoundState";
import { Spinner } from "@/components/ui/Spinner";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { FRONT_FEATURES } from "@/features/registry.generated";
import { useFeatures } from "@/lib/features/FeaturesContext";
import { findFeature } from "@/lib/features/logic";

/**
 * The one route that serves EVERY optional feature: `/features/<name>` and anything below it.
 *
 * A feature never adds files under `src/app/`: it lives in `src/features/<name>/` and this page
 * finds it by name in the generated registry. That keeps the base untouched when a feature is added.
 *
 * A feature that is unknown, or that the server has not switched on, gets the generic "not found"
 * screen, the same as an address that never existed.
 */
export default function FeatureRoutePage() {
  const params = useParams<{ feature: string; path?: string[] }>();
  const { isEnabled, isLoading } = useFeatures();

  const name = params.feature;
  const feature = findFeature(FRONT_FEATURES, name);

  // Do not flash a "not found" while the server has not said which features are on.
  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!feature || !isEnabled(name)) return <NotFoundState />;

  const Page = feature.Page;
  const page = <Page path={params.path ?? []} />;

  return feature.requiresAnyPermission ? (
    <RequirePermission any={feature.requiresAnyPermission}>{page}</RequirePermission>
  ) : (
    page
  );
}
