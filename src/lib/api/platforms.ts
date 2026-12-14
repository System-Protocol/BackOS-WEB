import { apiClient } from "./client";
import type { Platform, PlatformAccess, PlatformMember, PlatformPermissionItem, PlatformRole } from "@/types";

export const platformsApi = {
  list: (includeArchived = false) =>
    apiClient.get<Platform[]>("/platforms", { includeArchived: includeArchived || undefined }),
  getById: (id: string) => apiClient.get<Platform>(`/platforms/${id}`),
  create: (data: { name: string; description?: string; url?: string }) =>
    apiClient.post<Platform>("/platforms", data),
  update: (id: string, data: { name?: string; description?: string; url?: string }) =>
    apiClient.patch<Platform>(`/platforms/${id}`, data),
  archive: (id: string) => apiClient.delete<Platform>(`/platforms/${id}`),
  restore: (id: string) => apiClient.patch<Platform>(`/platforms/${id}/restore`),
  /**
   * Immediately and irreversibly deletes an already-archived platform, without waiting for its
   * 30-day retention window - see `PlatformsService.purge()`. The backend rejects this unless
   * the platform is already ARCHIVED (`archive()` first, always).
   */
  purge: (id: string) => apiClient.delete<{ message: string }>(`/platforms/${id}/permanent`),
  transferOwnership: (id: string, newOwnerId: string) =>
    apiClient.post<Platform>(`/platforms/${id}/transfer-ownership`, { newOwnerId }),

  listMembers: (platformId: string) => apiClient.get<PlatformMember[]>(`/platforms/${platformId}/members`),
  /** The caller's own effective access on this platform (owner / ADMIN / role / permission keys). */
  getMyAccess: (platformId: string) => apiClient.get<PlatformAccess>(`/platforms/${platformId}/my-access`),
  addMember: (platformId: string, userId: string, platformRoleId: string) =>
    apiClient.post<PlatformMember>(`/platforms/${platformId}/members`, { userId, platformRoleId }),
  updateMemberRole: (platformId: string, userId: string, platformRoleId: string) =>
    apiClient.patch<PlatformMember>(`/platforms/${platformId}/members/${userId}`, { platformRoleId }),
  removeMember: (platformId: string, userId: string) =>
    apiClient.delete<{ status: string }>(`/platforms/${platformId}/members/${userId}`),
  confirmMemberRemoval: (platformId: string, userId: string) =>
    apiClient.post<{ message: string }>(`/platforms/${platformId}/members/${userId}/confirm-removal`),
  cancelMemberRemoval: (platformId: string, userId: string) =>
    apiClient.post<PlatformMember>(`/platforms/${platformId}/members/${userId}/cancel-removal`),
};

export interface PlatformRolePayload {
  name: string;
  /** Platform permission keys - each must be one the caller holds themselves (server-enforced). */
  permissions: string[];
}

/** Platform-scoped roles: the system ADMIN role plus the custom roles an owner / ADMIN creates. */
export const platformRolesApi = {
  list: (platformId: string) => apiClient.get<PlatformRole[]>(`/platforms/${platformId}/roles`),
  /** Permission catalog, each entry flagged with whether the caller may grant it. */
  catalog: (platformId: string) => apiClient.get<PlatformPermissionItem[]>(`/platforms/${platformId}/roles/catalog`),
  create: (platformId: string, data: PlatformRolePayload) =>
    apiClient.post<PlatformRole>(`/platforms/${platformId}/roles`, data),
  update: (platformId: string, roleId: string, data: Partial<PlatformRolePayload>) =>
    apiClient.patch<PlatformRole>(`/platforms/${platformId}/roles/${roleId}`, data),
  remove: (platformId: string, roleId: string) =>
    apiClient.delete<{ message: string }>(`/platforms/${platformId}/roles/${roleId}`),
};
