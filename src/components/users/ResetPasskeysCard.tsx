"use client";

import { useState } from "react";
import { passkeysApi } from "@/lib/api";
import { StepUpCancelledError } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/AuthContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PERMISSIONS } from "@/lib/permissions";
import { useToast } from "@/lib/toast/ToastContext";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

/**
 * Lost-device recovery, done by an administrator who is senior to the user: revokes ALL of the user's
 * passkeys and signs them out everywhere. The user can then sign in with their authenticator code and
 * register new passkeys. Requires the `users.manage-roles` permission and a step-up confirmation.
 */
export function ResetPasskeysCard({ userId, userName }: { userId: string; userName: string }) {
  const { hasPermission } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!hasPermission(PERMISSIONS.USERS_MANAGE_ROLES)) return null;

  const handleReset = async () => {
    setBusy(true);
    try {
      const { revoked } = await passkeysApi.resetForUser(userId);
      toast.push(
        revoked > 0
          ? `${revoked} passkey${revoked > 1 ? "s" : ""} revoked. ${userName} can sign in with an authenticator code and register new passkeys.`
          : `${userName} had no passkey.`,
        "success",
      );
      setOpen(false);
    } catch (err) {
      if (!(err instanceof StepUpCancelledError)) toast.push(getErrorMessage(err), "error");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Passkeys</CardTitle>
        </CardHeader>
        <CardBody className="flex items-center justify-between gap-4">
          <p className="text-sm text-text-muted">
            Lost device? Revoke all of this user&apos;s passkeys so they can sign in again and register new ones.
          </p>
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Reset passkeys
          </Button>
        </CardBody>
      </Card>
      <ConfirmDialog
        isOpen={open}
        onClose={() => setOpen(false)}
        onConfirm={handleReset}
        title="Reset this user's passkeys?"
        description={`All passkeys of ${userName} will stop working and their sessions will be signed out. You will be asked to confirm it's you.`}
        confirmLabel="Reset passkeys"
        isLoading={busy}
      />
    </>
  );
}
