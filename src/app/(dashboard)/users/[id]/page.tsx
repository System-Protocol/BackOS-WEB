"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { usersApi, rolesApi } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { UserStatusBadge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatDateTime } from "@/lib/utils/format";
import type { StatusChangeReason, RetentionAction } from "@/types";
import { Avatar } from "@/components/ui/Avatar";
import { PlatformInternalAccountStatus } from "@/components/users/PlatformInternalAccountStatus";
import { DeletionBlockersModal } from "@/components/users/DeletionBlockersModal";
import { ResetPasskeysCard } from "@/components/users/ResetPasskeysCard";
import { PlatformStatusBadge, PlatformRoleBadge } from "@/components/ui/Badge";
import Link from "next/link";

const STATUS_CHANGE_REASONS: { value: StatusChangeReason; label: string }[] = [
  { value: "ONBOARDING", label: "Onboarding" },
  { value: "VOLUNTARY_LEAVE", label: "Voluntary leave" },
  { value: "TERMINATION", label: "Termination" },
  { value: "LONG_LEAVE", label: "Long-term leave" },
  { value: "SECURITY_SUSPENSION", label: "Security suspension" },
  { value: "PERIODIC_CLEANUP", label: "Periodic cleanup" },
  { value: "OTHER", label: "Other" },
];

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const { data: user, isLoading, error, refetch } = useApiData(() => usersApi.getById(id), [id]);
  const { data: roles } = useApiData(() => rolesApi.list(), []);
  const { data: linkedPlatforms, refetch: refetchPlatforms } = useApiData(() => usersApi.getPlatforms(id), [id]);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isAssigningRole, setIsAssigningRole] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Deactivate/activate both require a reason + optional comment for the compliance trail.
  const [statusDialog, setStatusDialog] = useState<"deactivate" | "activate" | null>(null);
  const [statusReason, setStatusReason] = useState<StatusChangeReason>("OTHER");
  const [statusComment, setStatusComment] = useState("");

  const [confirmAction, setConfirmAction] = useState<"disable" | "delete" | null>(null);
  const [processAction, setProcessAction] = useState<RetentionAction | null>(null);
  // Set when a permanent deletion is refused with a 409 (platforms owned, planning responsibility,
  // planning items): opens the "what blocks it" shortcut. `via` remembers which call to retry.
  const [blockers, setBlockers] = useState<{ message: string; via: "hardDelete" | "processDisabled" } | null>(null);

  const [historyOpen, setHistoryOpen] = useState(false);
  const {
    data: history,
    isLoading: isHistoryLoading,
  } = useApiData(() => (historyOpen ? usersApi.getStatusAudit(id) : Promise.resolve(null)), [id, historyOpen]);

  // Sync local form state once the user data has loaded
  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setWorkEmail(user.workEmail || "");
    }
  }, [user]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-xl">
          <Alert variant="error">{error ?? "User not found."}</Alert>
        </div>
      </div>
    );
  }

  const assignedRoleIds = new Set(user.userRoles.map((ur) => ur.role.id));
  const availableRoles = (roles ?? []).filter((r) => !assignedRoleIds.has(r.id));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await usersApi.update(user.id, { firstName, lastName, workEmail });
      await refetch();
      toast.push("User updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignRole = async () => {
    if (!selectedRoleId) return;
    setIsAssigningRole(true);
    try {
      await usersApi.assignRole(user.id, selectedRoleId);
      await refetch();
      setSelectedRoleId("");
      toast.push("Role assigned.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsAssigningRole(false);
    }
  };

  const handleRemoveRole = async (roleId: string) => {
    try {
      await usersApi.removeRole(user.id, roleId);
      await refetch();
      toast.push("Role removed.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleResendInvitation = async () => {
    try {
      await usersApi.resendInvitation(user.id);
      toast.push("Invitation resent.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const openStatusDialog = (mode: "deactivate" | "activate") => {
    setStatusReason("OTHER");
    setStatusComment("");
    setStatusDialog(mode);
  };

  const handleConfirmStatusChange = async () => {
    setIsActionLoading(true);
    try {
      const payload = { reason: statusReason, comment: statusComment || undefined };
      if (statusDialog === "deactivate") {
        await usersApi.deactivate(user.id, payload);
        toast.push("User deactivated.", "success");
      } else if (statusDialog === "activate") {
        await usersApi.activate(user.id, payload);
        toast.push("User reactivated.", "success");
      }
      await refetch();
      setStatusDialog(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsActionLoading(false);
    }
  };

  /**
   * Permanently deletes the account. A 409 means something still ties the account to the rest of
   * the system (a platform it owns, a planning it is responsible for, items it created): instead of
   * just an error message, the admin gets the list of what to fix - see `DeletionBlockersModal`.
   */
  const runDeletion = async (via: "hardDelete" | "processDisabled") => {
    setIsActionLoading(true);
    try {
      if (via === "hardDelete") await usersApi.hardDelete(user.id);
      else await usersApi.processDisabled(user.id, "DELETE");
      toast.push("User deleted.", "success");
      router.push("/users");
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        setConfirmAction(null);
        setProcessAction(null);
        setBlockers({ message: err.message, via });
      } else {
        toast.push(getErrorMessage(err), "error");
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleConfirmedAction = async () => {
    if (confirmAction === "delete") {
      await runDeletion("hardDelete");
      return;
    }
    setIsActionLoading(true);
    try {
      if (confirmAction === "disable") {
        await usersApi.disable(user.id);
        await refetch();
        toast.push("User disabled.", "success");
      }
      setConfirmAction(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleProcessDisabled = async () => {
    if (!processAction) return;
    if (processAction === "DELETE") {
      await runDeletion("processDisabled");
      return;
    }
    setIsActionLoading(true);
    try {
      await usersApi.processDisabled(user.id, processAction);
      toast.push("User data anonymized.", "success");
      await refetch();
      setProcessAction(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 my-8">
      <div className="w-full max-w-2xl space-y-6">
        <button
          onClick={() => router.push("/users")}
          className="text-sm text-text-muted hover:text-text transition-colors flex items-center gap-1"
        >
          ← Back to users
        </button>

        <PageHeader
          backHref="/users"
          title={`${user.firstName} ${user.lastName}`}
          description={`@${user.username}`}
          action={<UserStatusBadge status={user.status} />}
        />

        <div className="flex items-center gap-3">
          <Avatar userId={user.id} firstName={user.firstName} lastName={user.lastName} size={56} />
        </div>

        {user.status === "INVITED" && (
          <Alert variant="info">
            This user hasn&apos;t activated their account yet.{" "}
            <button onClick={handleResendInvitation} className="font-medium underline hover:text-indigo-300">
              Resend the invitation
            </button>
            .
          </Alert>
        )}

        {user.status === "DISABLED" && (
          <Alert variant="warning">
            This account is disabled and pending final processing - see the Danger zone below.
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Platforms</CardTitle>
          </CardHeader>
          <CardBody>
            {!linkedPlatforms ? (
              <Spinner />
            ) : linkedPlatforms.length === 0 ? (
              <p className="text-sm text-text-muted">This user doesn&apos;t own or belong to any platform.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-subtle">
                {linkedPlatforms.map(({ platform, role }) => (
                  <li key={platform.id} className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <Link href={`/platforms/${platform.id}`} className="text-sm text-text-primary hover:underline">
                      {platform.name}
                    </Link>
                    <span className="flex flex-wrap items-center gap-2">
                      <PlatformStatusBadge status={platform.status} />
                      <PlatformRoleBadge role={role} />
                      <PlatformInternalAccountStatus platformSlug={platform.slug} username={user.username} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSave} className="flex flex-col gap-4">
              <Input label="Work email" mono value={workEmail} onChange={(e) => setWorkEmail(e.target.value)} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                <Input label="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
              <div className="flex items-center justify-between pt-2 text-xs text-text-muted">
                <span>Created {formatDateTime(user.createdAt)}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="underline hover:text-text transition-colors"
                  >
                    View status history
                  </button>
                  <Button type="submit" size="sm" isLoading={isSaving}>
                    Save changes
                  </Button>
                </div>
              </div>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Roles</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="mb-4 flex flex-wrap gap-2">
              {user.userRoles.length === 0 && <p className="text-sm text-text-muted">No role assigned.</p>}
              {user.userRoles.map((ur) => (
                <span
                  key={ur.role.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-800 bg-accent-muted px-2.5 py-1 text-xs text-indigo-200"
                >
                  {ur.role.name}
                  <button
                    onClick={() => handleRemoveRole(ur.role.id)}
                    className="text-indigo-400 hover:text-red-300 transition-colors"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>

            {availableRoles.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-2">
                <Select value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)} className="flex-1">
                  <option value="">Choose a role to assign…</option>
                  {availableRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleAssignRole}
                  isLoading={isAssigningRole}
                  disabled={!selectedRoleId}
                >
                  Assign
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        <ResetPasskeysCard userId={user.id} userName={`${user.firstName} ${user.lastName}`.trim() || user.username} />

        <Card className="border-red-900/50">
          <CardHeader>
            <CardTitle className="text-red-300">Danger zone</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            {user.status === "SUSPENDED" ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm text-text-muted">Restore this user&apos;s access.</p>
                  <Button variant="secondary" size="sm" onClick={() => openStatusDialog("activate")}>
                    Reactivate
                  </Button>
                </div>
                <div className="flex items-center justify-between gap-4 pt-2 border-t border-red-900/20">
                  <p className="text-sm text-text-muted">
                    Move to disabled - only once the retention grace period has elapsed.
                  </p>
                  <Button variant="secondary" size="sm" onClick={() => setConfirmAction("disable")}>
                    Disable
                  </Button>
                </div>
              </>
            ) : user.status === "DISABLED" ? (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-text-muted">Finalize this disabled account&apos;s data retention.</p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setProcessAction("ANONYMIZE")}>
                    Anonymize
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setProcessAction("DELETE")}>
                    Delete permanently
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-text-muted">Block sign-in without deleting any data.</p>
                <Button variant="secondary" size="sm" onClick={() => openStatusDialog("deactivate")}>
                  Deactivate
                </Button>
              </div>
            )}

            {user.status !== "DISABLED" && (
              <div className="flex items-center justify-between gap-4 pt-2 border-t border-red-900/20">
                <p className="text-sm text-text-muted">Permanent, irreversible deletion.</p>
                <Button variant="danger" size="sm" onClick={() => setConfirmAction("delete")}>
                  Delete
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Deactivate / Activate - requires a reason */}
        <Modal
          isOpen={statusDialog !== null}
          onClose={() => setStatusDialog(null)}
          title={statusDialog === "deactivate" ? "Deactivate this user?" : "Reactivate this user?"}
          maxWidthClass="max-w-sm"
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-secondary">
              {statusDialog === "deactivate"
                ? "The user won't be able to sign in until reactivated."
                : "The user will regain the ability to sign in."}
            </p>
            <Select
              label="Reason"
              required
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value as StatusChangeReason)}
            >
              {STATUS_CHANGE_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
            <Textarea
              label="Comment (optional)"
              value={statusComment}
              onChange={(e) => setStatusComment(e.target.value)}
              placeholder="Any additional context for the audit trail"
            />
            <div className="mt-1 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setStatusDialog(null)}>
                Cancel
              </Button>
              <Button
                variant={statusDialog === "deactivate" ? "danger" : "primary"}
                size="sm"
                isLoading={isActionLoading}
                onClick={handleConfirmStatusChange}
              >
                {statusDialog === "deactivate" ? "Deactivate" : "Reactivate"}
              </Button>
            </div>
          </div>
        </Modal>

        <ConfirmDialog
          isOpen={confirmAction !== null}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirmedAction}
          title={confirmAction === "delete" ? "Delete this user?" : "Disable this user?"}
          description={
            confirmAction === "delete"
              ? "Irreversible. If the user still owns platforms, is responsible for a planning or created planning items, you will be shown what to fix first."
              : "Marks the account disabled, pending final anonymization or deletion."
          }
          confirmLabel={confirmAction === "delete" ? "Delete permanently" : "Disable"}
          isLoading={isActionLoading}
        />

        <ConfirmDialog
          isOpen={processAction !== null}
          onClose={() => setProcessAction(null)}
          onConfirm={handleProcessDisabled}
          title={processAction === "DELETE" ? "Permanently delete this account?" : "Anonymize this account?"}
          description={
            processAction === "DELETE"
              ? "Irreversible. If the user still owns platforms, is responsible for a planning or created planning items, you will be shown what to fix first."
              : "Personally identifying fields will be scrubbed; the account record and its history are kept."
          }
          confirmLabel={processAction === "DELETE" ? "Delete permanently" : "Anonymize"}
          isLoading={isActionLoading}
        />

        <DeletionBlockersModal
          user={user}
          serverMessage={blockers?.message ?? null}
          isOpen={blockers !== null}
          onClose={() => {
            setBlockers(null);
            void refetchPlatforms();
          }}
          onRetry={() => {
            if (blockers) void runDeletion(blockers.via);
          }}
          isRetrying={isActionLoading}
        />

        <Modal isOpen={historyOpen} onClose={() => setHistoryOpen(false)} title="Status history">
          {isHistoryLoading ? (
            <Spinner />
          ) : !history || history.history.length === 0 ? (
            <p className="text-sm text-text-muted">No status changes recorded.</p>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-xs text-text-muted">
                {history.deactivationCount} deactivation(s) · {history.totalDeactivatedDays} day(s) total deactivated
              </p>
              <div className="flex flex-col gap-2 max-h-80 overflow-y-auto">
                {history.history.map((h) => (
                  <div key={h.id} className="rounded-md border border-border-subtle p-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">
                        {h.previousStatus ?? "—"} → {h.newStatus}
                      </span>
                      <span className="text-xs text-text-muted">{formatDateTime(h.createdAt)}</span>
                    </div>
                    {h.reason && <p className="mt-1 text-xs text-text-muted">Reason: {h.reason}</p>}
                    {h.comment && <p className="mt-1 text-xs text-text-secondary">{h.comment}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
