"use client";

import { useMemo, useState } from "react";
import { permissionsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

function PermissionsPageContent() {
  const { data: permissions, isLoading, error } = useApiData(() => permissionsApi.list(), []);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const list = permissions ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((perm) => [perm.key, perm.description ?? ""].join(" ").toLowerCase().includes(q));
  }, [permissions, query]);

  return (
    <div>
      <PageHeader
        title="Permissions"
        description="Read-only catalog, synced automatically from the backend code."
        search={
          permissions && permissions.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search permissions…" />
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : filtered.length === 0 ? (
        <EmptyState title={query ? "No matches" : "No permissions registered"} />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Key</Th>
                <Th>Description</Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((perm) => (
                <Tr key={perm.id}>
                  <Td className="font-mono text-xs text-accent">{perm.key}</Td>
                  <Td className="text-text-secondary">{perm.description ?? "—"}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

export default function PermissionsPage() {
  return (
    <RequirePermission any={[PERMISSIONS.PERMISSIONS_READ]}>
      <PermissionsPageContent />
    </RequirePermission>
  );
}
