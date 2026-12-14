import { apiClient } from "./client";
import type {
  PlanningEntry,
  PlanningItemType,
  PlanningProgram,
  PlanningProgramPreview,
  PlanningProgramSummary,
  PlanningWeekDay,
  ProgramActivationMode,
} from "@/types";

export interface ProgramEntryPayload {
  type: PlanningItemType;
  title: string;
  description?: string;
  /** "HH:mm" 24h clock time. Entirely optional - a program can stay day-level only. */
  startTime?: string;
  endTime?: string;
  order?: number;
}

export interface ProgramDayPayload {
  dayOfWeek: PlanningWeekDay;
  entries: ProgramEntryPayload[];
}

export interface ProgramWeekPayload {
  weekIndex: number;
  days: ProgramDayPayload[];
}

export interface CreateProgramPayload {
  name: string;
  description?: string;
  /** Number of distinct weeks in the repeating cycle. Defaults to 1 on the backend. */
  cycleWeeks?: number;
  timezone?: string;
  /** Optional full week/day/entry tree provided upfront - usually left out and built after creation. */
  weeks?: ProgramWeekPayload[];
}

export type UpdateProgramPayload = Partial<Omit<CreateProgramPayload, "weeks">>;

export interface UpsertWeekPayload {
  days: ProgramDayPayload[];
}

export interface ReplaceDayPayload {
  entries: ProgramEntryPayload[];
}

export interface ScheduleProgramPayload {
  mode: ProgramActivationMode;
  /** Required when mode is "SCHEDULED". ISO date string, e.g. "2026-09-14". */
  startDate?: string;
  /** Optional even when mode is "SCHEDULED" - omitting it means the program never auto-stops. */
  endDate?: string;
}

export interface ApplyProgramPayload {
  /** ISO date string, e.g. "2026-09-18". Only the calendar day matters. */
  date: string;
}

export interface GenerateProgramPayload {
  rangeStart: string;
  rangeEnd: string;
}

export interface GenerateProgramResult {
  generatedCount: number;
  entries: PlanningEntry[];
}

/**
 * The operations available on a program collection once the personal/platform context has
 * already been resolved (no `platformId` parameter left to pass). `personalPlanningProgramsApi`
 * naturally satisfies this shape; `platformProgramsApiFor()` curries `platformPlanningProgramsApi`
 * down to it for a given platform - see both below. Components that render the "Programs" panel
 * (`ProgramsSection` and friends) depend on this interface only, so the same UI works for both
 * personal and platform planning without knowing which one it's talking to.
 */
export interface ProgramsApiSurface {
  list: () => Promise<PlanningProgramSummary[]>;
  create: (data: CreateProgramPayload) => Promise<PlanningProgram>;
  getById: (id: string) => Promise<PlanningProgram>;
  update: (id: string, data: UpdateProgramPayload) => Promise<PlanningProgram>;
  delete: (id: string) => Promise<{ message: string }>;
  upsertWeek: (id: string, weekIndex: number, data: UpsertWeekPayload) => Promise<PlanningProgram>;
  deleteWeek: (id: string, weekIndex: number) => Promise<{ message: string }>;
  replaceDayEntries: (
    id: string,
    weekIndex: number,
    dayOfWeek: PlanningWeekDay,
    data: ReplaceDayPayload,
  ) => Promise<PlanningProgram>;
  schedule: (id: string, data: ScheduleProgramPayload) => Promise<PlanningProgram>;
  preview: (id: string, date: string) => Promise<PlanningProgramPreview>;
  apply: (id: string, data: ApplyProgramPayload) => Promise<PlanningEntry[]>;
  generate: (id: string, data: GenerateProgramPayload) => Promise<GenerateProgramResult>;
}

export const personalPlanningProgramsApi: ProgramsApiSurface = {
  list: () => apiClient.get<PlanningProgramSummary[]>("/planning/personal/programs"),
  create: (data) => apiClient.post<PlanningProgram>("/planning/personal/programs", data),
  getById: (id) => apiClient.get<PlanningProgram>(`/planning/personal/programs/${id}`),
  update: (id, data) => apiClient.patch<PlanningProgram>(`/planning/personal/programs/${id}`, data),
  delete: (id) => apiClient.delete<{ message: string }>(`/planning/personal/programs/${id}`),
  upsertWeek: (id, weekIndex, data) =>
    apiClient.put<PlanningProgram>(`/planning/personal/programs/${id}/weeks/${weekIndex}`, data),
  deleteWeek: (id, weekIndex) =>
    apiClient.delete<{ message: string }>(`/planning/personal/programs/${id}/weeks/${weekIndex}`),
  replaceDayEntries: (id, weekIndex, dayOfWeek, data) =>
    apiClient.put<PlanningProgram>(`/planning/personal/programs/${id}/weeks/${weekIndex}/days/${dayOfWeek}`, data),
  schedule: (id, data) => apiClient.patch<PlanningProgram>(`/planning/personal/programs/${id}/schedule`, data),
  preview: (id, date) => apiClient.get<PlanningProgramPreview>(`/planning/personal/programs/${id}/preview`, { date }),
  apply: (id, data) => apiClient.post<PlanningEntry[]>(`/planning/personal/programs/${id}/apply`, data),
  generate: (id, data) => apiClient.post<GenerateProgramResult>(`/planning/personal/programs/${id}/generate`, data),
};

export const platformPlanningProgramsApi = {
  list: (platformId: string) =>
    apiClient.get<PlanningProgramSummary[]>(`/platforms/${platformId}/planning/programs`),
  create: (platformId: string, data: CreateProgramPayload) =>
    apiClient.post<PlanningProgram>(`/platforms/${platformId}/planning/programs`, data),
  getById: (platformId: string, id: string) =>
    apiClient.get<PlanningProgram>(`/platforms/${platformId}/planning/programs/${id}`),
  update: (platformId: string, id: string, data: UpdateProgramPayload) =>
    apiClient.patch<PlanningProgram>(`/platforms/${platformId}/planning/programs/${id}`, data),
  delete: (platformId: string, id: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/planning/programs/${id}`),
  upsertWeek: (platformId: string, id: string, weekIndex: number, data: UpsertWeekPayload) =>
    apiClient.put<PlanningProgram>(`/platforms/${platformId}/planning/programs/${id}/weeks/${weekIndex}`, data),
  deleteWeek: (platformId: string, id: string, weekIndex: number) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/planning/programs/${id}/weeks/${weekIndex}`),
  replaceDayEntries: (
    platformId: string,
    id: string,
    weekIndex: number,
    dayOfWeek: PlanningWeekDay,
    data: ReplaceDayPayload,
  ) =>
    apiClient.put<PlanningProgram>(
      `/platforms/${platformId}/planning/programs/${id}/weeks/${weekIndex}/days/${dayOfWeek}`,
      data,
    ),
  schedule: (platformId: string, id: string, data: ScheduleProgramPayload) =>
    apiClient.patch<PlanningProgram>(`/platforms/${platformId}/planning/programs/${id}/schedule`, data),
  preview: (platformId: string, id: string, date: string) =>
    apiClient.get<PlanningProgramPreview>(`/platforms/${platformId}/planning/programs/${id}/preview`, { date }),
  apply: (platformId: string, id: string, data: ApplyProgramPayload) =>
    apiClient.post<PlanningEntry[]>(`/platforms/${platformId}/planning/programs/${id}/apply`, data),
  generate: (platformId: string, id: string, data: GenerateProgramPayload) =>
    apiClient.post<GenerateProgramResult>(`/platforms/${platformId}/planning/programs/${id}/generate`, data),
};

/** Curries `platformPlanningProgramsApi` down to a `ProgramsApiSurface` for one platform. */
export function platformProgramsApiFor(platformId: string): ProgramsApiSurface {
  return {
    list: () => platformPlanningProgramsApi.list(platformId),
    create: (data) => platformPlanningProgramsApi.create(platformId, data),
    getById: (id) => platformPlanningProgramsApi.getById(platformId, id),
    update: (id, data) => platformPlanningProgramsApi.update(platformId, id, data),
    delete: (id) => platformPlanningProgramsApi.delete(platformId, id),
    upsertWeek: (id, weekIndex, data) => platformPlanningProgramsApi.upsertWeek(platformId, id, weekIndex, data),
    deleteWeek: (id, weekIndex) => platformPlanningProgramsApi.deleteWeek(platformId, id, weekIndex),
    replaceDayEntries: (id, weekIndex, dayOfWeek, data) =>
      platformPlanningProgramsApi.replaceDayEntries(platformId, id, weekIndex, dayOfWeek, data),
    schedule: (id, data) => platformPlanningProgramsApi.schedule(platformId, id, data),
    preview: (id, date) => platformPlanningProgramsApi.preview(platformId, id, date),
    apply: (id, data) => platformPlanningProgramsApi.apply(platformId, id, data),
    generate: (id, data) => platformPlanningProgramsApi.generate(platformId, id, data),
  };
}
