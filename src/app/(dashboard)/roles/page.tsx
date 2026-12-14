"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { rolesApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useAuth } from "@/lib/auth/AuthContext";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

function RolesPageContent() {
  const { hasPermission } = useAuth();
  const { data: roles, isLoading, error } = useApiData(() => rolesApi.list(), []);
  const [query, setQuery] = useState("");

  const sorted = useMemo(() => (roles ?? []).slice().sort((a, b) => a.level - b.level), [roles]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((role) => [role.name, role.description ?? ""].join(" ").toLowerCase().includes(q));
  }, [sorted, query]);

  return (
    <div>
      <PageHeader
        title="Roles"
        description="System-wide roles (RBAC) and the permissions they grant."
        action={
          hasPermission(PERMISSIONS.ROLES_CREATE) ? (
            <Link href="/roles/new">
              <Button size="sm">New role</Button>
            </Link>
          ) : undefined
        }
        search={
          sorted.length > 0 ? <SearchInput value={query} onChange={setQuery} placeholder="Search roles…" /> : undefined
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : filtered.length === 0 ? (
        <EmptyState title={query ? "No matches" : "No roles yet"} />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Level</Th>
                <Th>Permissions</Th>
                <Th>Type</Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((role) => (
                <Tr key={role.id} clickable>
                  <Td>
                    <Link href={`/roles/${role.id}`} className="font-medium hover:text-accent">
                      {role.name}
                    </Link>
                    {role.description && <p className="text-xs text-text-muted">{role.description}</p>}
                  </Td>
                  <Td className="font-mono text-text-secondary">{role.level}</Td>
                  <Td className="text-text-secondary">{role.rolePermissions.length}</Td>
                  <Td>
                    <Badge tone={role.isSystem ? "warning" : "neutral"}>{role.isSystem ? "System" : "Custom"}</Badge>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

export default function RolesPage() {
  return (
    <RequirePermission any={[PERMISSIONS.ROLES_READ]}>
      <RolesPageContent />
    </RequirePermission>
  );
}
