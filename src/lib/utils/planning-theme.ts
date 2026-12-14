import type { PlanningEntry, PlanningItemStatus, PlanningItemType } from "@/types";

/**
 * Single source of truth for how each `PlanningItemType` / `PlanningItemStatus` looks across the
 * planning tab (calendar, list, forms, programs). Class names are written out in full so
 * Tailwind can see them - never build them by string concatenation.
 */

export type PlanningTypeGroup = "scheduled" | "task" | "milestone" | "note";

interface PlanningTypeMeta {
  /** One-line explanation shown under the type picker. */
  hint: string;
  group: PlanningTypeGroup;
  /** Small round marker. */
  dot: string;
  /** Left accent bar used on chips and rows. */
  bar: string;
}

export const PLANNING_TYPE_META: Record<PlanningItemType, PlanningTypeMeta> = {
  EVENT: { hint: "Something happening at a set time.", group: "scheduled", dot: "bg-accent", bar: "border-l-accent" },
  MEETING: { hint: "A meeting with a start and an end.", group: "scheduled", dot: "bg-sky-400", bar: "border-l-sky-400" },
  SHIFT: { hint: "A work shift.", group: "scheduled", dot: "bg-cyan-400", bar: "border-l-cyan-400" },
  ON_CALL: { hint: "A period where you are on call.", group: "scheduled", dot: "bg-rose-400", bar: "border-l-rose-400" },
  LEAVE: { hint: "Time off.", group: "scheduled", dot: "bg-purple-400", bar: "border-l-purple-400" },
  HOLIDAY: { hint: "A public or team holiday.", group: "scheduled", dot: "bg-lime-400", bar: "border-l-lime-400" },
  TASK: { hint: "Work to finish by a due date.", group: "task", dot: "bg-amber-400", bar: "border-l-amber-400" },
  MILESTONE: { hint: "A key date you are aiming for.", group: "milestone", dot: "bg-emerald-400", bar: "border-l-emerald-400" },
  NOTE: { hint: "Free text, not tied to a date.", group: "note", dot: "bg-slate-400", bar: "border-l-slate-400" },
};

export const PLANNING_GROUP_LABEL: Record<PlanningTypeGroup, string> = {
  scheduled: "Scheduled",
  task: "Tasks",
  milestone: "Milestones",
  note: "Notes",
};

export const PLANNING_STATUS_LABEL: Record<PlanningItemStatus, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export const PLANNING_STATUS_TONE: Record<PlanningItemStatus, "neutral" | "warning" | "success"> = {
  TODO: "neutral",
  IN_PROGRESS: "warning",
  DONE: "success",
};

/** The one date field an entry is actually scheduled on, or null when it has none (a plain NOTE). */
export function entryAnchorDate(entry: Pick<PlanningEntry, "startAt" | "dueDate" | "targetDate">): string | null {
  return entry.startAt ?? entry.dueDate ?? entry.targetDate ?? null;
}
