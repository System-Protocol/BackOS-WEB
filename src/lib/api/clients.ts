import { apiClient } from "./client";
import type { Client, ClientContract, ClientStatus, ClientType, ContractStatus, PaginatedResult } from "@/types";

/**
 * Centralizes every HTTP call this frontend makes to the backend's `/clients` and `/contracts`
 * resources (client profiles, their contracts, and the token-based testimonial flow), so pages
 * never build these URLs by hand. Mirrors `ClientsController`/`ContractsController` on the
 * backend one-to-one.
 */

export interface ClientPayload {
  type?: ClientType;
  companyName?: string;
  vatNumber?: string;
  registrationNumber?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  streetAddress?: string;
  city?: string;
  postalCode?: string;
  country?: string;
  // ARCHIVED is intentionally excluded here at the type level - the backend rejects it on
  // create/update with a 400 ("use DELETE /clients/:id to archive this client instead"), see
  // ClientsService.create()/update().
  status?: Exclude<ClientStatus, "ARCHIVED">;
  notes?: string;
  platformId?: string;
  customServiceScope?: string;
}

export interface ContractPayload {
  title: string;
  description?: string;
  contractNumber: string;
  billingAmount?: number;
  currency?: string;
  serviceKey?: string;
  signedAt?: string;
  startedAt?: string;
  expiresAt?: string;
  // Same reasoning as ClientPayload.status above - archiving only ever goes through
  // contractsApi.archive(). `documentUrl` no longer exists on the backend either: attach real,
  // validated files via filesApi.upload(file, { contractId }) instead of a free-text URL.
  status?: Exclude<ContractStatus, "ARCHIVED">;
}

export const clientsApi = {
  list: (params: { page?: number; limit?: number; status?: ClientStatus; includeArchived?: boolean } = {}) =>
    apiClient.get<PaginatedResult<Client>>("/clients", params),

  listByPlatform: (platformId: string, page = 1, limit = 20, includeArchived = false) =>
    apiClient.get<{ platformId: string; totalClients: number; page: number; limit: number; totalPages: number; items: Client[] }>(
      `/clients/platform/${platformId}`,
      { page, limit, includeArchived },
    ),

  getById: (id: string) => apiClient.get<Client>(`/clients/${id}`),

  create: (data: ClientPayload) => apiClient.post<Client>("/clients", data),

  update: (id: string, data: Partial<ClientPayload>) => apiClient.patch<Client>(`/clients/${id}`, data),

  /**
   * Archives a client (soft delete): starts a 30-day (configurable) permanent-deletion
   * countdown, along with every one of its contracts once it expires. Reversible via
   * `restore()`.
   */
  archive: (id: string) => apiClient.delete<Client>(`/clients/${id}`),

  /** Restores an archived client and cancels its pending deletion. */
  restore: (id: string) => apiClient.patch<Client>(`/clients/${id}/restore`),

  /**
   * Immediately and irreversibly deletes an already-archived client, its contracts, and their
   * files, without waiting for the retention window. The backend rejects this unless the
   * client is already ARCHIVED (`archive()` first, always).
   */
  purge: (id: string) => apiClient.delete<{ message: string }>(`/clients/${id}/permanent`),

  // ---- Testimonials ----
  generateTestimonialInvite: (id: string) =>
    apiClient.post<{ testimonialToken: string; expiresAt: string }>(`/clients/${id}/testimonial-invite`),
  toggleTestimonialVisibility: (id: string, isPublic: boolean) =>
    apiClient.patch<Client>(`/clients/${id}/testimonial/toggle-visibility`, { isPublic }),

  // ---- Contracts (creation only - everything else about a specific contract lives on
  // contractsApi below, mirroring ContractsController being a separate controller on the
  // backend from ClientsController) ----
  addContract: (clientId: string, data: ContractPayload) =>
    apiClient.post<ClientContract>(`/clients/${clientId}/contracts`, data),
};

/**
 * Everything about a single, already-created contract, addressed by its own ID rather than
 * through its client - mirrors `ContractsController` (`/contracts/:id`) on the backend.
 */
export const contractsApi = {
  getById: (id: string) => apiClient.get<ClientContract>(`/contracts/${id}`),

  update: (id: string, data: Partial<ContractPayload>) => apiClient.patch<ClientContract>(`/contracts/${id}`, data),

  /**
   * Archives a contract (soft delete): starts its own 30-day (configurable) permanent-deletion
   * countdown, independently of its client's own archive state. Reversible via `restore()`.
   */
  archive: (id: string) => apiClient.delete<ClientContract>(`/contracts/${id}`),

  /** Restores an archived contract and cancels its pending deletion. */
  restore: (id: string) => apiClient.patch<ClientContract>(`/contracts/${id}/restore`),

  /**
   * Immediately and irreversibly deletes an already-archived contract and its files, without
   * waiting for the retention window. The backend rejects this unless the contract is already
   * ARCHIVED.
   */
  purge: (id: string) => apiClient.delete<{ message: string }>(`/contracts/${id}/permanent`),
};

export interface PublicTestimonial {
  id: string;
  firstName: string;
  lastName: string;
  companyName: string | null;
  testimonialText: string;
  testimonialRating: number;
}

export interface SubmitTestimonialPayload {
  testimonialText: string;
  testimonialRating: number;
  isTestimonialPublic?: boolean;
}

/**
 * Public (unauthenticated) testimonial routes - `@Public()` on the backend, meant for anonymous
 * website visitors and clients following a one-time emailed invite link. Never sends an
 * Authorization header (there is no session to attach), matching `skipAuth: true` on
 * `apiClient`.
 */
export const publicTestimonialsApi = {
  list: () => apiClient.get<PublicTestimonial[]>("/clients/public/testimonials"),

  /** `token` is the single-use token from the client's invite email/link. */
  submitByToken: (token: string, data: SubmitTestimonialPayload) =>
    apiClient.post<{ message: string }>("/clients/public/submit-testimonial", data, {
      skipAuth: true,
      query: { token },
    }),
};
