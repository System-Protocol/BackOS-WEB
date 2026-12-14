import { apiClient } from "./client";
import type { Role, Permission, AuditLog } from "@/types";

export const rolesApi = {
  list: () => apiClient.get<Role[]>("/roles"),
  getById: (id: string) => apiClient.get<Role>(`/roles/${id}`),
  create: (data: { name: string; description?: string; level: number; permissionKeys: string[] }) =>
    apiClient.post<Role>("/roles", data),
  update: (id: string, data: { name?: string; description?: string }) =>
    apiClient.patch<Role>(`/roles/${id}`, data),
  replacePermissions: (id: string, permissionKeys: string[]) =>
    apiClient.put<Role>(`/roles/${id}/permissions`, { permissionKeys }),
  delete: (id: string) => apiClient.delete<{ message: string }>(`/roles/${id}`),
};

export const permissionsApi = {
  list: () => apiClient.get<Permission[]>("/permissions"),
};

export const auditApi = {
  list: (limit = 100) => apiClient.get<AuditLog[]>("/audit-logs", { limit }),
};
