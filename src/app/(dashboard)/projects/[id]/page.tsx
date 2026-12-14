"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { projectsApi, platformsApi, usersApi, clientsApi } from "@/lib/api";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FileDropzone } from "@/components/files/FileDropzone";
import { formatDateTime } from "@/lib/utils/format";
import type { ProjectStatus, ClientContract } from "@/types";

const STATUS_OPTIONS: ProjectStatus[] = ["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"];
const STATUS_TONE: Record<ProjectStatus, "neutral" | "accent" | "success" | "danger" | "warning"> = {
  PLANNED: "neutral",
  IN_PROGRESS: "accent",
  ON_HOLD: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
};

// Date inputs need `YYYY-MM-DD`; the API returns full ISO datetimes.
function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const { data: project, isLoading, error, refetch } = useApiData(() => projectsApi.getById(id), [id]);
  const { data: platforms } = useApiData(() => platformsApi.list(), []);
  const { data: users } = useApiData(() => usersApi.list(), []);
  const { data: clientsPage } = useApiData(() => clientsApi.list({ limit: 200 }), []);
  const clients = clientsPage?.items ?? [];

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("PLANNED");
  const [platformId, setPlatformId] = useState("");
  const [clientId, setClientId] = useState("");
  const [contractId, setContractId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [targetEndAt, setTargetEndAt] = useState("");
  const [priority, setPriority] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!project) return;
    setName(project.name);
    setDescription(project.description ?? "");
    setStatus(project.status);
    setPlatformId(project.platformId ?? "");
    setClientId(project.clientId ?? "");
    setContractId(project.contractId ?? "");
    setManagerId(project.managerId ?? "");
    setStartAt(toDateInputValue(project.startAt));
    setTargetEndAt(toDateInputValue(project.targetEndAt));
    setPriority(project.priority);
  }, [project]);

  // The contract picker only ever offers contracts belonging to the currently-selected client -
  // mirrors `ProjectsService.assertClientContractConsistency()` on the backend, which rejects a
  // contract that doesn't belong to the project's client. `clientsApi.list()` (used above for the
  // client dropdown) only ever returns a `_count.contracts`, never the contracts themselves - only
  // `clientsApi.getById()` includes them - so they're fetched separately whenever the selected
  // client changes.
  const [availableContracts, setAvailableContracts] = useState<ClientContract[]>([]);
  const [isLoadingContracts, setIsLoadingContracts] = useState(false);

  useEffect(() => {
    if (!clientId) {
      setAvailableContracts([]);
      return;
    }
    let cancelled = false;
    setIsLoadingContracts(true);
    clientsApi
      .getById(clientId)
      .then((client) => {
        if (cancelled) return;
        const contracts = client.contracts ?? [];
        setAvailableContracts(contracts);
        // The project's existing contract may no longer belong to the (newly) selected client -
        // never leave a contract/client pairing the backend would reject.
        setContractId((current) => (contracts.some((c) => c.id === current) ? current : ""));
      })
      .catch(() => {
        if (!cancelled) setAvailableContracts([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingContracts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const handleClientChange = (newClientId: string) => {
    setClientId(newClientId);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await projectsApi.update(id, {
        name,
        description,
        status,
        platformId: platformId || null,
        clientId: clientId || null,
        contractId: contractId || null,
        managerId: managerId || null,
        startAt: startAt || undefined,
        targetEndAt: targetEndAt || undefined,
        priority,
      });
      await refetch();
      toast.push("Project updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await projectsApi.remove(id);
      toast.push("Project deleted.", "success");
      router.push("/projects");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !project) return <Alert variant="error">{error ?? "Project not found."}</Alert>;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        backHref="/projects"
        backLabel="Back to projects"
        title={project.name}
        description={project.platformId ? "Linked to a platform" : "Not linked to a platform yet"}
        action={<Badge tone={STATUS_TONE[project.status]}>{project.status.replace("_", " ")}</Badge>}
      />

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ")}
                  </option>
                ))}
              </Select>
              <Input
                label="Priority (0–10)"
                type="number"
                min={0}
                max={10}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
              />
            </div>

            <Select label="Target platform" value={platformId} onChange={(e) => setPlatformId(e.target.value)}>
              <option value="">None</option>
              {(platforms ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Client" value={clientId} onChange={(e) => handleClientChange(e.target.value)}>
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || `${c.firstName} ${c.lastName}`}
                  </option>
                ))}
              </Select>
              <Select
                label="Contract"
                value={contractId}
                onChange={(e) => setContractId(e.target.value)}
                disabled={!clientId || isLoadingContracts || availableContracts.length === 0}
              >
                <option value="">None</option>
                {availableContracts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.contractNumber})
                  </option>
                ))}
              </Select>
            </div>
            {clientId && isLoadingContracts && <p className="-mt-2 text-xs text-text-muted">Loading contracts…</p>}
            {clientId && !isLoadingContracts && availableContracts.length === 0 && (
              <p className="-mt-2 text-xs text-text-muted">This client has no contracts yet.</p>
            )}

            <Select label="Manager" value={managerId} onChange={(e) => setManagerId(e.target.value)}>
              <option value="">Unassigned</option>
              {(users ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Start date" type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              <Input label="Target end date" type="date" value={targetEndAt} onChange={(e) => setTargetEndAt(e.target.value)} />
            </div>

            {project.completedAt && (
              <p className="text-xs text-text-muted">Completed {formatDateTime(project.completedAt)}</p>
            )}

            <div className="flex items-center justify-between pt-2 text-xs text-text-muted">
              <span>Created {formatDateTime(project.createdAt)}</span>
              <Button type="submit" size="sm" isLoading={isSaving}>
                Save changes
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Files</CardTitle>
        </CardHeader>
        <CardBody>
          <FileDropzone
            projectId={id}
            existingFiles={project.files ?? []}
            onUploaded={() => refetch()}
            onDeleted={() => refetch()}
          />
        </CardBody>
      </Card>

      <Card className="border-red-900/50">
        <CardHeader>
          <CardTitle className="text-red-300">Danger zone</CardTitle>
        </CardHeader>
        <CardBody className="flex items-center justify-between gap-4">
          <p className="text-sm text-text-muted">Permanently delete this project and its attached files.</p>
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
            Delete
          </Button>
        </CardBody>
      </Card>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete this project?"
        description="This permanently removes the project and its attached files. This can't be undone."
        confirmLabel="Delete"
        danger
        isLoading={isDeleting}
      />
    </div>
  );
}
