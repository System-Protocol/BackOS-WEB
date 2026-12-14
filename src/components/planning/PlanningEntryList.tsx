"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SegmentedControl } from "./SegmentedControl";
import { formatDayHeading, formatShortDate, formatTime, startOfDay } from "@/lib/utils/date";
import { PLANNING_ITEM_TYPE_LABEL } from "@/lib/utils/planning-labels";
import {
  entryAnchorDate,
  PLANNING_GROUP_LABEL,
  PLANNING_STATUS_LABEL,
  PLANNING_STATUS_TONE,
  PLANNING_TYPE_META,
  type PlanningTypeGroup,
} from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";
import type { PlanningEntry } from "@/types";

type Filter = "all" | PlanningTypeGroup;

interface DayGroup {
  key: string;
  label: string;
  caption: string | null;
  isPast: boolean;
  isToday: boolean;
  entries: PlanningEntry[];
}

function timeColumn(entry: PlanningEntry): { primary: string; secondary: string } {
  if (entry.startAt) return { primary: formatTime(entry.startAt), secondary: entry.endAt ? formatTime(entry.endAt) : "" };
  const single = entry.dueDate ?? entry.targetDate;
  return { primary: single ? formatTime(single) : "", secondary: "" };
}

function EntryRow({
  entry,
  onSelect,
  showAssignees,
}: {
  entry: PlanningEntry;
  onSelect: (entry: PlanningEntry) => void;
  showAssignees: boolean;
}) {
  const time = timeColumn(entry);
  const done = entry.status === "DONE";
  const files = entry.attachments?.length ?? 0;
  const assignees = showAssignees ? (entry.assignees ?? []) : [];

  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className="flex w-full cursor-pointer items-stretch gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-hover"
    >
      <span className="w-11 shrink-0 pt-0.5 text-sm tabular-nums leading-tight text-text-secondary">
        {time.primary}
        {time.secondary && <span className="block text-xs text-text-muted">{time.secondary}</span>}
      </span>
      <span className={cn("w-0.5 shrink-0 self-stretch rounded-full border-l-2", PLANNING_TYPE_META[entry.type].bar)} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-medium text-text-primary", done && "text-text-muted line-through")}>
          {entry.title}
        </span>
        <span className="mt-0.5 block truncate text-xs text-text-muted">
          {PLANNING_ITEM_TYPE_LABEL[entry.type]}
          {entry.description ? ` — ${entry.description}` : ""}
          {files > 0 ? ` — ${files} file${files === 1 ? "" : "s"}` : ""}
        </span>
        {assignees.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {assignees.map((a) => (
              <Badge key={a.id} tone="accent">
                {a.user ? `${a.user.firstName} ${a.user.lastName}` : a.userId}
              </Badge>
            ))}
          </span>
        )}
      </span>
      {entry.status && <Badge tone={PLANNING_STATUS_TONE[entry.status]}>{PLANNING_STATUS_LABEL[entry.status]}</Badge>}
    </button>
  );
}

/** Entries grouped by day (soonest first), with an "Undated" group for notes. */
export function PlanningEntryList({
  entries,
  onSelect,
  showAssignees = false,
}: {
  entries: PlanningEntry[];
  onSelect: (entry: PlanningEntry) => void;
  showAssignees?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: entries.length, scheduled: 0, task: 0, milestone: 0, note: 0 };
    for (const entry of entries) result[PLANNING_TYPE_META[entry.type].group] += 1;
    return result;
  }, [entries]);

  const groups = useMemo<DayGroup[]>(() => {
    const today = startOfDay(new Date()).getTime();
    const byDay = new Map<number, PlanningEntry[]>();
    const undated: PlanningEntry[] = [];

    for (const entry of entries) {
      if (filter !== "all" && PLANNING_TYPE_META[entry.type].group !== filter) continue;
      const anchor = entryAnchorDate(entry);
      if (!anchor) {
        undated.push(entry);
        continue;
      }
      const day = startOfDay(new Date(anchor)).getTime();
      byDay.set(day, [...(byDay.get(day) ?? []), entry]);
    }

    const result: DayGroup[] = [...byDay.entries()]
      .sort(([a], [b]) => a - b)
      .map(([day, list]) => {
        const date = new Date(day);
        const heading = formatDayHeading(date);
        return {
          key: String(day),
          label: heading,
          caption: ["Today", "Tomorrow", "Yesterday"].includes(heading) ? formatShortDate(date) : null,
          isPast: day < today,
          isToday: day === today,
          entries: list.sort(
            (a, b) => new Date(entryAnchorDate(a)!).getTime() - new Date(entryAnchorDate(b)!).getTime(),
          ),
        };
      });

    if (undated.length > 0) {
      result.push({ key: "undated", label: "No date", caption: null, isPast: false, isToday: false, entries: undated });
    }
    return result;
  }, [entries, filter]);

  if (entries.length === 0) {
    return <EmptyState title="Nothing planned yet" description="Use “New item” to add your first event, task or note." />;
  }

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "All", count: counts.all },
    ...(["scheduled", "task", "milestone", "note"] as const)
      .filter((g) => counts[g] > 0)
      .map((g) => ({ value: g, label: PLANNING_GROUP_LABEL[g], count: counts[g] })),
  ];

  return (
    <div className="flex flex-col gap-4">
      {filters.length > 2 && (
        <SegmentedControl ariaLabel="Filter by kind" options={filters} value={filter} onChange={setFilter} className="self-start" />
      )}

      {groups.length === 0 ? (
        <EmptyState title="No items of this kind" />
      ) : (
        <div className="flex flex-col gap-3">
          {groups.map((group) => (
            <section key={group.key} className="overflow-hidden rounded-lg border border-border-subtle bg-surface">
              <header className="flex items-baseline justify-between border-b border-border-subtle bg-background/40 px-4 py-2">
                <h3 className={cn("text-sm font-medium", group.isToday ? "text-accent-hover" : "text-text-primary", group.isPast && "text-text-muted")}>
                  {group.label}
                </h3>
                {group.caption && <span className="text-xs text-text-muted">{group.caption}</span>}
              </header>
              <ul className="divide-y divide-border-subtle">
                {group.entries.map((entry) => (
                  <li key={entry.id} className={cn(group.isPast && "opacity-70")}>
                    <EntryRow entry={entry} onSelect={onSelect} showAssignees={showAssignees} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
