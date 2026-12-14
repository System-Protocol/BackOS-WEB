"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { siteConfig } from "@/config/site.config";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";

export default function RecoveryLoginPage() {
  const router = useRouter();
  const { completeSession, completeRecoverySession } = useAuth();
  const toast = useToast();

  const [identifier, setIdentifier] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const result = await authApi.loginWithRecovery(identifier.trim(), recoveryCode.trim());
      if ("recoveryOnly" in result) {
        // The account owns passkeys: a recovery code only lets you register a new one (restricted session).
        completeRecoverySession(result.accessToken);
        toast.push("Recovery code accepted. Register a new passkey to finish.", "success");
        router.replace("/recovery/passkey");
        return;
      }
      await completeSession(result);
      toast.push("Signed in with a recovery code.", "success");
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
          <h1 className="font-display text-2xl tracking-wide text-text-primary">Account recovery</h1>
          <p className="text-sm text-text-muted">
            Use one of the one-time recovery codes you saved when you set up your authenticator.
          </p>
        </div>

        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Email or username"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            autoFocus
          />
          <Input
            label="Recovery code"
            required
            mono
            value={recoveryCode}
            onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
            placeholder="XXXX-XXXX"
          />
          <Button type="submit" isLoading={isSubmitting}>
            Sign in
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-text-muted">
          <Link href="/login" className="hover:text-text-secondary">
            ← Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
