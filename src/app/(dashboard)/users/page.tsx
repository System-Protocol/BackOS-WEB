"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usersApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useAuth } from "@/lib/auth/AuthContext";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge, UserStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

function UsersPageContent() {
  const { hasPermission } = useAuth();
  const { data: users, isLoading, error } = useApiData(() => usersApi.list(), []);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!users) return [];
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      [user.firstName, user.lastName, user.username, user.workEmail, ...user.userRoles.map((ur) => ur.role.name)]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [users, query]);

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage the people who have access to your system."
        action={
          hasPermission(PERMISSIONS.USERS_CREATE) ? (
            <Link href="/users/new">
              <Button size="sm">Invite user</Button>
            </Link>
          ) : undefined
        }
        search={
          users && users.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search by name, email, role…" />
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !users || users.length === 0 ? (
        <EmptyState title="No users yet" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Work email</Th>
                <Th>Roles</Th>
                <Th>Status</Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((user) => (
                <Tr key={user.id} clickable>
                  <Td>
                    <Link href={`/users/${user.id}`} className="hover:text-accent">
                      {user.firstName} {user.lastName}
                    </Link>
                    <p className="font-mono text-xs text-text-muted">@{user.username}</p>
                  </Td>
                  <Td className="font-mono text-xs text-text-secondary">{user.workEmail}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {user.userRoles.map((ur) => (
                        <Badge key={ur.role.id} tone="accent">
                          {ur.role.name}
                        </Badge>
                      ))}
                    </div>
                  </Td>
                  <Td>
                    <UserStatusBadge status={user.status} />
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

export default function UsersPage() {
  return (
    <RequirePermission any={[PERMISSIONS.USERS_READ]}>
      <UsersPageContent />
    </RequirePermission>
  );
}
