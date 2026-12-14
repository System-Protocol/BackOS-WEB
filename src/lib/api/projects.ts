import { apiClient } from "./client";
import type { Project, ProjectStatus } from "@/types";

/** Centralizes every HTTP call to `/projects`. Mirrors `ProjectsController` on the backend. */

export interface ProjectPayload {
  name: string;
  description?: string;
  status?: ProjectStatus;
  platformId?: string | null;
  /** See `ProjectsService.assertClientContractConsistency()` on the backend. */
  clientId?: string | null;
  contractId?: string | null;
  managerId?: string | null;
  startAt?: string;
  targetEndAt?: string;
  priority?: number;
}

export const projectsApi = {
  list: (filters: { platformId?: string; clientId?: string; status?: ProjectStatus } = {}) =>
    apiClient.get<Project[]>("/projects", filters),
  getById: (id: string) => apiClient.get<Project>(`/projects/${id}`),
  create: (data: ProjectPayload) => apiClient.post<Project>("/projects", data),
  update: (id: string, data: Partial<ProjectPayload>) => apiClient.patch<Project>(`/projects/${id}`, data),
  remove: (id: string) => apiClient.delete<{ message: string }>(`/projects/${id}`),
};
