"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { platformsApi, platformPlanningApi } from "@/lib/api";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { scanDeletionBlockers, type DeletionScan, type PlatformBlockerInfo } from "@/lib/users/deletion-blockers";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="text-sm font-medium text-text-primary">{title}</h3>
        <p className="text-xs text-text-muted">{hint}</p>
      </div>
      <ul className="flex flex-col divide-y divide-border-subtle rounded-md border border-border-subtle">{children}</ul>
    </section>
  );
}

/** One platform + "pick a member, then act". Used for both "transfer ownership" and "reassign responsibility". */
function HandOverRow({
  info,
  actionLabel,
  onAct,
}: {
  info: PlatformBlockerInfo;
  actionLabel: string;
  onAct: (platformId: string, userId: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await onAct(info.platform.id, selected);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <Link href={`/platforms/${info.platform.id}`} className="min-w-0 truncate text-sm text-text-primary hover:underline">
        {info.platform.name}
      </Link>
      {info.candidates.length === 0 ? (
        <span className="text-xs text-text-muted">No other member on this platform to hand it to.</span>
      ) : (
        <div className="flex items-center gap-2">
          <Select
            aria-label={`New person for ${info.platform.name}`}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="w-48"
          >
            <option value="">Choose a member…</option>
            {info.candidates.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user.firstName} {m.user.lastName}
              </option>
            ))}
          </Select>
          <Button variant="secondary" disabled={!selected} isLoading={busy} onClick={submit}>
            {actionLabel}
          </Button>
        </div>
      )}
    </li>
  );
}

function BlockersBody({
  user,
  serverMessage,
  onClose,
  onRetry,
  isRetrying,
}: {
  user: { id: string; firstName: string; lastName: string };
  serverMessage: string | null;
  onClose: () => void;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  const toast = useToast();
  const [scan, setScan] = useState<DeletionScan | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setScanError(null);
    try {
      setScan(await scanDeletionBlockers(user.id));
    } catch (err) {
      setScanError(getErrorMessage(err));
    }
  }, [user.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const transferOwnership = async (platformId: string, newOwnerId: string) => {
    try {
      await platformsApi.transferOwnership(platformId, newOwnerId);
      toast.push("Ownership transferred.", "success");
      await load();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const reassignPlanning = async (platformId: string, newResponsibleId: string) => {
    try {
      await platformPlanningApi.reassignResponsible(platformId, newResponsibleId);
      toast.push("Planning responsible updated.", "success");
      await load();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const platforms = scan?.platforms ?? [];
  const owned = platforms.filter((p) => p.owns);
  const responsible = platforms.filter((p) => p.responsibleForPlanning === true);
  const withItems = platforms.filter((p) => (p.createdItems ?? 0) > 0);
  const unchecked = platforms.filter((p) => p.scanError);
  const nothingFound = owned.length === 0 && responsible.length === 0 && withItems.length === 0;

  // The server also counts things the admin can't see from here: a person's PERSONAL planning
  // (they are its "responsible" too) and the items inside it. If the server complained about
  // those but no platform explains it, say so instead of leaving the admin guessing.
  const message = serverMessage ?? "";
  const personalHint =
    (/reassign responsibility/i.test(message) && responsible.length === 0) ||
    (/created planning items/i.test(message) && withItems.length === 0);

  const name = `${user.firstName} ${user.lastName}`;

  return (
    <div className="flex flex-col gap-5">
      {serverMessage && (
        <Alert variant="warning">
          <p className="font-medium">{name} can&apos;t be deleted yet.</p>
          <p className="mt-1 opacity-90">{serverMessage}</p>
        </Alert>
      )}

      {!scan && !scanError ? (
        <div className="flex items-center gap-3 py-6 text-sm text-text-muted">
          <Spinner /> Checking what is linked to this account…
        </div>
      ) : scanError ? (
        <Alert variant="error">Could not check the account&apos;s platforms: {scanError}</Alert>
      ) : (
        <>
          {owned.length > 0 && (
            <Section title="Platforms owned" hint="Hand each one over to another member. The current owner stays on it as an admin.">
              {owned.map((info) => (
                <HandOverRow key={info.platform.id} info={info} actionLabel="Transfer ownership" onAct={transferOwnership} />
              ))}
            </Section>
          )}

          {responsible.length > 0 && (
            <Section title="Planning responsibility" hint="This person looks after these planning. Choose who takes over.">
              {responsible.map((info) => (
                <HandOverRow key={info.platform.id} info={info} actionLabel="Reassign" onAct={reassignPlanning} />
              ))}
            </Section>
          )}

          {withItems.length > 0 && (
            <Section
              title="Planning items created"
              hint="An item can't change creator. Delete them in the planning, then come back."
            >
              {withItems.map((info) => (
                <li key={info.platform.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                  <span className="min-w-0 truncate text-sm text-text-primary">
                    {info.platform.name}
                    <span className="ml-2 text-xs text-text-muted">
                      {info.createdItems} {info.createdItems === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <Link
                    href={`/platforms/${info.platform.id}/planning`}
                    className="shrink-0 text-sm text-accent-hover hover:underline"
                  >
                    Open planning
                  </Link>
                </li>
              ))}
            </Section>
          )}

          {personalHint && (
            <Alert variant="info">
              Nothing more was found on this person&apos;s platforms. The server also counts their personal planning,
              which can&apos;t be handed over or reached from here.
            </Alert>
          )}

          {unchecked.length > 0 && (
            <p className="text-xs text-text-muted">
              Could not fully check: {unchecked.map((p) => p.platform.name).join(", ")}. {unchecked[0].scanError}
            </p>
          )}

          {nothingFound && !personalHint && unchecked.length === 0 && (
            <Alert variant="success">Nothing left to resolve here. You can try deleting the account again.</Alert>
          )}
        </>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
        <Button variant="danger" size="sm" onClick={onRetry} isLoading={isRetrying} disabled={!scan && !scanError}>
          Try deleting again
        </Button>
      </div>
    </div>
  );
}

/**
 * Opened when permanently deleting an account is refused with a 409 (it still owns platforms, is
 * responsible for a planning, or created planning items). Lists what stands in the way and lets the
 * admin fix each item on the spot - transfer a platform, reassign a planning - then retry.
 */
export function DeletionBlockersModal({
  user,
  serverMessage,
  isOpen,
  onClose,
  onRetry,
  isRetrying,
}: {
  user: { id: string; firstName: string; lastName: string };
  /** The message the server refused with, shown at the top. */
  serverMessage: string | null;
  isOpen: boolean;
  onClose: () => void;
  /** Re-runs the same deletion that was just refused. */
  onRetry: () => void;
  isRetrying: boolean;
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Before deleting this account" maxWidthClass="max-w-xl">
      {/* Keyed by the refusal so a different reason (the server stops at the first failing check) starts a fresh scan. */}
      <BlockersBody
        key={serverMessage ?? ""}
        user={user}
        serverMessage={serverMessage}
        onClose={onClose}
        onRetry={onRetry}
        isRetrying={isRetrying}
      />
    </Modal>
  );
}
