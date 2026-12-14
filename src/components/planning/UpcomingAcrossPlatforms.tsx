"use client";

import { useMemo } from "react";
import Link from "next/link";
import { platformsApi, platformPlanningApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { Spinner } from "@/components/ui/Spinner";
import { formatDayHeading, formatTime } from "@/lib/utils/date";
import { PLANNING_TYPE_META, entryAnchorDate } from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";
import type { Platform, PlanningEntry } from "@/types";

const MAX_ITEMS = 4;
const DAY_MS = 24 * 60 * 60 * 1000;

interface UpcomingItem {
  entry: PlanningEntry;
  date: Date;
  sourceLabel: string;
  sourceHref: string;
}

/**
 * A short "what's next" strip across every planning the user can see: their personal planning
 * plus each platform they belong to. Read-only - it only links to the page where an item can be
 * edited - so nobody has to open every platform's Planning tab just to know what is coming.
 */
export function UpcomingAcrossPlatforms({ personalEntries }: { personalEntries: PlanningEntry[] }) {
  const { data: platforms, isLoading: isLoadingPlatforms } = useApiData(() => platformsApi.list(), []);

  const { data: platformEntries, isLoading: isLoadingPlatformEntries } = useApiData(async () => {
    const list = platforms ?? [];
    if (list.length === 0) return [] as { platform: Platform; entries: PlanningEntry[] }[];
    return Promise.all(
      list.map(async (platform) => {
        try {
          return { platform, entries: await platformPlanningApi.list(platform.id) };
        } catch {
          // A platform the user can't currently reach shouldn't break the strip - it's just left out.
          return { platform, entries: [] as PlanningEntry[] };
        }
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platforms]);

  const upcoming = useMemo<UpcomingItem[]>(() => {
    const items: UpcomingItem[] = [];

    for (const entry of personalEntries) {
      const anchor = entryAnchorDate(entry);
      if (anchor) items.push({ entry, date: new Date(anchor), sourceLabel: "Personal", sourceHref: "/planning" });
    }
    for (const { platform, entries } of platformEntries ?? []) {
      for (const entry of entries) {
        const anchor = entryAnchorDate(entry);
        if (anchor) items.push({ entry, date: new Date(anchor), sourceLabel: platform.name, sourceHref: `/platforms/${platform.id}/planning` });
      }
    }

    const cutoff = Date.now() - DAY_MS;
    return items
      .filter((item) => item.date.getTime() >= cutoff && item.entry.status !== "DONE")
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, MAX_ITEMS);
  }, [personalEntries, platformEntries]);

  const isLoading = isLoadingPlatforms || isLoadingPlatformEntries;

  return (
    <section aria-label="Coming up" className="mb-5">
      <h2 className="mb-2 text-sm font-medium text-text-secondary">Coming up</h2>
      {isLoading ? (
        <div className="flex h-16 items-center justify-center rounded-lg border border-border-subtle bg-surface">
          <Spinner />
        </div>
      ) : upcoming.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-default px-4 py-4 text-sm text-text-muted">
          Nothing approaching. Items with a date, from your planning or any platform, will appear here.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {upcoming.map(({ entry, date, sourceLabel, sourceHref }) => (
            <li key={`${sourceHref}-${entry.id}`}>
              <Link
                href={sourceHref}
                className={cn(
                  "flex h-full flex-col gap-1 rounded-lg border border-l-2 border-border-subtle bg-surface px-3.5 py-2.5 transition-colors hover:bg-surface-hover",
                  PLANNING_TYPE_META[entry.type].bar,
                )}
              >
                <span className="text-xs text-text-muted">
                  {formatDayHeading(date)}, {formatTime(date)}
                </span>
                <span className="truncate text-sm font-medium text-text-primary">{entry.title}</span>
                <span className="truncate text-xs text-text-muted">{sourceLabel}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
