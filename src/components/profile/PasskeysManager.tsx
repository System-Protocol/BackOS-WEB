"use client";

import { useEffect, useState } from "react";
import { passkeysApi } from "@/lib/api";
import { PasskeyCancelledError, createPasskey, isPasskeySupported } from "@/lib/auth/webauthn";
import { StepUpCancelledError } from "@/lib/api/client";
import { getErrorMessage, useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { formatDateTime } from "@/lib/utils/format";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import type { Passkey } from "@/types";

/**
 * Lists, adds and revokes the signed-in user's passkeys. Used by the profile page and by the
 * recovery flow (restricted session after a recovery code). Registering and revoking are protected by a
 * step-up: the API client pauses the action on the confirmation dialog and resumes it.
 */
export function PasskeysManager({
  onRegistered,
  defaultName = "",
}: {
  /** Called after a passkey was successfully registered. */
  onRegistered?: () => void;
  defaultName?: string;
}) {
  const toast = useToast();
  const { data, isLoading, error: loadError, refetch } = useApiData(() => passkeysApi.list(), []);
  const [name, setName] = useState(defaultName);
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [toRevoke, setToRevoke] = useState<Passkey | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(isPasskeySupported());
  }, []);

  const passkeys = data?.passkeys ?? [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setIsAdding(true);
    try {
      const { challengeId, options } = await passkeysApi.registerOptions();
      const response = await createPasskey(options);
      await passkeysApi.registerVerify(challengeId, response, name.trim() || "Passkey");
      toast.push("Passkey added.", "success");
      setName("");
      await refetch();
      onRegistered?.();
    } catch (err) {
      if (err instanceof PasskeyCancelledError || err instanceof StepUpCancelledError) {
        setAddError("Cancelled. Nothing was added.");
      } else {
        setAddError(getErrorMessage(err));
      }
    } finally {
      setIsAdding(false);
    }
  };

  const handleRevoke = async () => {
    if (!toRevoke) return;
    setIsRevoking(true);
    try {
      await passkeysApi.revoke(toRevoke.id);
      toast.push("Passkey removed. Other sessions were signed out.", "success");
      setToRevoke(null);
      await refetch();
    } catch (err) {
      if (!(err instanceof StepUpCancelledError)) toast.push(getErrorMessage(err), "error");
      setToRevoke(null);
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {!supported && (
        <Alert variant="warning">This device or app does not support passkeys, so you cannot add one from here.</Alert>
      )}
      {loadError && <Alert variant="error">{loadError}</Alert>}

      {isLoading ? (
        <Spinner />
      ) : passkeys.length === 0 ? (
        <Alert variant="info">
          You have no passkey yet. A passkey replaces your authenticator code: you confirm with Windows Hello or a
          security key, nothing to type, and it cannot be phished. Once you add one, authenticator codes stop working
          for your account.
        </Alert>
      ) : (
        <ul className="flex flex-col gap-2">
          {passkeys.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-md border border-border-default bg-surface px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-medium text-text-primary">{p.name}</span>
                  <Badge>{p.deviceType === "singleDevice" ? "Device-bound" : "Synced"}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-text-muted">
                  Added {formatDateTime(p.createdAt)} · {p.lastUsedAt ? `last used ${formatDateTime(p.lastUsedAt)}` : "never used"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setToRevoke(p)}
                disabled={passkeys.length <= 1}
                title={passkeys.length <= 1 ? "You cannot remove your last passkey." : undefined}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      {passkeys.length === 1 && (
        <Alert variant="warning">
          Add a second passkey - ideally a hardware security key kept somewhere safe. If you lose your only device you
          would need a recovery code or an administrator to get back in.
        </Alert>
      )}

      {addError && <Alert variant="error">{addError}</Alert>}

      <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Name of the new passkey"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Office PC, YubiKey"
            maxLength={64}
          />
        </div>
        <Button type="submit" isLoading={isAdding} disabled={!supported}>
          Add a passkey
        </Button>
      </form>

      <ConfirmDialog
        isOpen={toRevoke !== null}
        onClose={() => setToRevoke(null)}
        onConfirm={handleRevoke}
        title="Remove this passkey?"
        description={`"${toRevoke?.name ?? ""}" will stop working and all your other sessions will be signed out. Use this if the device was lost or stolen.`}
        confirmLabel="Remove"
        isLoading={isRevoking}
      />
    </div>
  );
}
