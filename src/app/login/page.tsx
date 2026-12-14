"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { siteConfig } from "@/config/site.config";
import { authApi, passkeysApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { PasskeyCancelledError, getPasskey, isPasskeySupported } from "@/lib/auth/webauthn";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";

type Step = "loginIdentifier" | "code";

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading, completeSession } = useAuth();
  const toast = useToast();

  const [step, setStep] = useState<Step>("loginIdentifier");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) router.replace("/dashboard");
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPasskeySupported(isPasskeySupported());
  }, []);

  // Passwordless sign-in: the passkey itself identifies the account, no identifier to type.
  const handlePasskeyLogin = async () => {
    setError(null);
    setIsPasskeyLoading(true);
    try {
      const { challengeId, options } = await passkeysApi.loginOptions();
      const response = await getPasskey(options);
      const tokens = await passkeysApi.loginVerify(challengeId, response);
      await completeSession(tokens);
      toast.push("Signed in successfully.", "success");
      router.replace("/dashboard");
    } catch (err) {
      if (!(err instanceof PasskeyCancelledError)) setError(getErrorMessage(err));
    } finally {
      setIsPasskeyLoading(false);
    }
  };

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) return;
    setStep("code");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const tokens = await authApi.login(loginIdentifier.trim(), totpCode);
      await completeSession(tokens);
      toast.push("Signed in successfully.", "success");
      router.replace("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-base font-bold text-white">
            {siteConfig.shortName.charAt(0)}
          </div>
          <h1 className="font-display text-2xl tracking-wide text-text-primary">{siteConfig.name}</h1>
          <p className="text-sm text-text-muted">
            {step === "loginIdentifier"
              ? "Sign in with your passkey, or with your work email or username."
              : "Enter the code from your authenticator app."}
          </p>
        </div>

        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        {step === "loginIdentifier" && passkeySupported && (
          <>
            <Button type="button" onClick={handlePasskeyLogin} isLoading={isPasskeyLoading} className="w-full">
              Sign in with a passkey
            </Button>
            <div className="my-5 flex items-center gap-3 text-xs text-text-muted">
              <span className="h-px flex-1 bg-border-default" />
              or use an authenticator code
              <span className="h-px flex-1 bg-border-default" />
            </div>
          </>
        )}

        {step === "loginIdentifier" ? (
          <form onSubmit={handleContinue} className="flex flex-col gap-4">
            <Input
              label="Email or username"
              required
              value={loginIdentifier}
              onChange={(e) => setLoginIdentifier(e.target.value)}
              placeholder="you@example.com"
              autoFocus
            />
            <Button type="submit" className="mt-1">
              Continue
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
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
            <Button type="submit" isLoading={isSubmitting}>
              Sign in
            </Button>
            <p className="text-center text-xs text-text-muted">
              Already registered a passkey? Authenticator codes no longer work for your account: go back and use the
              passkey button.
            </p>
            <button
              type="button"
              onClick={() => {
                setStep("loginIdentifier");
                setTotpCode("");
                setError(null);
              }}
              className="text-sm text-text-muted hover:text-text-secondary"
            >
              ← Use a different account
            </button>
          </form>
        )}

        <div className="mt-6 flex flex-col items-center gap-1 text-xs text-text-muted">
          <Link href="/login/recovery" className="hover:text-text-secondary">
            Lost access to your authenticator?
          </Link>
          <p>Don&apos;t have an account? Ask an administrator to create one for you.</p>
        </div>
      </div>
    </div>
  );
}
