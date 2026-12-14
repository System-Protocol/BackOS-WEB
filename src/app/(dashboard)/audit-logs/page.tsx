"use client";

import { useMemo, useState } from "react";
import { auditApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDateTime } from "@/lib/utils/format";

const ACTION_TONE: Record<string, "success" | "danger" | "neutral"> = {
  "login.success": "success",
  "login.failed": "danger",
  "login.recovery_success": "success",
  "login.recovery_failed": "danger",
  "mfa.activated": "success",
  "mfa.confirm_failed": "danger",
};

function AuditLogsPageContent() {
  const { data: logs, isLoading, error } = useApiData(() => auditApi.list(200), []);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const list = logs ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((log) =>
      [log.action, log.user?.workEmail ?? "", log.ipAddress ?? ""].join(" ").toLowerCase().includes(q),
    );
  }, [logs, query]);

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Sensitive account and security events across the system."
        search={
          logs && logs.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search by action, user, IP…" />
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !logs || logs.length === 0 ? (
        <EmptyState title="No events recorded yet" />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Action</Th>
                <Th>User</Th>
                <Th>IP address</Th>
                <Th>When</Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((log) => (
                <Tr key={log.id}>
                  <Td>
                    <Badge tone={ACTION_TONE[log.action] ?? "neutral"}>{log.action}</Badge>
                  </Td>
                  <Td className="font-mono text-xs text-text-secondary">{log.user?.workEmail ?? "—"}</Td>
                  <Td className="font-mono text-xs text-text-muted">{log.ipAddress ?? "—"}</Td>
                  <Td className="text-text-muted">{formatDateTime(log.createdAt)}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <RequirePermission any={[PERMISSIONS.AUDIT_READ]}>
      <AuditLogsPageContent />
    </RequirePermission>
  );
}
