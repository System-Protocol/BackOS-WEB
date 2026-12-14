"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { siteConfig } from "@/config/site.config";
import { authApi } from "@/lib/api";
import type { InvitationConsumeResult } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/AuthContext";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { CopyableCode } from "@/components/ui/CopyableCode";

type Step = "validating" | "invalid" | "code" | "setup" | "recovery-codes";

function ActivateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { completeSession } = useAuth();
  const toast = useToast();

  const [step, setStep] = useState<Step>("validating");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [setupInfo, setSetupInfo] = useState<InvitationConsumeResult | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStep("invalid");
      return;
    }
    authApi
      .validateInvitationToken(token)
      .then((res) => {
        setEmail(res.email);
        setStep("code");
      })
      .catch(() => setStep("invalid"));
  }, [token]);

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authApi.consumeInvitation(token, code);
      setSetupInfo(result);
      setStep("setup");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authApi.confirmMfa(email, totpCode);
      await completeSession({ accessToken: result.accessToken, refreshToken: result.refreshToken });
      setRecoveryCodes(result.recoveryCodes);
      setStep("recovery-codes");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadCodes = () => {
    const blob = new Blob([recoveryCodes.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-base font-bold text-white">
            {siteConfig.shortName.charAt(0)}
          </div>
          <h1 className="font-display text-2xl tracking-wide text-text-primary">Activate your account</h1>
        </div>

        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        {step === "validating" && (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        )}

        {step === "invalid" && (
          <Alert variant="error">
            This activation link is invalid, expired, or has already been used. Ask an administrator to send
            you a new invitation.
          </Alert>
        )}

        {step === "code" && (
          <form onSubmit={handleSubmitCode} className="flex flex-col gap-4">
            <p className="text-center text-sm text-text-muted">
              Enter the validation code sent to <span className="text-text-secondary">{email}</span>.
            </p>
            <Input
              label="Validation code"
              required
              mono
              inputMode="numeric"
              maxLength={siteConfig.otpLength}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
              className="text-center text-lg tracking-[0.4em]"
            />
            <Button type="submit" isLoading={isSubmitting}>
              Continue
            </Button>
          </form>
        )}

        {step === "setup" && setupInfo && (
          <form onSubmit={handleConfirmSetup} className="flex flex-col gap-5">
            <div className="flex flex-col items-center gap-3 rounded-lg border border-border-subtle bg-surface p-5">
              <p className="text-sm text-text-secondary">
                Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password…):
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setupInfo.qrCodeDataUrl} alt="TOTP QR code" className="h-44 w-44 rounded-md bg-white p-2" />
              <p className="text-xs text-text-muted">Or enter this key manually:</p>
              <CopyableCode value={setupInfo.manualEntryKey} />
            </div>

            <Input
              label="Code from your authenticator app"
              required
              mono
              inputMode="numeric"
              maxLength={siteConfig.otpLength}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ""))}
              className="text-center text-lg tracking-[0.4em]"
              placeholder="000000"
            />
            <Button type="submit" isLoading={isSubmitting}>
              Confirm and activate
            </Button>
          </form>
        )}

        {step === "recovery-codes" && (
          <div className="flex flex-col gap-4">
            <Alert variant="warning">
              Save these recovery codes somewhere safe. Each one can be used once to sign in if you lose access
              to your authenticator app. They will never be shown again.
            </Alert>
            <div className="grid grid-cols-2 gap-2 rounded-lg border border-border-subtle bg-surface p-4 font-mono text-sm text-text-primary">
              {recoveryCodes.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </div>
            <Button variant="secondary" onClick={handleDownloadCodes}>
              Download codes
            </Button>
            <Button
              onClick={() => {
                toast.push("Account activated.", "success");
                router.replace("/dashboard");
              }}
            >
              Continue to dashboard
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background">
          <Spinner size={28} />
        </div>
      }
    >
      <ActivateContent />
    </Suspense>
  );
}
