import { apiClient } from "./client";
import type { EnumDefinition } from "@/types";

export const enumDefinitionsApi = {
  list: (platformId: string) => apiClient.get<EnumDefinition[]>(`/platforms/${platformId}/enum-definitions`),
  create: (platformId: string, data: { name: string; values: string[] }) =>
    apiClient.post<EnumDefinition>(`/platforms/${platformId}/enum-definitions`, data),
  update: (platformId: string, enumDefinitionId: string, data: { name?: string; values?: string[] }) =>
    apiClient.patch<EnumDefinition>(`/platforms/${platformId}/enum-definitions/${enumDefinitionId}`, data),
  remove: (platformId: string, enumDefinitionId: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/enum-definitions/${enumDefinitionId}`),
};
