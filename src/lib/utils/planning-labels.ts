import type { PlanningItemType, PlanningWeekDay } from "@/types";

/**
 * Display labels for every `PlanningItemType` value. Mirrors the backend's `PlanningItemType`
 * Prisma enum exactly (`schema.prisma`) - keep this in sync whenever that enum changes.
 */
export const PLANNING_ITEM_TYPE_LABEL: Record<PlanningItemType, string> = {
  EVENT: "Event",
  TASK: "Task",
  NOTE: "Note",
  MILESTONE: "Milestone",
  SHIFT: "Shift",
  LEAVE: "Leave",
  ON_CALL: "On-call",
  MEETING: "Meeting",
  HOLIDAY: "Holiday",
};

/**
 * The `PlanningItemType` values that require a start/end pair (`startAt`/`endAt` on a real
 * `PlanningEntry`, or `startTime`/`endTime` on a `PlanningProgramEntry` template). Mirrors
 * `TYPE_REQUIREMENTS` in the backend's `planning.service.ts`.
 */
export const START_END_PLANNING_TYPES: PlanningItemType[] = [
  "EVENT",
  "SHIFT",
  "LEAVE",
  "ON_CALL",
  "MEETING",
  "HOLIDAY",
];

/** Display labels + Monday-first order for `PlanningWeekDay`. */
export const PLANNING_WEEKDAY_ORDER: PlanningWeekDay[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

export const PLANNING_WEEKDAY_LABEL: Record<PlanningWeekDay, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

export const PLANNING_WEEKDAY_SHORT_LABEL: Record<PlanningWeekDay, string> = {
  MONDAY: "Mon",
  TUESDAY: "Tue",
  WEDNESDAY: "Wed",
  THURSDAY: "Thu",
  FRIDAY: "Fri",
  SATURDAY: "Sat",
  SUNDAY: "Sun",
};
