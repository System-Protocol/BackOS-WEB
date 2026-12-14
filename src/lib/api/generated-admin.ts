import { request, buildGatewayUrl } from "./generated-records";

/**
 * Administration of a generated backend's own accounts - INTERNAL (the platform's team, who can
 * create/edit/delete data) and EXTERNAL (the platform's visitors / customers, read-only
 * end users). Talks directly to the generated backend through the gateway, exactly like
 * `generated-records.ts`, and needs the same internal session (see `GeneratedSessionPanel`) since
 * every one of these routes is internal-only on the generated backend.
 *
 * Distinct from BackOS's own `platformsApi`/`usersApi`: these accounts live in the GENERATED
 * backend's own database, not in BackOS. Internal accounts are NOT created or revoked by hand:
 * BackOS keeps them in sync with each member's platform role (owner, ADMIN, and any role that
 * carries a `data.*` permission), immediately and without a restart - so this API is read-only
 * for internal accounts.
 */

export interface InternalAccount {
  id: string;
  username: string;
  isActive: boolean;
  createdAt: string;
}

export interface ExternalAccount {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: string;
}

export interface ExternalAccountsPage {
  items: ExternalAccount[];
  total: number;
  page: number;
  limit: number;
}

export const generatedAdminApi = {
  listInternalAccounts: (platformSlug: string) =>
    request<InternalAccount[]>(platformSlug, buildGatewayUrl(platformSlug, "/auth/internal/accounts"), { method: "GET" }),

  /** Paginated, most recent first. Only meaningful when the platform's external sign-up is enabled. */
  listExternalAccounts: (platformSlug: string, page = 1, limit = 25) =>
    request<ExternalAccountsPage>(
      platformSlug,
      buildGatewayUrl(platformSlug, "/users/external", { page: String(page), limit: String(limit) }),
      { method: "GET" },
    ),
};
