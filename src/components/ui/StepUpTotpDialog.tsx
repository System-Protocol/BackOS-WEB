"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Input } from "./Input";
import { Alert } from "./Alert";
import { siteConfig } from "@/config/site.config";

/**
 * Confirmation dialog for actions that require a fresh TOTP "step-up" code - currently just
 * `DELETE /users/me` (see `AuthService.verifyStepUpTotp()` on the backend). Distinct from a
 * plain `<ConfirmDialog>` because the action can't proceed on a click alone: the caller must
 * type a brand-new code from their authenticator app (not the one they used to sign in, which
 * may be minutes old and is no longer accepted).
 */
export function StepUpTotpDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  isLoading,
  error,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (totpCode: string) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  isLoading?: boolean;
  /** Server-side error from the last attempt (e.g. "invalid code"), shown inline. */
  error?: string | null;
}) {
  const [totpCode, setTotpCode] = useState("");

  const handleClose = () => {
    setTotpCode("");
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (totpCode.length !== siteConfig.otpLength) return;
    onConfirm(totpCode);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={title} maxWidthClass="max-w-sm">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">{description}</p>

        {error && <Alert variant="error">{error}</Alert>}

        <Input
          label="Verification code"
          required
          mono
          inputMode="numeric"
          maxLength={siteConfig.otpLength}
          value={totpCode}
          onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          autoFocus
          className="text-center text-lg tracking-[0.4em]"
        />
        <p className="text-xs text-text-muted">
          Enter a fresh code from your authenticator app - not the one you used to sign in.
        </p>

        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            isLoading={isLoading}
            disabled={totpCode.length !== siteConfig.otpLength}
          >
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
