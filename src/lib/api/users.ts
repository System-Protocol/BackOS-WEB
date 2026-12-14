import { apiClient } from "./client";
import type {
  Platform,
  RetentionAction,
  StatusChangeReason,
  User,
  UserProfileDetails,
  UserStatusAudit,
} from "@/types";

export interface UserPlatformLink {
  platform: Pick<Platform, "id" | "name" | "slug" | "status">;
  /** "OWNER", "ADMIN" (the system role) or the name of a custom platform role (e.g. "Data Operator"). */
  role: string;
  /** True only for the system ADMIN role; absent for the platform owner. */
  isSystemRole?: boolean;
}

export interface CreateUserPayload {
  workEmail: string;
  personalEmail: string;
  firstName: string;
  lastName: string;
  username?: string;
}

export interface AdminUpdateUserPayload {
  workEmail?: string;
  personalEmail?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  company?: string;
  jobTitle?: string;
}

/** Body for `updateMe` - deliberately narrow (see the note on `usersApi.updateMe` below). */
export interface UpdateMePayload {
  personalEmail?: string;
}

export interface ChangeUserStatusPayload {
  reason: StatusChangeReason;
  comment?: string;
}

export const usersApi = {
  getMe: () => apiClient.get<User>("/users/me"),

  /**
   * NOTE: the backend's `PATCH /users/me` is documented as "update basic user credentials
   * (e.g. personal email)", but its DTO is (as of this writing) the full extended-profile DTO
   * type - only `personalEmail` actually maps onto the `User` model the route updates.
   * Deliberately restricted to that one field here to avoid a Prisma error from sending fields
   * (bio, phone, ...) that belong to the separate profile-details resource - use
   * `updateMyProfileDetails` for those instead.
   */
  updateMe: (data: UpdateMePayload) => apiClient.patch<User>("/users/me", data),

  exportMe: () => apiClient.get<Record<string, unknown>>("/users/me/export"),

  /**
   * Permanently deletes the caller's own account. Requires a FRESH 6-digit TOTP code (step-up
   * re-authentication) - not the code used to sign in, a newly generated one - see the backend's
   * `AuthService.verifyStepUpTotp()`.
   */
  deleteMe: (totpCode: string) => apiClient.delete<{ message: string }>("/users/me", { totpCode }),

  getMyProfileDetails: () => apiClient.get<UserProfileDetails | null>("/users/me/profile-details"),
  updateMyProfileDetails: (data: Partial<UserProfileDetails>) =>
    apiClient.patch<UserProfileDetails>("/users/me/profile-details", data),

  /**
   * Uploads (or replaces) the current user's profile photo. `file` is expected to already be
   * cropped client-side (see `AvatarCropModal`) - a square-ish PNG/JPEG/WEBP under 3 MB.
   */
  uploadMyAvatar: (file: Blob) => {
    const formData = new FormData();
    formData.append("file", file, "avatar.png");
    return apiClient.upload<{ avatarUrl: string }>("/users/me/avatar", formData);
  },

  /**
   * Fetches a user's avatar image as a Blob (needs the Bearer token - see `apiClient.fetchBlob`).
   * `null` when that user has never uploaded one.
   */
  getAvatarBlob: (userId: string) => apiClient.fetchBlob(`/users/${userId}/avatar`),

  /** Every platform the target user owns or belongs to, with their role on each. */
  getPlatforms: (id: string) => apiClient.get<UserPlatformLink[]>(`/users/${id}/platforms`),

  list: () => apiClient.get<User[]>("/users"),
  getById: (id: string) => apiClient.get<User>(`/users/${id}`),
  create: (data: CreateUserPayload) => apiClient.post<User>("/users", data),
  resendInvitation: (id: string) => apiClient.post<{ message: string }>(`/users/${id}/resend-invitation`),
  update: (id: string, data: AdminUpdateUserPayload) => apiClient.patch<User>(`/users/${id}`, data),

  /** Suspends/deactivates a target account. `reason` is required for the compliance audit trail. */
  deactivate: (id: string, data: ChangeUserStatusPayload) => apiClient.patch<User>(`/users/${id}/deactivate`, data),

  /** Reactivates a suspended target account. `reason` is required for the compliance audit trail. */
  activate: (id: string, data: ChangeUserStatusPayload) => apiClient.patch<User>(`/users/${id}/activate`, data),

  /** Transitions a SUSPENDED user to DISABLED, once the retention grace period has elapsed. */
  disable: (id: string) => apiClient.patch<User>(`/users/${id}/disable`),

  /** Processes a DISABLED account: either anonymize its PII or hard-delete the record. */
  processDisabled: (id: string, action: RetentionAction) =>
    apiClient.post<{ message: string }>(`/users/${id}/process-disabled`, { action }),

  /** Status-change history and cumulative suspension metrics for a target user. */
  getStatusAudit: (id: string) => apiClient.get<UserStatusAudit>(`/users/${id}/status-audit`),

  hardDelete: (id: string) => apiClient.delete<{ message: string }>(`/users/${id}`),
  /**
   * GDPR export of someone else's personal data. Allowed for the user themselves (`exportMe`), a
   * BackOS-wide `users.export` holder, or the owner / an ADMIN of a platform the person belongs to.
   */
  exportById: (id: string) => apiClient.get<Record<string, unknown>>(`/users/${id}/export`),

  assignRole: (userId: string, roleId: string) => apiClient.post<unknown>(`/users/${userId}/roles`, { roleId }),
  removeRole: (userId: string, roleId: string) => apiClient.delete<unknown>(`/users/${userId}/roles/${roleId}`),
};
