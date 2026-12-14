"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { projectsApi, platformsApi, clientsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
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
import { formatDate } from "@/lib/utils/format";
import type { ProjectStatus } from "@/types";

const STATUS_TONE: Record<ProjectStatus, "neutral" | "accent" | "success" | "danger" | "warning"> = {
  PLANNED: "neutral",
  IN_PROGRESS: "accent",
  ON_HOLD: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

const STATUS_OPTIONS: ProjectStatus[] = ["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"];

export default function ProjectsPage() {
  // Pre-filled from the URL so a link such as `/projects?clientId=…` (from the dashboard's
  // correlation panels) lands already filtered, not just on the unfiltered list.
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "">("");
  const [platformId, setPlatformId] = useState(() => searchParams.get("platformId") ?? "");
  const [clientId, setClientId] = useState(() => searchParams.get("clientId") ?? "");

  const { data: platforms } = useApiData(() => platformsApi.list(), []);
  const { data: clientsPage } = useApiData(() => clientsApi.list({ limit: 200 }), []);
  const {
    data: projects,
    isLoading,
    error,
  } = useApiData(
    () => projectsApi.list({ status: status || undefined, platformId: platformId || undefined, clientId: clientId || undefined }),
    [status, platformId, clientId],
  );

  const platformNameById = useMemo(
    () => new Map((platforms ?? []).map((p) => [p.id, p.name])),
    [platforms],
  );
  const clientNameById = useMemo(
    () => new Map((clientsPage?.items ?? []).map((c) => [c.id, c.companyName || `${c.firstName} ${c.lastName}`])),
    [clientsPage],
  );

  const filtered = useMemo(() => {
    if (!projects) return [];
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q));
  }, [projects, query]);

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Product and feature ideas you're building and selling - optionally linked to a platform."
        action={
          <Link href="/projects/new">
            <Button size="sm">New project</Button>
          </Link>
        }
        search={<SearchInput value={query} onChange={setQuery} placeholder="Search by name or description…" />}
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus | "")} className="max-w-xs">
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </Select>
        <Select value={platformId} onChange={(e) => setPlatformId(e.target.value)} className="max-w-xs">
          <option value="">All platforms</option>
          {(platforms ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={clientId} onChange={(e) => setClientId(e.target.value)} className="max-w-xs">
          <option value="">All clients</option>
          {(clientsPage?.items ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.companyName || `${c.firstName} ${c.lastName}`}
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
      ) : !projects || projects.length === 0 ? (
        <EmptyState title="No projects yet" description="Create your first product or feature idea." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term or filter." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Platform</Th>
                <Th>Client</Th>
                <Th>Target end</Th>
                <Th>Priority</Th>
                <Th>Status</Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((project) => (
                <Tr key={project.id} clickable>
                  <Td>
                    <Link href={`/projects/${project.id}`} className="hover:text-accent">
                      {project.name}
                    </Link>
                  </Td>
                  <Td className="text-text-secondary">
                    {project.platformId ? platformNameById.get(project.platformId) ?? "—" : "—"}
                  </Td>
                  <Td className="text-text-secondary">
                    {project.clientId ? clientNameById.get(project.clientId) ?? "—" : "—"}
                  </Td>
                  <Td className="text-text-secondary">{formatDate(project.targetEndAt)}</Td>
                  <Td className="text-text-secondary">{project.priority}</Td>
                  <Td>
                    <Badge tone={STATUS_TONE[project.status]}>{project.status.replace("_", " ")}</Badge>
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
