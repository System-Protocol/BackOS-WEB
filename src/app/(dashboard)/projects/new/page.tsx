"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { projectsApi, platformsApi, usersApi, clientsApi } from "@/lib/api";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import type { ClientContract } from "@/types";
import { useToast } from "@/lib/toast/ToastContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

export default function NewProjectPage() {
  const router = useRouter();
  const toast = useToast();
  const { data: platforms } = useApiData(() => platformsApi.list(), []);
  const { data: users } = useApiData(() => usersApi.list(), []);
  const { data: clientsPage } = useApiData(() => clientsApi.list({ limit: 200 }), []);
  const clients = clientsPage?.items ?? [];

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [platformId, setPlatformId] = useState("");
  const [clientId, setClientId] = useState("");
  const [contractId, setContractId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [targetEndAt, setTargetEndAt] = useState("");
  const [priority, setPriority] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Only offer contracts belonging to the selected client - mirrors
  // ProjectsService.assertClientContractConsistency() on the backend. `clientsApi.list()` (used
  // above for the dropdown) only ever returns a `_count.contracts`, never the contracts
  // themselves - so they're fetched separately, per selected client, via `getById`.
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
        if (!cancelled) setAvailableContracts(client.contracts ?? []);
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
    setContractId("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const project = await projectsApi.create({
        name,
        description: description || undefined,
        platformId: platformId || undefined,
        clientId: clientId || undefined,
        contractId: contractId || undefined,
        managerId: managerId || undefined,
        startAt: startAt || undefined,
        targetEndAt: targetEndAt || undefined,
        priority,
      });
      toast.push("Project created.", "success");
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl">
      <PageHeader
        backHref="/projects"
        title="New project"
        description="A product or feature idea you intend to build and sell. You become the manager unless you pick someone else below."
      />

      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}

      <Card>
        <CardBody>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Online course platform" autoFocus />
            <Textarea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />

            <Select label="Target platform (optional)" value={platformId} onChange={(e) => setPlatformId(e.target.value)}>
              <option value="">None yet</option>
              {(platforms ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Client (optional)" value={clientId} onChange={(e) => handleClientChange(e.target.value)}>
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || `${c.firstName} ${c.lastName}`}
                  </option>
                ))}
              </Select>
              <Select
                label="Contract (optional)"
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

            <Select label="Manager (optional — defaults to you)" value={managerId} onChange={(e) => setManagerId(e.target.value)}>
              <option value="">Me</option>
              {(users ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName}
                </option>
              ))}
            </Select>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Start date (optional)" type="date" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              <Input label="Target end date (optional)" type="date" value={targetEndAt} onChange={(e) => setTargetEndAt(e.target.value)} />
            </div>

            <Input
              label="Priority (0–10)"
              type="number"
              min={0}
              max={10}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            />

            <div className="flex justify-end">
              <Button type="submit" isLoading={isSubmitting}>
                Create project
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
