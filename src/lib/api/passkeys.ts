import { apiClient } from "./client";
import type { AuthTokens, Passkey, PasskeyList } from "@/types";

/** `options` is the exact JSON to hand to `navigator.credentials.create/get` (see `lib/auth/webauthn.ts`). */
export interface PasskeyCeremony {
  challengeId: string;
  options: unknown;
}

/**
 * Mirrors `PasskeysController` (and `PasskeysAdminController`) on the backend.
 * Registration and revocation are protected by a step-up: `apiClient` pauses the call on the
 * confirmation dialog (authenticator code, or passkey once the account owns one) and retries.
 */
export const passkeysApi = {
  // Sign-in (public, no identifier: the passkey itself says who you are)
  loginOptions: () => apiClient.post<PasskeyCeremony>("/auth/passkeys/login/options", undefined, { skipAuth: true }),
  loginVerify: (challengeId: string, response: unknown) =>
    apiClient.post<AuthTokens>("/auth/passkeys/login/verify", { challengeId, response }, { skipAuth: true }),

  // Registration (step-up)
  registerOptions: () => apiClient.post<PasskeyCeremony>("/auth/passkeys/register/options"),
  registerVerify: (challengeId: string, response: unknown, name: string) =>
    apiClient.post<Passkey>("/auth/passkeys/register/verify", { challengeId, response, name }),

  // Step-up by passkey: an assertion is exchanged for a single-use token (60 s) sent as X-Step-Up-Token
  stepUpOptions: () => apiClient.post<PasskeyCeremony>("/auth/passkeys/step-up/options"),
  stepUpVerify: (challengeId: string, response: unknown) =>
    apiClient.post<{ stepUpToken: string; expiresInSeconds: number }>("/auth/passkeys/step-up/verify", {
      challengeId,
      response,
    }),

  // Management
  list: () => apiClient.get<PasskeyList>("/auth/passkeys"),
  revoke: (id: string) => apiClient.delete<{ revoked: boolean }>(`/auth/passkeys/${id}`),

  /** Lost-device recovery by an administrator (permission users.manage-roles + step-up). */
  resetForUser: (userId: string) => apiClient.delete<{ revoked: number }>(`/users/${userId}/passkeys`),
};
