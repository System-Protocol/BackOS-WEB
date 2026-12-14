"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { platformsApi, usersApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatDateTime, formatDate } from "@/lib/utils/format";
import { addDays } from "@/lib/utils/date";

/** Matches the backend's default `PLATFORM_ARCHIVE_RETENTION_DAYS` - see `.env.example`. Only
 *  used here to *display* an estimated deletion date; the backend's own configured value is
 *  always the source of truth for when the auto-purge actually runs. */
const DEFAULT_ARCHIVE_RETENTION_DAYS = 30;

export default function PlatformOverviewPage() {
  const { platform, refetch, isOwner, canManageServices } = usePlatformDetail();
  const router = useRouter();
  const toast = useToast();
  const { data: users } = useApiData(() => (isOwner ? usersApi.list() : Promise.resolve([])), [isOwner]);

  const [name, setName] = useState(platform.name);
  const [description, setDescription] = useState(platform.description ?? "");
  const [url, setUrl] = useState(platform.url ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const [newOwnerId, setNewOwnerId] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [confirmTransfer, setConfirmTransfer] = useState(false);

  const [isArchiving, setIsArchiving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const [isPurging, setIsPurging] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const canEdit = canManageServices; // same "admin or above" gate
  const isArchived = platform.status === "ARCHIVED";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await platformsApi.update(platform.id, { name, description: description || undefined, url: url || undefined });
      await refetch();
      toast.push("Platform updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleArchiveToggle = async () => {
    setIsArchiving(true);
    try {
      if (isArchived) {
        await platformsApi.restore(platform.id);
        toast.push("Platform restored.", "success");
      } else {
        await platformsApi.archive(platform.id);
        toast.push("Platform archived. Its runtime was stopped if it was running.", "success");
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
      await platformsApi.purge(platform.id);
      toast.push("Platform permanently deleted.", "success");
      router.push("/platforms");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setIsPurging(false);
    }
  };

  const handleTransfer = async () => {
    if (!newOwnerId) return;
    setIsTransferring(true);
    try {
      await platformsApi.transferOwnership(platform.id, newOwnerId);
      await refetch();
      toast.push("Ownership transferred.", "success");
      setConfirmTransfer(false);
      setNewOwnerId("");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsTransferring(false);
    }
  };

  const otherUsers = (users ?? []).filter((u) => u.id !== platform.ownerId);

  return (
    <div className="max-w-2xl">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Information</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSave} className="flex flex-col gap-4">
              <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} disabled={!canEdit} />
              <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canEdit} />
              <Input label="URL" type="url" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!canEdit} />
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>Created {formatDateTime(platform.createdAt)}</span>
                {canEdit && (
                  <Button type="submit" size="sm" isLoading={isSaving}>
                    Save
                  </Button>
                )}
              </div>
            </form>
          </CardBody>
        </Card>

        {isOwner && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Transfer ownership</CardTitle>
              </CardHeader>
              <CardBody>
                {otherUsers.length === 0 ? (
                  <p className="text-sm text-text-muted">No other user available.</p>
                ) : (
                  <div className="flex gap-2">
                    <Select value={newOwnerId} onChange={(e) => setNewOwnerId(e.target.value)} className="flex-1">
                      <option value="">Choose a new owner…</option>
                      {otherUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.firstName} {u.lastName} ({u.workEmail})
                        </option>
                      ))}
                    </Select>
                    <Button variant="secondary" size="sm" disabled={!newOwnerId} onClick={() => setConfirmTransfer(true)}>
                      Transfer
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>

            <Card className="border-red-900/50">
              <CardHeader>
                <CardTitle className="text-red-300">Danger zone</CardTitle>
              </CardHeader>
              <CardBody className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-text-muted">
                    {isArchived
                      ? "Restore this platform — it becomes active again and its retention countdown is cancelled."
                      : "Archives this platform: its runtime is stopped if running, and it's automatically " +
                        `deleted for good after ${DEFAULT_ARCHIVE_RETENTION_DAYS} consecutive days archived.`}
                  </p>
                  <Button
                    variant={isArchived ? "secondary" : "danger"}
                    size="sm"
                    onClick={() => setConfirmArchive(true)}
                  >
                    {isArchived ? "Restore" : "Archive"}
                  </Button>
                </div>

                {isArchived && (
                  <div className="flex items-center justify-between border-t border-red-900/30 pt-4">
                    <p className="text-sm text-text-muted">
                      {platform.archivedAt ? (
                        <>
                          Archived on {formatDate(platform.archivedAt)} — permanently deleted on{" "}
                          {formatDate(addDays(new Date(platform.archivedAt), DEFAULT_ARCHIVE_RETENTION_DAYS).toISOString())}{" "}
                          unless restored before then.
                        </>
                      ) : (
                        "Archived."
                      )}{" "}
                      Don&apos;t want to wait? Delete it right now instead.
                    </p>
                    <Button variant="danger" size="sm" onClick={() => setConfirmPurge(true)}>
                      Delete permanently
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmArchive}
        onClose={() => setConfirmArchive(false)}
        onConfirm={handleArchiveToggle}
        title={isArchived ? "Restore this platform?" : "Archive this platform?"}
        description={
          isArchived
            ? "It will become visible in default lists again, and its retention countdown is cancelled."
            : `Its runtime will be stopped if running. Reversible any time within ${DEFAULT_ARCHIVE_RETENTION_DAYS} days — after that it's deleted automatically.`
        }
        confirmLabel={isArchived ? "Restore" : "Archive"}
        danger={!isArchived}
        isLoading={isArchiving}
      />

      <ConfirmDialog
        isOpen={confirmPurge}
        onClose={() => setConfirmPurge(false)}
        onConfirm={handlePurge}
        title="Permanently delete this platform?"
        description="This cannot be undone: its generated files and database records are deleted immediately, without waiting for the retention window."
        confirmLabel="Delete permanently"
        danger
        isLoading={isPurging}
      />

      <ConfirmDialog
        isOpen={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        onConfirm={handleTransfer}
        title="Transfer ownership?"
        description="You'll lose owner rights on this platform unless you're also added as a member."
        confirmLabel="Transfer"
        isLoading={isTransferring}
      />
    </div>
  );
}
