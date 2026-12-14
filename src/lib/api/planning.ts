import { apiClient } from "./client";
import type { PlanningEntry, PlanningItemType, PlanningResponsible } from "@/types";

export interface PlanningEntryPayload {
  type: PlanningItemType;
  title: string;
  description?: string;
  startAt?: string;
  endAt?: string;
  dueDate?: string;
  targetDate?: string;
  status?: string;
}

/**
 * Body of `PATCH …/entries/:id`. The backend's `UpdatePlanningEntryDto` omits `type` (an item's
 * type is fixed once created) and the global ValidationPipe runs with `forbidNonWhitelisted`, so
 * sending `type` on an update is rejected with a 400 ("property type should not exist").
 */
export type PlanningEntryUpdatePayload = Omit<PlanningEntryPayload, "type">;

/** Drops `type` from a form payload so it can be sent to an update endpoint. */
export function toUpdatePayload(payload: PlanningEntryPayload): PlanningEntryUpdatePayload {
  const { type: _type, ...rest } = payload;
  void _type;
  return rest;
}

export const personalPlanningApi = {
  list: (type?: PlanningItemType) => apiClient.get<PlanningEntry[]>("/planning/personal/entries", { type }),
  create: (data: PlanningEntryPayload) => apiClient.post<PlanningEntry>("/planning/personal/entries", data),
  getById: (id: string) => apiClient.get<PlanningEntry>(`/planning/personal/entries/${id}`),
  update: (id: string, data: Partial<PlanningEntryUpdatePayload>) =>
    apiClient.patch<PlanningEntry>(`/planning/personal/entries/${id}`, data),
  delete: (id: string) => apiClient.delete<{ message: string }>(`/planning/personal/entries/${id}`),
};

export const platformPlanningApi = {
  list: (platformId: string, assignedToMe = false) =>
    apiClient.get<PlanningEntry[]>(`/platforms/${platformId}/planning`, {
      assignedToMe: assignedToMe || undefined,
    }),
  create: (platformId: string, data: PlanningEntryPayload) =>
    apiClient.post<PlanningEntry>(`/platforms/${platformId}/planning`, data),
  update: (platformId: string, id: string, data: Partial<PlanningEntryUpdatePayload>) =>
    apiClient.patch<PlanningEntry>(`/platforms/${platformId}/planning/${id}`, data),
  delete: (platformId: string, id: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/planning/${id}`),
  addAssignee: (platformId: string, entryId: string, userId: string) =>
    apiClient.post<unknown>(`/platforms/${platformId}/planning/${entryId}/assignees`, { userId }),
  removeAssignee: (platformId: string, entryId: string, userId: string) =>
    apiClient.delete<unknown>(`/platforms/${platformId}/planning/${entryId}/assignees/${userId}`),

  /** Who is currently responsible for this platform's planning, if anyone. */
  getResponsible: (platformId: string) =>
    apiClient.get<PlanningResponsible>(`/platforms/${platformId}/planning/responsible`),
  /**
   * Reassigns the platform planning's responsible user. This is what an admin uses to resolve
   * `UsersService.hardDeleteUser()`'s pre-check when the account being deleted (self or
   * another user) is still a planning's responsible party.
   */
  reassignResponsible: (platformId: string, newResponsibleId: string) =>
    apiClient.patch<unknown>(`/platforms/${platformId}/planning/responsible`, { newResponsibleId }),
};
