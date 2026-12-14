"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site.config";
import { useAuth } from "@/lib/auth/AuthContext";
import { PasskeysManager } from "@/components/profile/PasskeysManager";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";

/**
 * Last step of "I lost my device": the recovery code opened a RESTRICTED session (10 minutes, no refresh
 * token) whose only power is to register a new passkey and remove the lost ones. When done, sign out and
 * sign in normally with the new passkey.
 */
export default function RecoveryPasskeyPage() {
  const router = useRouter();
  const { jwt, isLoading, logout } = useAuth();
  const [registered, setRegistered] = useState(false);
  const isRecovery = jwt?.scope === "recovery";

  useEffect(() => {
    if (!isLoading && !isRecovery) router.replace("/login");
  }, [isLoading, isRecovery, router]);

  if (isLoading || !isRecovery) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-base font-bold text-white">
            {siteConfig.shortName.charAt(0)}
          </div>
          <h1 className="font-display text-2xl tracking-wide text-text-primary">Register a new passkey</h1>
          <p className="text-sm text-text-muted">
            Your recovery code was accepted. This temporary session can only add a passkey and remove the ones you lost.
          </p>
        </div>

        <PasskeysManager defaultName="New device" onRegistered={() => setRegistered(true)} />

        {registered && (
          <Alert variant="success" className="mt-4">
            New passkey saved. If your old device was lost or stolen, remove its passkey from the list above, then
            sign out and sign in with the new one.
          </Alert>
        )}

        <div className="mt-6 flex justify-end">
          <Button variant={registered ? "primary" : "secondary"} onClick={() => void logout()}>
            {registered ? "Done - sign out" : "Sign out"}
          </Button>
        </div>
      </div>
    </div>
  );
}
