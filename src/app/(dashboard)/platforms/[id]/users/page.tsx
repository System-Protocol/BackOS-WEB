"use client";

import { useState } from "react";
import { platformServicesApi } from "@/lib/api";
import { generatedAdminApi } from "@/lib/api/generated-admin";
import { useApiData } from "@/lib/hooks/useApiData";
import { useGeneratedSession } from "@/lib/hooks/useGeneratedSession";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { GeneratedSessionPanel } from "@/components/records/GeneratedSessionPanel";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { formatDateTime } from "@/lib/utils/format";

/**
 * The generated backend's own accounts - INTERNAL (the platform's team: whoever can create,
 * edit and delete data) and EXTERNAL (the platform's visitors / customers: read-only end users
 * who signed up on the product itself). Neither is the same thing as a BackOS platform "Member"
 * (see `/platforms/[id]/members`): internal accounts are created and revoked AUTOMATICALLY by
 * BackOS from each member's platform role (owner, ADMIN, or a role with `data.*` permissions), so
 * this list is read-only - change someone's access by changing their role.
 *
 * Every route this page uses is internal-only on the generated backend, so the whole page sits
 * behind the same internal sign-in as the Data tabs (see `GeneratedSessionPanel`).
 */
export default function PlatformUsersPage() {
  const { platform } = usePlatformDetail();
  const session = useGeneratedSession(platform.slug);

  const { data: enabledServices } = useApiData(() => platformServicesApi.list(platform.id), [platform.id]);
  const authService = enabledServices?.find((s) => s.serviceKey === "auth-user");
  const externalUsersEnabled = authService?.config?.allowExternalUsers === true;

  const {
    data: internalAccounts,
    isLoading: loadingInternal,
    error: internalError,
  } = useApiData(
    () => (session ? generatedAdminApi.listInternalAccounts(platform.slug) : Promise.resolve(null)),
    [platform.slug, Boolean(session)],
  );

  const [externalPage, setExternalPage] = useState(1);
  const {
    data: externalPageData,
    isLoading: loadingExternal,
    error: externalError,
  } = useApiData(
    () => (session && externalUsersEnabled ? generatedAdminApi.listExternalAccounts(platform.slug, externalPage) : Promise.resolve(null)),
    [platform.slug, Boolean(session), externalUsersEnabled, externalPage],
  );

  if (!authService) {
    return (
      <Alert variant="info">
        Enable the &quot;Auth &amp; User&quot; service on this platform&apos;s Services tab to manage its accounts here.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <GeneratedSessionPanel
        platformSlug={platform.slug}
        description="Internal and external accounts are managed on this platform's own generated backend. Sign in with your BackOS username and current authenticator code to see and manage them."
      />

      <Card>
        <CardHeader>
          <CardTitle>Internal accounts</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="mb-3 text-xs text-text-muted">
            Team members who can create, edit and delete this platform&apos;s data. These accounts are managed
            automatically from each member&apos;s role: the owner, every ADMIN and every member whose role carries
            data permissions get one as soon as the role is assigned, and lose it when it is removed - no restart
            needed. Sign in with a BackOS username and the current authenticator code.
          </p>
          {!session ? (
            <p className="text-sm text-text-muted">Sign in above to see this list.</p>
          ) : loadingInternal ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : internalError ? (
            <Alert variant="error">{internalError}</Alert>
          ) : !internalAccounts || internalAccounts.length === 0 ? (
            <p className="text-sm text-text-muted">No internal account yet.</p>
          ) : (
            <Table>
              <Thead>
                <tr>
                  <Th>Username</Th>
                  <Th>Status</Th>
                  <Th>Created</Th>
                </tr>
              </Thead>
              <Tbody>
                {internalAccounts.map((account) => (
                  <Tr key={account.id}>
                    <Td className="font-medium text-text-primary">{account.username}</Td>
                    <Td>
                      <Badge tone={account.isActive ? "success" : "neutral"}>{account.isActive ? "Active" : "Revoked"}</Badge>
                    </Td>
                    <Td className="text-text-muted">{formatDateTime(account.createdAt)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>External accounts</CardTitle>
        </CardHeader>
        <CardBody>
          <p className="mb-3 text-xs text-text-muted">
            Visitors and customers who signed up on the platform itself. Read-only end users - they never have
            administration rights here, whatever their role in BackOS.
          </p>
          {!externalUsersEnabled ? (
            <p className="text-sm text-text-muted">
              External sign-up is not enabled on the &quot;Auth &amp; User&quot; service for this platform.
            </p>
          ) : !session ? (
            <p className="text-sm text-text-muted">Sign in above to see this list.</p>
          ) : loadingExternal ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : externalError ? (
            <Alert variant="error">{externalError}</Alert>
          ) : !externalPageData || externalPageData.items.length === 0 ? (
            <p className="text-sm text-text-muted">No external account yet.</p>
          ) : (
            <>
              <Table>
                <Thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Email</Th>
                    <Th>Status</Th>
                    <Th>Joined</Th>
                  </tr>
                </Thead>
                <Tbody>
                  {externalPageData.items.map((account) => (
                    <Tr key={account.id}>
                      <Td className="font-medium text-text-primary">
                        {account.firstName} {account.lastName}
                      </Td>
                      <Td className="text-text-muted">{account.email}</Td>
                      <Td>
                        <Badge tone={account.isActive ? "success" : "neutral"}>{account.isActive ? "Active" : "Disabled"}</Badge>
                      </Td>
                      <Td className="text-text-muted">{formatDateTime(account.createdAt)}</Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
              <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
                <span>
                  {externalPageData.total} total - page {externalPageData.page}
                </span>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" disabled={externalPage <= 1} onClick={() => setExternalPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={externalPage * externalPageData.limit >= externalPageData.total}
                    onClick={() => setExternalPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardBody>
      </Card>

    </div>
  );
}
