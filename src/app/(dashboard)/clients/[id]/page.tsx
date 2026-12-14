"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { clientsApi } from "@/lib/api";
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
import { CopyableCode } from "@/components/ui/CopyableCode";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { addDays } from "@/lib/utils/date";
import type { ClientStatus, ClientType, ContractStatus } from "@/types";

// ARCHIVED is deliberately excluded from the editable dropdown - the backend rejects setting it
// via a normal update (see ClientPayload.status); it only ever happens through the Danger Zone
// below, which also stamps archivedAt so the retention countdown stays correct.
const CLIENT_STATUSES: Exclude<ClientStatus, "ARCHIVED">[] = ["PROSPECT", "ONBOARDING", "ACTIVE", "SUSPENDED", "TERMINATED"];
const CONTRACT_STATUSES: Exclude<ContractStatus, "ARCHIVED">[] = ["DRAFT", "PENDING_SIGNATURE", "ACTIVE", "EXPIRED", "TERMINATED", "CANCELED"];
const CONTRACT_STATUS_TONE: Record<ContractStatus, "neutral" | "accent" | "success" | "danger" | "warning"> = {
  DRAFT: "neutral",
  PENDING_SIGNATURE: "warning",
  ACTIVE: "success",
  EXPIRED: "neutral",
  TERMINATED: "danger",
  CANCELED: "danger",
  ARCHIVED: "neutral",
};

/** Matches the backend's default `CLIENT_ARCHIVE_RETENTION_DAYS` (see `.env.example`) - only
 *  used here to *display* an estimated deletion date; the backend's configured value is always
 *  the source of truth for when the auto-purge actually runs. */
const DEFAULT_ARCHIVE_RETENTION_DAYS = 30;

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { hasPermission } = useAuth();

  const { data: client, isLoading, error, refetch } = useApiData(() => clientsApi.getById(id), [id]);
  const isArchived = client?.status === "ARCHIVED";

  // ---- Profile form state ----
  const [type, setType] = useState<ClientType>("COMPANY");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [status, setStatus] = useState<Exclude<ClientStatus, "ARCHIVED">>("PROSPECT");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!client) return;
    setType(client.type);
    setFirstName(client.firstName);
    setLastName(client.lastName);
    setEmail(client.email);
    setPhone(client.phone ?? "");
    setCompanyName(client.companyName ?? "");
    if (client.status !== "ARCHIVED") setStatus(client.status);
    setNotes(client.notes ?? "");
  }, [client]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await clientsApi.update(id, { type, firstName, lastName, email, phone, companyName, status, notes });
      await refetch();
      toast.push("Client updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  // ---- Testimonial ----
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);

  const handleGenerateInvite = async () => {
    setIsGeneratingInvite(true);
    try {
      const result = await clientsApi.generateTestimonialInvite(id);
      // The public submission page isn't part of this dashboard (it's meant for an
      // unauthenticated client) - see `ClientsController.submitByToken()` on the backend for
      // the exact query-string shape (`?token=...`) this link needs to carry.
      // BUGFIX: this used to point at `/testimonial?token=...` (singular, no `/submit`) - that
      // route doesn't exist. The actual public submission page lives at
      // `src/app/testimonials/submit/page.tsx`, i.e. `/testimonials/submit`.
      setInviteLink(`${window.location.origin}/testimonials/submit?token=${result.testimonialToken}`);
      toast.push("Invitation link generated - valid for 7 days.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsGeneratingInvite(false);
    }
  };

  const handleToggleVisibility = async () => {
    if (!client) return;
    setIsTogglingVisibility(true);
    try {
      await clientsApi.toggleTestimonialVisibility(id, !client.isTestimonialPublic);
      await refetch();
      toast.push(client.isTestimonialPublic ? "Testimonial hidden." : "Testimonial published.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  // ---- Contracts ----
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [contractTitle, setContractTitle] = useState("");
  const [contractNumber, setContractNumber] = useState("");
  const [contractStatus, setContractStatus] = useState<Exclude<ContractStatus, "ARCHIVED">>("DRAFT");
  const [contractAmount, setContractAmount] = useState("");
  const [contractCurrency, setContractCurrency] = useState("EUR");
  const [contractDescription, setContractDescription] = useState("");
  const [isSavingContract, setIsSavingContract] = useState(false);
  const [contractError, setContractError] = useState<string | null>(null);

  const openContractModal = () => {
    setContractTitle("");
    setContractNumber("");
    setContractStatus("DRAFT");
    setContractAmount("");
    setContractCurrency("EUR");
    setContractDescription("");
    setContractError(null);
    setContractModalOpen(true);
  };

  const handleAddContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setContractError(null);
    setIsSavingContract(true);
    try {
      await clientsApi.addContract(id, {
        title: contractTitle,
        contractNumber,
        status: contractStatus,
        billingAmount: contractAmount ? Number(contractAmount) : undefined,
        currency: contractCurrency || undefined,
        description: contractDescription || undefined,
      });
      await refetch();
      toast.push("Contract added.", "success");
      setContractModalOpen(false);
    } catch (err) {
      setContractError(getErrorMessage(err));
    } finally {
      setIsSavingContract(false);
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
        await clientsApi.restore(id);
        toast.push("Client restored.", "success");
      } else {
        await clientsApi.archive(id);
        toast.push("Client archived.", "success");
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
      await clientsApi.purge(id);
      toast.push("Client permanently deleted.", "success");
      router.push("/clients");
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
  if (error || !client) return <Alert variant="error">{error ?? "Client not found."}</Alert>;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        backHref="/clients"
        backLabel="Back to clients"
        title={client.companyName || `${client.firstName} ${client.lastName}`}
        description={client.email}
        action={<Badge tone={client.status === "ACTIVE" ? "success" : "neutral"}>{client.status}</Badge>}
      />

      {isArchived && (
        <Alert variant="warning">
          This client is archived.{" "}
          {client.archivedAt && (
            <>
              Permanently deleted on{" "}
              {formatDate(addDays(new Date(client.archivedAt), DEFAULT_ARCHIVE_RETENTION_DAYS).toISOString())}{" "}
              unless restored before then.
            </>
          )}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Select label="Type" value={type} onChange={(e) => setType(e.target.value as ClientType)}>
                <option value="COMPANY">Company</option>
                <option value="INDIVIDUAL">Individual</option>
              </Select>
              <div className="flex flex-col gap-1">
                <Select
                  label="Status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as Exclude<ClientStatus, "ARCHIVED">)}
                  disabled={isArchived}
                >
                  {CLIENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
                {isArchived && (
                  <span className="text-xs text-text-muted">Restore the client (below) to change its status again.</span>
                )}
              </div>
            </div>
            {type === "COMPANY" && (
              <Input label="Company name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              <Input label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <div className="flex items-center justify-between pt-2 text-xs text-text-muted">
              <span>Added {formatDateTime(client.createdAt)}</span>
              {hasPermission(PERMISSIONS.CLIENT_UPDATE) && (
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
          <CardTitle>Testimonial</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-4">
          {client.testimonialText ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-amber-400">{"★".repeat(client.testimonialRating ?? 0)}</span>
                <span className="text-xs text-text-muted">
                  {client.testimonialGivenAt ? `Submitted ${formatDate(client.testimonialGivenAt)}` : null}
                </span>
              </div>
              <p className="text-sm text-text-secondary italic">&ldquo;{client.testimonialText}&rdquo;</p>
              {hasPermission(PERMISSIONS.CLIENT_MANAGE_TESTIMONIALS) && (
                <div className="flex items-center gap-2 pt-1">
                  <Badge tone={client.isTestimonialPublic ? "success" : "neutral"}>
                    {client.isTestimonialPublic ? "Public" : "Not public"}
                  </Badge>
                  <Button variant="secondary" size="sm" onClick={handleToggleVisibility} isLoading={isTogglingVisibility}>
                    {client.isTestimonialPublic ? "Hide from public page" : "Publish"}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-muted">No testimonial submitted yet.</p>
          )}

          {hasPermission(PERMISSIONS.CLIENT_UPDATE) && !isArchived && (
            <div className="flex flex-col gap-2 border-t border-border-subtle pt-4">
              <p className="text-xs text-text-muted">
                Generate a single-use link the client can use to submit or update their testimonial (valid 7 days).
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={handleGenerateInvite} isLoading={isGeneratingInvite}>
                  Generate invite link
                </Button>
                {inviteLink && <CopyableCode value={inviteLink} truncate />}
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contracts</CardTitle>
          {hasPermission(PERMISSIONS.CONTRACT_CREATE) && (
            <Button size="sm" variant="secondary" onClick={openContractModal}>
              Add contract
            </Button>
          )}
        </CardHeader>
        <CardBody>
          {!client.contracts || client.contracts.length === 0 ? (
            <EmptyState title="No contracts yet" />
          ) : (
            <Table>
              <Thead>
                <tr>
                  <Th>Title</Th>
                  <Th>Number</Th>
                  <Th>Amount</Th>
                  <Th>Status</Th>
                  <Th>Signed</Th>
                </tr>
              </Thead>
              <Tbody>
                {client.contracts.map((contract) => (
                  <Tr key={contract.id} clickable>
                    <Td>
                      <Link href={`/clients/${id}/contracts/${contract.id}`} className="hover:text-accent">
                        {contract.title}
                      </Link>
                    </Td>
                    <Td className="font-mono text-xs text-text-secondary">{contract.contractNumber}</Td>
                    <Td className="text-text-secondary">
                      {contract.billingAmount != null ? `${contract.billingAmount} ${contract.currency}` : "—"}
                    </Td>
                    <Td>
                      <Badge tone={CONTRACT_STATUS_TONE[contract.status]}>{contract.status}</Badge>
                    </Td>
                    <Td className="text-text-secondary">{formatDate(contract.signedAt)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardBody>
      </Card>

      {hasPermission(PERMISSIONS.CLIENT_DELETE) && (
        <Card className="border-red-900/50">
          <CardHeader>
            <CardTitle className="text-red-300">Danger zone</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">
                {isArchived
                  ? "Restore this client — it becomes active again and its retention countdown is cancelled."
                  : `Archives this client, and starts a ${DEFAULT_ARCHIVE_RETENTION_DAYS}-day countdown after which it (and every one of its contracts, with their files) is permanently deleted.`}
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

      <Modal isOpen={contractModalOpen} onClose={() => setContractModalOpen(false)} title="New contract">
        <form onSubmit={handleAddContract} className="flex flex-col gap-4">
          {contractError && <Alert variant="error">{contractError}</Alert>}
          <Input label="Title" required value={contractTitle} onChange={(e) => setContractTitle(e.target.value)} autoFocus />
          <Input label="Contract number" required value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              value={contractAmount}
              onChange={(e) => setContractAmount(e.target.value)}
            />
            <Input label="Currency" value={contractCurrency} onChange={(e) => setContractCurrency(e.target.value)} />
          </div>
          <Select
            label="Status"
            value={contractStatus}
            onChange={(e) => setContractStatus(e.target.value as Exclude<ContractStatus, "ARCHIVED">)}
          >
            {CONTRACT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Textarea label="Description (optional)" value={contractDescription} onChange={(e) => setContractDescription(e.target.value)} />
          <p className="text-xs text-text-muted">
            You can attach signed documents once the contract is created — open it from the table above.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setContractModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSavingContract}>
              Add contract
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={handleArchiveToggle}
        title={isArchived ? "Restore this client?" : "Archive this client?"}
        description={
          isArchived
            ? "It will become visible in default lists again, and its retention countdown is cancelled."
            : `Reversible any time within ${DEFAULT_ARCHIVE_RETENTION_DAYS} days — after that it, and its contracts, are deleted automatically.`
        }
        confirmLabel={isArchived ? "Restore" : "Archive"}
        danger={!isArchived}
        isLoading={isArchiving}
      />

      <ConfirmDialog
        isOpen={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        onConfirm={handlePurge}
        title="Permanently delete this client?"
        description="This cannot be undone: the client, every one of its contracts, and their attached files are deleted immediately."
        confirmLabel="Delete permanently"
        danger
        isLoading={isPurging}
      />
    </div>
  );
}
