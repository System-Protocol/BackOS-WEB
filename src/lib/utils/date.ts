/**
 * Minimal, dependency-free date helpers backing the calendar view
 * (`components/planning/CalendarView.tsx`). Deliberately hand-written rather than pulling in a
 * date library: the calendar only needs day-grid arithmetic and simple formatting, which is a
 * small enough surface that a extra runtime dependency isn't worth it.
 */

import type { PlanningEntry, PlanningItemType } from "@/types";
import { START_END_PLANNING_TYPES } from "@/lib/utils/planning-labels";

const DAY_MS = 24 * 60 * 60 * 1000;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Calendar-day arithmetic (not "+24h"): adding milliseconds drifts by an hour across a daylight
 * saving change, which used to duplicate one day and skip the next in the month grid around the
 * last weekend of October / March.
 */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** First day of the month `months` away from `date` (negative goes back). */
export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

/** Monday-based start of week (ISO convention), matching the "Week" calendar view. */
export function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(d, diff);
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Full 6-row (42-cell) month grid, including the leading/trailing days of adjacent months, so the grid is always rectangular. */
export function buildMonthGrid(monthDate: Date): Date[] {
  const gridStart = startOfWeek(startOfMonth(monthDate));
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

export function buildWeekDays(weekDate: Date): Date[] {
  const start = startOfWeek(weekDate);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function monthLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function weekRangeLabel(weekDate: Date): string {
  const start = startOfWeek(weekDate);
  const end = addDays(start, 6);
  const sameMonth = start.getMonth() === end.getMonth();
  const startLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endLabel = end.toLocaleDateString("en-US", { month: sameMonth ? undefined : "short", day: "numeric", year: "numeric" });
  return `${startLabel} – ${endLabel}`;
}

/** Combines a calendar day with an existing time-of-day (or a sensible default) - used when an entry is dropped on a new day. */
export function combineDayWithTime(day: Date, referenceIso: string | null): Date {
  const reference = referenceIso ? new Date(referenceIso) : null;
  const result = new Date(day);
  result.setHours(reference?.getHours() ?? 9, reference?.getMinutes() ?? 0, 0, 0);
  return result;
}

/**
 * Which planning payload field a drag-and-drop reschedule should update, based on the entry's
 * type - a start/end type (EVENT, SHIFT, LEAVE, ON_CALL, MEETING, HOLIDAY - see
 * `START_END_PLANNING_TYPES`) is rescheduled via `startAt` (its `endAt` shifts by the same
 * delta so the duration is preserved), a TASK via `dueDate`, a MILESTONE via `targetDate`.
 * NOTEs have no date field and are excluded from the calendar grid entirely (see `CalendarView`).
 */
export function reschedulePayloadFor(
  entryType: PlanningItemType,
  currentStartAt: string | null,
  currentEndAt: string | null,
  newDate: Date,
): Record<string, string> {
  if (START_END_PLANNING_TYPES.includes(entryType)) {
    const durationMs = currentStartAt && currentEndAt ? new Date(currentEndAt).getTime() - new Date(currentStartAt).getTime() : 0;
    return {
      startAt: newDate.toISOString(),
      endAt: new Date(newDate.getTime() + Math.max(durationMs, 0)).toISOString(),
    };
  }
  if (entryType === "MILESTONE") return { targetDate: newDate.toISOString() };
  return { dueDate: newDate.toISOString() };
}


// ----------------------------------------------------------------------------------------
// Form + display helpers shared by the planning forms, list and detail views.
// ----------------------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0");

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Local "YYYY-MM-DD" for `<input type="date">`. (`toISOString()` would give the UTC day instead.) */
export function toDateInputValue(value: Date | string | null | undefined): string {
  const d = toDate(value);
  return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : "";
}

/** Local "HH:mm" for `<input type="time">`. */
export function toTimeInputValue(value: Date | string | null | undefined): string {
  const d = toDate(value);
  return d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : "";
}

/** Builds a local Date from the values of a date input and a time input, or null if the date is missing/invalid. */
export function combineDateAndTime(date: string, time: string): Date | null {
  if (!date) return null;
  const d = new Date(`${date}T${time || "00:00"}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatTime(value: Date | string | null | undefined): string {
  const d = toDate(value);
  return d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
}

export function formatShortDate(value: Date | string | null | undefined): string {
  const d = toDate(value);
  return d ? d.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" }) : "";
}

/** "Today", "Tomorrow", "Yesterday", or "Mon, 05 Oct" (with the year when it isn't the current one). */
export function formatDayHeading(value: Date, now: Date = new Date()): string {
  const diff = Math.round((startOfDay(value).getTime() - startOfDay(now).getTime()) / DAY_MS);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const base = formatShortDate(value);
  return value.getFullYear() === now.getFullYear() ? base : `${base} ${value.getFullYear()}`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  if (totalMin <= 0) return "";
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const minutes = totalMin % 60;
  return [days && `${days} d`, hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(" ");
}

/** A human sentence for when an entry happens, e.g. "Mon, 05 Oct, 09:00 – 10:30" or "Due Fri, 09 Oct, 18:00". Null when undated. */
export function describeEntryWhen(
  entry: Pick<PlanningEntry, "startAt" | "endAt" | "dueDate" | "targetDate">,
): string | null {
  if (entry.startAt) {
    const start = new Date(entry.startAt);
    if (!entry.endAt) return `${formatShortDate(start)}, ${formatTime(start)}`;
    const end = new Date(entry.endAt);
    return isSameDay(start, end)
      ? `${formatShortDate(start)}, ${formatTime(start)} – ${formatTime(end)}`
      : `${formatShortDate(start)}, ${formatTime(start)} to ${formatShortDate(end)}, ${formatTime(end)}`;
  }
  if (entry.dueDate) return `Due ${formatShortDate(entry.dueDate)}, ${formatTime(entry.dueDate)}`;
  if (entry.targetDate) return `Target ${formatShortDate(entry.targetDate)}, ${formatTime(entry.targetDate)}`;
  return null;
}

export { DAY_MS };
