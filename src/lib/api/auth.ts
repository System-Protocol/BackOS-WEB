import { apiClient } from "./client";
import type { AuthTokens, RecoveryLoginResult } from "@/types";

export interface InvitationConsumeResult {
  qrCodeDataUrl: string;
  manualEntryKey: string;
  otpauthUri: string;
}

export interface MfaConfirmResult extends AuthTokens {
  recoveryCodes: string[];
}

export const authApi = {
  validateInvitationToken: (token: string) =>
    apiClient.post<{ valid: boolean; email: string }>(
      "/auth/invitation/validate-token",
      { token },
      { skipAuth: true },
    ),

  consumeInvitation: (token: string, code: string) =>
    apiClient.post<InvitationConsumeResult>(
      "/auth/invitation/consume",
      { token, code },
      { skipAuth: true },
    ),

  confirmMfa: (email: string, totpCode: string) =>
    apiClient.post<MfaConfirmResult>("/auth/mfa/confirm", { email, totpCode }, { skipAuth: true }),

  login: (loginIdentifier: string, totpCode: string) =>
    apiClient.post<AuthTokens>("/auth/login", { loginIdentifier, totpCode }, { skipAuth: true }),

  loginWithRecovery: (loginIdentifier: string, recoveryCode: string) =>
    apiClient.post<RecoveryLoginResult>("/auth/login/recovery", { loginIdentifier, recoveryCode }, { skipAuth: true }),

  logout: (refreshToken: string) => apiClient.post<{ message: string }>("/auth/logout", { refreshToken }),
};
