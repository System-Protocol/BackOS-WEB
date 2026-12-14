"use client";

import { PLANNING_WEEKDAY_LABEL, PLANNING_WEEKDAY_ORDER, PLANNING_WEEKDAY_SHORT_LABEL } from "@/lib/utils/planning-labels";
import { PLANNING_TYPE_META } from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";
import type { PlanningProgramEntry, PlanningProgramWeek, PlanningWeekDay } from "@/types";

function timeLabel(entry: PlanningProgramEntry): string {
  if (entry.startTime && entry.endTime) return `${entry.startTime}–${entry.endTime}`;
  return entry.startTime ?? entry.endTime ?? "";
}

/**
 * Read-only overview of one program week as seven day columns. When `onSelectDay` is given, each
 * day is a button that opens the week editor on that day - the quickest way to add an entry to a
 * specific day of the program.
 */
export function ProgramWeekGrid({
  week,
  onSelectDay,
}: {
  week: PlanningProgramWeek;
  onSelectDay?: (day: PlanningWeekDay) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-border-subtle">
      <div className="grid min-w-[40rem] grid-cols-7 gap-px bg-border-subtle">
        {PLANNING_WEEKDAY_ORDER.map((day) => {
          const entries = [...(week.days.find((d) => d.dayOfWeek === day)?.entries ?? [])].sort((a, b) => a.order - b.order);

          const content = (
            <>
              <span className="text-xs font-medium text-text-muted">{PLANNING_WEEKDAY_SHORT_LABEL[day]}</span>
              {entries.length === 0 ? (
                <span className="text-sm text-text-muted/60">{onSelectDay ? "+" : "–"}</span>
              ) : (
                <ul className="flex flex-col gap-1">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      className={cn(
                        "rounded-sm border-l-2 bg-surface-raised/70 px-1.5 py-1 text-xs leading-tight",
                        PLANNING_TYPE_META[entry.type].bar,
                      )}
                    >
                      {timeLabel(entry) && <span className="block tabular-nums text-text-muted">{timeLabel(entry)}</span>}
                      <span className="block truncate text-text-primary">{entry.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          );

          const cellClass = "flex min-h-24 flex-col gap-1.5 bg-surface p-1.5 text-left";
          return onSelectDay ? (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              aria-label={`Edit ${PLANNING_WEEKDAY_LABEL[day]}`}
              className={cn(cellClass, "cursor-pointer transition-colors hover:bg-surface-hover")}
            >
              {content}
            </button>
          ) : (
            <div key={day} className={cellClass}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
