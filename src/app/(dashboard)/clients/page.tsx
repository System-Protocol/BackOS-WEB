"use client";

import { useState } from "react";
import Link from "next/link";
import { clientsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useAuth } from "@/lib/auth/AuthContext";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ClientStatus } from "@/types";

const STATUS_TONE: Record<ClientStatus, "neutral" | "accent" | "success" | "danger" | "warning"> = {
  PROSPECT: "neutral",
  ONBOARDING: "accent",
  ACTIVE: "success",
  SUSPENDED: "warning",
  TERMINATED: "danger",
  ARCHIVED: "neutral",
};

const STATUS_OPTIONS: ClientStatus[] = ["PROSPECT", "ONBOARDING", "ACTIVE", "SUSPENDED", "TERMINATED", "ARCHIVED"];

function ClientsPageContent() {
  const { hasPermission } = useAuth();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ClientStatus | "">("");
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useApiData(
    () => clientsApi.list({ page, limit: 20, status: status || undefined }),
    [page, status],
  );

  // Search is applied client-side, on top of the server-side status/page filtering above -
  // the backend doesn't offer a free-text search endpoint, so this only searches the current page.
  const filtered = (data?.items ?? []).filter((client) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [client.firstName, client.lastName, client.email, client.companyName ?? ""].join(" ").toLowerCase().includes(q);
  });

  return (
    <div>
      <PageHeader
        title="Clients"
        description="People and companies you deliver work for - profiles, contracts, and testimonials."
        action={
          hasPermission(PERMISSIONS.CLIENT_CREATE) ? (
            <Link href="/clients/new">
              <Button size="sm">New client</Button>
            </Link>
          ) : undefined
        }
        search={<SearchInput value={query} onChange={setQuery} placeholder="Search by name, company, email…" />}
      />

      <div className="mb-4 max-w-xs">
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ClientStatus | "");
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No clients yet" description="Add your first client to start tracking contracts and testimonials." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term or status filter." />
      ) : (
        <>
          <Card>
            <Table>
              <Thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Company</Th>
                  <Th>Email</Th>
                  <Th>Platform</Th>
                  <Th>Contracts</Th>
                  <Th>Status</Th>
                </tr>
              </Thead>
              <Tbody>
                {filtered.map((client) => (
                  <Tr key={client.id} clickable>
                    <Td>
                      <Link href={`/clients/${client.id}`} className="hover:text-accent">
                        {client.firstName} {client.lastName}
                      </Link>
                      {client.isTestimonialPublic && (
                        <Badge tone="success" className="ml-2">
                          ★ Public testimonial
                        </Badge>
                      )}
                    </Td>
                    <Td className="text-text-secondary">{client.companyName ?? "—"}</Td>
                    <Td className="font-mono text-xs text-text-secondary">{client.email}</Td>
                    <Td className="text-text-secondary">{client.platform?.name ?? "—"}</Td>
                    <Td className="text-text-secondary">{client._count?.contracts ?? 0}</Td>
                    <Td>
                      <Badge tone={STATUS_TONE[client.status]}>{client.status}</Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Card>

          {data.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-text-muted">
              <span>
                Page {data.page} of {data.totalPages} — {data.total} client{data.total === 1 ? "" : "s"} total
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ClientsPage() {
  return (
    <RequirePermission any={[PERMISSIONS.CLIENT_READ]}>
      <ClientsPageContent />
    </RequirePermission>
  );
}
