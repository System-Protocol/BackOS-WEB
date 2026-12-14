"use client";

import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  buildMonthGrid,
  buildWeekDays,
  combineDayWithTime,
  formatShortDate,
  formatTime,
  isSameDay,
  monthLabel,
  startOfDay,
  weekRangeLabel,
  WEEKDAY_LABELS,
} from "@/lib/utils/date";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "./SegmentedControl";
import { entryAnchorDate, PLANNING_TYPE_META } from "@/lib/utils/planning-theme";
import { cn } from "@/lib/utils/cn";
import type { PlanningEntry } from "@/types";

const MAX_CHIPS_IN_MONTH = 3;

const MODE_OPTIONS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
] as const;

function EntryChip({
  entry,
  showTime,
  dimmed,
  dragging,
  onSelect,
  onDragStart,
  onDragEnd,
}: {
  entry: PlanningEntry;
  showTime: boolean;
  dimmed: boolean;
  dragging: boolean;
  onSelect: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}) {
  const anchor = entryAnchorDate(entry);
  const done = entry.status === "DONE";
  return (
    <button
      type="button"
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onSelect}
      title={entry.title}
      className={cn(
        "flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-sm border-l-2 bg-surface-raised/70 px-1.5 py-1 text-left text-xs text-text-primary transition-colors hover:bg-surface-hover",
        PLANNING_TYPE_META[entry.type].bar,
        (dimmed || done) && "opacity-60",
        dragging && "dnd-dragging",
      )}
    >
      {showTime && anchor && <span className="shrink-0 tabular-nums text-text-muted">{formatTime(anchor)}</span>}
      <span className={cn("truncate", done && "line-through")}>{entry.title}</span>
    </button>
  );
}

/**
 * Month / week calendar for planning entries. Drag an entry onto another day to reschedule it
 * (its time of day is kept); the "+" on a day creates an item there. Undated notes can't sit on
 * a grid, so they are listed underneath instead of disappearing.
 */
export function CalendarView({
  entries,
  onSelect,
  onCreateAt,
  onReschedule,
  reschedulingId,
}: {
  entries: PlanningEntry[];
  onSelect: (entry: PlanningEntry) => void;
  onCreateAt: (date: Date) => void;
  onReschedule: (entry: PlanningEntry, newDate: Date) => void;
  /** id of an entry currently being saved after a drop, to show a subtle loading state. */
  reschedulingId?: string | null;
}) {
  const [mode, setMode] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const { entriesByDay, undated } = useMemo(() => {
    const map = new Map<string, PlanningEntry[]>();
    const noDate: PlanningEntry[] = [];
    for (const entry of entries) {
      const dateStr = entryAnchorDate(entry);
      if (!dateStr) {
        noDate.push(entry);
        continue;
      }
      const key = startOfDay(new Date(dateStr)).toDateString();
      map.set(key, [...(map.get(key) ?? []), entry]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(entryAnchorDate(a)!).getTime() - new Date(entryAnchorDate(b)!).getTime());
    }
    return { entriesByDay: map, undated: noDate };
  }, [entries]);

  const days = mode === "month" ? buildMonthGrid(anchor) : buildWeekDays(anchor);
  const today = startOfDay(new Date());

  const goPrev = () => setAnchor((d) => (mode === "month" ? addMonths(d, -1) : addDays(d, -7)));
  const goNext = () => setAnchor((d) => (mode === "month" ? addMonths(d, 1) : addDays(d, 7)));
  const goToday = () => setAnchor(startOfDay(new Date()));

  const handleDrop = (day: Date, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverKey(null);
    setDraggingId(null);
    const entryId = e.dataTransfer.getData("text/plain");
    const entry = entries.find((it) => it.id === entryId);
    if (!entry) return;
    const current = entryAnchorDate(entry);
    if (current && isSameDay(new Date(current), day)) return;
    onReschedule(entry, combineDayWithTime(day, current));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="min-w-44 font-display text-lg text-text-primary">
            {mode === "month" ? monthLabel(anchor) : weekRangeLabel(anchor)}
          </h2>
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="sm" onClick={goPrev} aria-label={mode === "month" ? "Previous month" : "Previous week"}>
              ‹
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button variant="secondary" size="sm" onClick={goNext} aria-label={mode === "month" ? "Next month" : "Next week"}>
              ›
            </Button>
          </div>
        </div>
        <SegmentedControl ariaLabel="Calendar scale" options={[...MODE_OPTIONS]} value={mode} onChange={setMode} />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border-subtle">
        <div className="min-w-[44rem]">
          <div className="grid grid-cols-7 border-b border-border-subtle bg-background/40">
            {WEEKDAY_LABELS.map((label) => (
              <div key={label} className="px-2.5 py-2 text-xs font-medium text-text-muted">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-px bg-border-subtle">
            {days.map((day) => {
              const key = day.toDateString();
              const dayEntries = entriesByDay.get(key) ?? [];
              const outside = mode === "month" && day.getMonth() !== anchor.getMonth();
              const isToday = isSameDay(day, today);
              const isWeekend = day.getDay() === 0 || day.getDay() === 6;
              const visible = mode === "month" ? dayEntries.slice(0, MAX_CHIPS_IN_MONTH) : dayEntries;
              const hidden = dayEntries.length - visible.length;

              return (
                <div
                  key={key}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverKey(key);
                  }}
                  onDragLeave={() => setDragOverKey((k) => (k === key ? null : k))}
                  onDrop={(e) => handleDrop(day, e)}
                  className={cn(
                    "group/day flex flex-col gap-1 p-1.5",
                    isWeekend ? "bg-background/60" : "bg-surface",
                    mode === "month" ? "min-h-28" : "min-h-72",
                    outside && "opacity-45",
                    dragOverKey === key && "dnd-drop-target",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs tabular-nums",
                        isToday ? "bg-accent font-semibold text-white" : "text-text-secondary",
                      )}
                      title={formatShortDate(day)}
                    >
                      {day.getDate()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateAt(day)}
                      aria-label={`Add an item on ${formatShortDate(day)}`}
                      className="h-6 w-6 cursor-pointer rounded text-text-muted opacity-0 transition-opacity hover:bg-surface-hover hover:text-text-primary focus-visible:opacity-100 group-hover/day:opacity-100"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-1">
                    {visible.map((entry) => (
                      <EntryChip
                        key={entry.id}
                        entry={entry}
                        showTime={mode === "week"}
                        dimmed={reschedulingId === entry.id}
                        dragging={draggingId === entry.id}
                        onSelect={() => onSelect(entry)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", entry.id);
                          setDraggingId(entry.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverKey(null);
                        }}
                      />
                    ))}
                    {hidden > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnchor(day);
                          setMode("week");
                        }}
                        className="cursor-pointer rounded px-1.5 py-0.5 text-left text-xs text-text-muted hover:text-text-primary"
                      >
                        +{hidden} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {undated.length > 0 && (
        <details className="rounded-lg border border-border-subtle bg-surface">
          <summary className="cursor-pointer select-none px-4 py-2.5 text-sm text-text-secondary hover:text-text-primary">
            Undated notes ({undated.length})
          </summary>
          <ul className="flex flex-col gap-1 border-t border-border-subtle p-2">
            {undated.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className={cn(
                    "flex w-full cursor-pointer items-center rounded-sm border-l-2 px-2.5 py-1.5 text-left text-sm text-text-primary hover:bg-surface-hover",
                    PLANNING_TYPE_META[entry.type].bar,
                  )}
                >
                  <span className="truncate">{entry.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="text-xs text-text-muted">Drag an item to another day to reschedule it. Use + on a day to add an item there.</p>
    </div>
  );
}
