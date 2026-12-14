"use client";

import { useEffect, useRef, useState } from "react";
import { siteConfig } from "@/config/site.config";
import { passkeysApi } from "@/lib/api/passkeys";
import { StepUpCancelledError, registerStepUpHandler, type StepUpHandler, type StepUpMethod } from "@/lib/api/client";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PasskeyCancelledError, getPasskey } from "./webauthn";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";

interface Pending {
  id: number;
  method: StepUpMethod;
  previousError: string | null;
  resolve: (headers: Record<string, string>) => void;
  reject: (reason: Error) => void;
}

/**
 * Global "confirm it's really you" dialog for sensitive actions (backups, roles and permissions, user
 * deletion, platform purge/transfer...). The API client pauses the action when the server asks for a
 * step-up, this provider shows the right prompt, and the action resumes with the proof:
 *   - account WITHOUT a passkey -> a fresh authenticator code (header X-TOTP-Code)
 *   - account WITH a passkey    -> a passkey confirmation (single-use token, header X-Step-Up-Token)
 * Mount it once, inside <AuthProvider>.
 */
export function StepUpProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const counter = useRef(0);

  useEffect(() => {
    const handler: StepUpHandler = (method, previousError) => {
      // Several sensitive calls can need a step-up at once: show one dialog at a time, in order.
      const run = queue.current.then(
        () =>
          new Promise<Record<string, string>>((resolve, reject) => {
            setPending({ id: ++counter.current, method, previousError, resolve, reject });
          }),
      );
      queue.current = run.catch(() => undefined);
      return run;
    };
    return registerStepUpHandler(handler);
  }, []);

  const finish = (headers: Record<string, string>) => {
    pending?.resolve(headers);
    setPending(null);
  };
  const cancel = () => {
    pending?.reject(new StepUpCancelledError());
    setPending(null);
  };

  return (
    <>
      {children}
      {pending?.method === "totp" && (
        <TotpPrompt key={pending.id} previousError={pending.previousError} onConfirm={(code) => finish({ "X-TOTP-Code": code })} onCancel={cancel} />
      )}
      {pending?.method === "passkey" && (
        <PasskeyPrompt key={pending.id} previousError={pending.previousError} onConfirm={(token) => finish({ "X-Step-Up-Token": token })} onCancel={cancel} />
      )}
    </>
  );
}

function TotpPrompt({
  previousError,
  onConfirm,
  onCancel,
}: {
  previousError: string | null;
  onConfirm: (code: string) => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  return (
    <Modal isOpen onClose={onCancel} title="Confirm it's you" maxWidthClass="max-w-sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === siteConfig.otpLength) onConfirm(code);
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-sm text-text-secondary">
          This action is sensitive. Enter a fresh code from your authenticator app - not the one you used to sign in.
        </p>
        {previousError && <Alert variant="error">{previousError}</Alert>}
        <Input
          label="Verification code"
          required
          mono
          inputMode="numeric"
          maxLength={siteConfig.otpLength}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          autoFocus
          className="text-center text-lg tracking-[0.4em]"
        />
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={code.length !== siteConfig.otpLength}>
            Confirm
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function PasskeyPrompt({
  previousError,
  onConfirm,
  onCancel,
}: {
  previousError: string | null;
  onConfirm: (token: string) => void;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(previousError);

  const confirm = async () => {
    setError(null);
    setBusy(true);
    try {
      const { challengeId, options } = await passkeysApi.stepUpOptions();
      const response = await getPasskey(options);
      const { stepUpToken } = await passkeysApi.stepUpVerify(challengeId, response);
      onConfirm(stepUpToken);
    } catch (err) {
      setError(
        err instanceof PasskeyCancelledError ? "Confirmation cancelled. Try again, or cancel the action." : getErrorMessage(err),
      );
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onCancel} title="Confirm with your passkey" maxWidthClass="max-w-sm">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">
          This action is sensitive. Confirm it&apos;s you with your passkey (Windows Hello, security key...).
        </p>
        {error && <Alert variant="error">{error}</Alert>}
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" size="sm" isLoading={busy} onClick={confirm} autoFocus>
            Use my passkey
          </Button>
        </div>
      </div>
    </Modal>
  );
}
