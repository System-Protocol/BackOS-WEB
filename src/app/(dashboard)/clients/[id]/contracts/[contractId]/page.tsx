"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { contractsApi } from "@/lib/api";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useAuth } from "@/lib/auth/AuthContext";
import { useToast } from "@/lib/toast/ToastContext";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { FileDropzone } from "@/components/files/FileDropzone";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { addDays } from "@/lib/utils/date";
import type { ContractStatus } from "@/types";

const CONTRACT_STATUSES: Exclude<ContractStatus, "ARCHIVED">[] = [
  "DRAFT",
  "PENDING_SIGNATURE",
  "ACTIVE",
  "EXPIRED",
  "TERMINATED",
  "CANCELED",
];
const CONTRACT_STATUS_TONE: Record<ContractStatus, "neutral" | "accent" | "success" | "danger" | "warning"> = {
  DRAFT: "neutral",
  PENDING_SIGNATURE: "warning",
  ACTIVE: "success",
  EXPIRED: "neutral",
  TERMINATED: "danger",
  CANCELED: "danger",
  ARCHIVED: "neutral",
};

/** Matches the backend's default `CONTRACT_ARCHIVE_RETENTION_DAYS` - see `.env.example`. Only
 *  used to *display* an estimated deletion date; the backend's configured value is always the
 *  source of truth for when the auto-purge actually runs. */
const DEFAULT_ARCHIVE_RETENTION_DAYS = 30;

// Date inputs need `YYYY-MM-DD`; the API returns full ISO datetimes.
function toDateInputValue(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export default function ContractDetailPage() {
  const { id: clientId, contractId } = useParams<{ id: string; contractId: string }>();
  const router = useRouter();
  const toast = useToast();
  const { hasPermission } = useAuth();

  const { data: contract, isLoading, error, refetch } = useApiData(() => contractsApi.getById(contractId), [contractId]);
  const isArchived = contract?.status === "ARCHIVED";

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<Exclude<ContractStatus, "ARCHIVED">>("DRAFT");
  const [billingAmount, setBillingAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [serviceKey, setServiceKey] = useState("");
  const [signedAt, setSignedAt] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!contract) return;
    setTitle(contract.title);
    setDescription(contract.description ?? "");
    if (contract.status !== "ARCHIVED") setStatus(contract.status);
    setBillingAmount(contract.billingAmount != null ? String(contract.billingAmount) : "");
    setCurrency(contract.currency);
    setServiceKey(contract.serviceKey ?? "");
    setSignedAt(toDateInputValue(contract.signedAt));
    setStartedAt(toDateInputValue(contract.startedAt));
    setExpiresAt(toDateInputValue(contract.expiresAt));
  }, [contract]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await contractsApi.update(contractId, {
        title,
        description: description || undefined,
        status,
        billingAmount: billingAmount ? Number(billingAmount) : undefined,
        currency: currency || undefined,
        serviceKey: serviceKey || undefined,
        signedAt: signedAt || undefined,
        startedAt: startedAt || undefined,
        expiresAt: expiresAt || undefined,
      });
      await refetch();
      toast.push("Contract updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  // ---- Archive / restore / purge ----
  const [isArchiving, setIsArchiving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [isPurging, setIsPurging] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const handleArchiveToggle = async () => {
    setIsArchiving(true);
    try {
      if (isArchived) {
        await contractsApi.restore(contractId);
        toast.push("Contract restored.", "success");
      } else {
        await contractsApi.archive(contractId);
        toast.push("Contract archived.", "success");
      }
      await refetch();
      setConfirmArchive(false);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsArchiving(false);
    }
  };

  const handlePurge = async () => {
    setIsPurging(true);
    try {
      await contractsApi.purge(contractId);
      toast.push("Contract permanently deleted.", "success");
      router.push(`/clients/${clientId}`);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setIsPurging(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !contract) return <Alert variant="error">{error ?? "Contract not found."}</Alert>;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader
        backHref={`/clients/${clientId}`}
        backLabel="Back to client"
        title={contract.title}
        description={contract.contractNumber}
        action={<Badge tone={CONTRACT_STATUS_TONE[contract.status]}>{contract.status}</Badge>}
      />

      {isArchived && (
        <Alert variant="warning">
          This contract is archived.{" "}
          {contract.archivedAt && (
            <>
              Permanently deleted on{" "}
              {formatDate(addDays(new Date(contract.archivedAt), DEFAULT_ARCHIVE_RETENTION_DAYS).toISOString())}{" "}
              unless restored before then.
            </>
          )}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={isArchived} />
            <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={isArchived} />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Exclude<ContractStatus, "ARCHIVED">)}
                  disabled={isArchived}
                >
                  {CONTRACT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                {isArchived && (
                  <span className="text-xs text-text-muted">Restore the contract (below) to change its status again.</span>
                )}
              </div>
              <Input label="Service" value={serviceKey} onChange={(e) => setServiceKey(e.target.value)} disabled={isArchived} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Amount"
                type="number"
                step="0.01"
                value={billingAmount}
                onChange={(e) => setBillingAmount(e.target.value)}
                disabled={isArchived}
              />
              <Input label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={isArchived} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Input label="Signed" type="date" value={signedAt} onChange={(e) => setSignedAt(e.target.value)} disabled={isArchived} />
              <Input label="Started" type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} disabled={isArchived} />
              <Input label="Expires" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} disabled={isArchived} />
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-text-muted">
              <span>Added {formatDateTime(contract.createdAt)}</span>
              {!isArchived && hasPermission(PERMISSIONS.CONTRACT_UPDATE) && (
                <Button type="submit" size="sm" isLoading={isSaving}>
                  Save changes
                </Button>
              )}
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
        </CardHeader>
        <CardBody>
          <FileDropzone
            contractId={contractId}
            existingFiles={contract.files ?? []}
            onUploaded={() => refetch()}
            onDeleted={() => refetch()}
          />
        </CardBody>
      </Card>

      {hasPermission(PERMISSIONS.CONTRACT_DELETE) && (
        <Card className="border-red-900/50">
          <CardHeader>
            <CardTitle className="text-red-300">Danger zone</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">
                {isArchived
                  ? "Restore this contract — it becomes active again and its retention countdown is cancelled."
                  : `Archives this contract, and starts a ${DEFAULT_ARCHIVE_RETENTION_DAYS}-day countdown after which it (and its attached files) is permanently deleted.`}
              </p>
              <Button variant={isArchived ? "secondary" : "danger"} size="sm" onClick={() => setConfirmArchive(true)}>
                {isArchived ? "Restore" : "Archive"}
              </Button>
            </div>

            {isArchived && (
              <div className="flex items-center justify-between border-t border-red-900/30 pt-4">
                <p className="text-sm text-text-muted">Don&apos;t want to wait? Delete it right now instead.</p>
                <Button variant="danger" size="sm" onClick={() => setConfirmPurge(true)}>
                  Delete permanently
                </Button>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      <ConfirmDialog
        isOpen={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={handleArchiveToggle}
        title={isArchived ? "Restore this contract?" : "Archive this contract?"}
        description={
          isArchived
            ? "It will become active again, and its retention countdown is cancelled."
            : `Reversible any time within ${DEFAULT_ARCHIVE_RETENTION_DAYS} days — after that it's deleted automatically.`
        }
        confirmLabel={isArchived ? "Restore" : "Archive"}
        danger={!isArchived}
        isLoading={isArchiving}
      />

      <ConfirmDialog
        isOpen={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        onConfirm={handlePurge}
        title="Permanently delete this contract?"
        description="This cannot be undone: the contract and its attached files are deleted immediately."
        confirmLabel="Delete permanently"
        danger
        isLoading={isPurging}
      />
    </div>
  );
}
