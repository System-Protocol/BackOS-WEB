"use client";

import { useState } from "react";
import { platformPlanningApi } from "@/lib/api";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import type { PlanningResponsibleUser, PlatformMember } from "@/types";

/**
 * Shows who is responsible for a platform's planning and, when `canManage`, lets the caller
 * reassign it. Frontend counterpart to `PlanningService.getResponsible()` /
 * `reassignResponsible()`: a planning can end up without a responsible person (the relation is
 * `onDelete: SetNull`), and this is the only way to set one again.
 */
export function PlanningResponsibleBar({
  platformId,
  responsible,
  members,
  canManage,
  onReassigned,
}: {
  platformId: string;
  responsible: PlanningResponsibleUser | null;
  members: PlatformMember[];
  canManage: boolean;
  onReassigned: () => Promise<void>;
}) {
  const toast = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const openDialog = () => {
    setSelectedUserId(responsible?.id ?? "");
    setDialogOpen(true);
  };

  const handleReassign = async () => {
    if (!selectedUserId) return;
    setIsSaving(true);
    try {
      await platformPlanningApi.reassignResponsible(platformId, selectedUserId);
      await onReassigned();
      toast.push("Planning responsible updated.", "success");
      setDialogOpen(false);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mb-5 flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        {responsible ? (
          <Avatar firstName={responsible.firstName} lastName={responsible.lastName} userId={responsible.id} size={28} />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-border-default text-xs text-text-muted">
            ?
          </span>
        )}
        <div className="min-w-0 leading-tight">
          <p className="text-xs text-text-muted">Planning responsible</p>
          {responsible ? (
            <p className="truncate text-sm font-medium text-text-primary">
              {responsible.firstName} {responsible.lastName}
            </p>
          ) : (
            <p className="text-sm text-text-muted">No one assigned</p>
          )}
        </div>
      </div>
      {canManage && (
        <Button variant="secondary" size="sm" onClick={openDialog}>
          {responsible ? "Change" : "Assign"}
        </Button>
      )}

      <Modal isOpen={dialogOpen} onClose={() => setDialogOpen(false)} title="Planning responsible" maxWidthClass="max-w-sm">
        <div className="flex flex-col gap-4">
          <Select
            label="Platform member"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
          >
            <option value="">Choose a member…</option>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.firstName} {m.user.lastName}
              </option>
            ))}
          </Select>
          <p className="text-xs text-text-muted">The responsible person looks after this platform&apos;s planning.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" isLoading={isSaving} disabled={!selectedUserId} onClick={handleReassign}>
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
