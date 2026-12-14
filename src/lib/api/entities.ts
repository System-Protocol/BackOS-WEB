import { apiClient } from "./client";
import type { Entity, Field, FieldType } from "@/types";

export const entitiesApi = {
  list: (platformId: string, includeArchived = false) =>
    apiClient.get<Entity[]>(`/platforms/${platformId}/entities`, {
      includeArchived: includeArchived || undefined,
    }),
  getById: (platformId: string, entityId: string) =>
    apiClient.get<Entity>(`/platforms/${platformId}/entities/${entityId}`),
  create: (platformId: string, name: string) =>
    apiClient.post<Entity>(`/platforms/${platformId}/entities`, { name }),
  update: (platformId: string, entityId: string, name: string) =>
    apiClient.patch<Entity>(`/platforms/${platformId}/entities/${entityId}`, { name }),
  archive: (platformId: string, entityId: string) =>
    apiClient.patch<Entity>(`/platforms/${platformId}/entities/${entityId}/archive`),
  restore: (platformId: string, entityId: string) =>
    apiClient.patch<Entity>(`/platforms/${platformId}/entities/${entityId}/restore`),
  delete: (platformId: string, entityId: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/entities/${entityId}`),
  setSchedulable: (platformId: string, entityId: string, enabled: boolean) =>
    apiClient.patch<Entity>(`/platforms/${platformId}/entities/${entityId}/schedulable`, { enabled }),
  setAuthProtection: (
    platformId: string,
    entityId: string,
    flags: { create?: boolean; read?: boolean; update?: boolean; delete?: boolean },
  ) => apiClient.patch<Entity>(`/platforms/${platformId}/entities/${entityId}/auth-protection`, flags),
};

export interface CreateFieldPayload {
  name: string;
  type: FieldType;
  required?: boolean;
  unique?: boolean;
  /** Makes the field a list of values. Not combinable with `unique` or `defaultValue`. */
  isArray?: boolean;
  /** Required (and only meaningful) when `type === "ENUM"`: the id of the `EnumDefinition` this field uses. */
  enumDefinitionId?: string;
  defaultValue?: string;
  config?: Record<string, unknown>;
}

export const fieldsApi = {
  list: (platformId: string, entityId: string, includeArchived = false) =>
    apiClient.get<Field[]>(`/platforms/${platformId}/entities/${entityId}/fields`, {
      includeArchived: includeArchived || undefined,
    }),
  create: (platformId: string, entityId: string, data: CreateFieldPayload) =>
    apiClient.post<Field>(`/platforms/${platformId}/entities/${entityId}/fields`, data),
  update: (platformId: string, entityId: string, fieldId: string, data: Partial<CreateFieldPayload>) =>
    apiClient.patch<Field>(`/platforms/${platformId}/entities/${entityId}/fields/${fieldId}`, data),
  archive: (platformId: string, entityId: string, fieldId: string) =>
    apiClient.patch<Field>(`/platforms/${platformId}/entities/${entityId}/fields/${fieldId}/archive`),
  restore: (platformId: string, entityId: string, fieldId: string) =>
    apiClient.patch<Field>(`/platforms/${platformId}/entities/${entityId}/fields/${fieldId}/restore`),
  delete: (platformId: string, entityId: string, fieldId: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/entities/${entityId}/fields/${fieldId}`),
};
