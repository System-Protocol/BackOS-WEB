import { apiClient } from "./client";
import type {
  Relation,
  RelationType,
  ServiceBlueprint,
  PlatformServiceState,
  Generation,
  GenerationStatus,
  ApiManifest,
  ProfileFieldInput,
  ProfileFieldsState,
} from "@/types";

export const relationsApi = {
  list: (platformId: string) => apiClient.get<Relation[]>(`/platforms/${platformId}/relations`),
  create: (
    platformId: string,
    data: { type: RelationType; entityAId: string; entityBId: string; fieldNameOnA: string; fieldNameOnB: string },
  ) => apiClient.post<Relation>(`/platforms/${platformId}/relations`, data),
  delete: (platformId: string, relationId: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/relations/${relationId}`),
};

export const serviceCatalogApi = {
  list: () => apiClient.get<ServiceBlueprint[]>("/service-catalog"),
};

export const platformServicesApi = {
  list: (platformId: string) => apiClient.get<PlatformServiceState[]>(`/platforms/${platformId}/services`),
  enable: (platformId: string, serviceKey: string, config: Record<string, unknown>) =>
    apiClient.post<PlatformServiceState>(`/platforms/${platformId}/services`, { serviceKey, config }),
  disable: (platformId: string, serviceKey: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/services/${serviceKey}`),

  // ---- Profile of EXTERNAL users ("Auth & User" service with external users enabled) ----
  getProfileFields: (platformId: string) =>
    apiClient.get<ProfileFieldsState>(`/platforms/${platformId}/services/auth-user/profile-fields`),
  /** REPLACES the whole definition - send the fields to keep as well. Applied at the next generation. */
  setProfileFields: (platformId: string, fields: ProfileFieldInput[]) =>
    apiClient.put<{ fields: ProfileFieldsState["fields"]; message: string }>(
      `/platforms/${platformId}/services/auth-user/profile-fields`,
      { fields },
    ),
};

export interface RuntimeStatusResponse {
  status: "STOPPED" | "STARTING" | "RUNNING" | "CRASHED";
  pid: number | null;
  startedAt: string | null;
  port: number | null;
  healthy: boolean;
}

export const generatorApi = {
  /**
   * Starts a generation. For the owner it runs right away (`status: "PENDING"`); for an ADMIN (or
   * any non-owner) it only files a REQUEST (`status: "AWAITING_APPROVAL"`) that the owner must
   * approve before anything runs.
   */
  trigger: (platformId: string) =>
    apiClient.post<{ message: string; generationId: string; status: GenerationStatus }>(`/platforms/${platformId}/generate`),
  /** Owner only: approves a request awaiting approval - it is queued and starts. */
  approve: (platformId: string, generationId: string) =>
    apiClient.post<{ message: string; generationId: string }>(`/platforms/${platformId}/generations/${generationId}/approve`),
  /** Owner only: rejects a request awaiting approval - nothing ever runs. */
  reject: (platformId: string, generationId: string) =>
    apiClient.post<{ message: string }>(`/platforms/${platformId}/generations/${generationId}/reject`),
  list: (platformId: string) => apiClient.get<Generation[]>(`/platforms/${platformId}/generations`),
  getById: (platformId: string, generationId: string) =>
    apiClient.get<Generation>(`/platforms/${platformId}/generations/${generationId}`),
  cancel: (platformId: string, generationId: string) =>
    apiClient.post<{ message: string }>(`/platforms/${platformId}/generations/${generationId}/cancel`),

  // ---- Runtime control (start/stop/status/logs of the generated backend process) ----
  startRuntime: (platformId: string) =>
    apiClient.post<{ message: string; pid: number }>(`/platforms/${platformId}/runtime/start`),
  stopRuntime: (platformId: string) =>
    apiClient.post<{ message: string }>(`/platforms/${platformId}/runtime/stop`),
  getRuntimeStatus: (platformId: string) =>
    apiClient.get<RuntimeStatusResponse>(`/platforms/${platformId}/runtime/status`),
  getRuntimeLogs: (platformId: string, lines = 200) =>
    apiClient.get<{ logs: string }>(`/platforms/${platformId}/runtime/logs`, { lines }),

  // ---- API manifest (every REST route the generated backend exposes, and its data shapes) ----
  getApiManifest: (platformId: string) => apiClient.get<ApiManifest>(`/platforms/${platformId}/api-manifest`),
  exportApiManifest: (platformId: string, platformSlug: string) =>
    apiClient.download(`/platforms/${platformId}/api-manifest/export`, `${platformSlug}-api-manifest.json`),
};
