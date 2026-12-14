"use client";

import { useEffect, useState } from "react";
import { generatedAdminApi } from "@/lib/api/generated-admin";
import { useGeneratedSession } from "@/lib/hooks/useGeneratedSession";
import { Badge } from "@/components/ui/Badge";

/**
 * Whether a BackOS user holds an internal (administrator) account on ONE platform's generated
 * backend - shown on the user's own detail page, next to each platform they're linked to.
 *
 * This is necessarily opportunistic, not a full "which backends does this person have an account
 * on" report: internal accounts live in each generated backend's own database, not in BackOS, and
 * checking one requires an internal session on THAT backend (see `GeneratedSessionPanel`) - there
 * is no BackOS-wide account to check them all with. So this only shows real status for a platform
 * you (the viewer) already happen to be signed in to; for every other platform it invites you to
 * check from that platform's own Users tab instead of guessing.
 */
export function PlatformInternalAccountStatus({ platformSlug, username }: { platformSlug: string; username: string }) {
  const session = useGeneratedSession(platformSlug);
  const [status, setStatus] = useState<"loading" | "active" | "revoked" | "none" | "error" | null>(null);

  useEffect(() => {
    if (!session) {
      setStatus(null);
      return;
    }
    let cancelled = false;
    setStatus("loading");
    generatedAdminApi
      .listInternalAccounts(platformSlug)
      .then((accounts) => {
        if (cancelled) return;
        const match = accounts.find((a) => a.username.toLowerCase() === username.toLowerCase());
        setStatus(!match ? "none" : match.isActive ? "active" : "revoked");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [platformSlug, username, Boolean(session)]);

  if (!session) {
    return <span className="text-xs text-text-muted">Sign in on this platform&apos;s Users tab to check internal access.</span>;
  }
  if (status === "loading" || status === null) return <span className="text-xs text-text-muted">Checking…</span>;
  if (status === "error") return <span className="text-xs text-text-muted">Couldn&apos;t check.</span>;

  return (
    <Badge tone={status === "active" ? "success" : status === "revoked" ? "neutral" : "neutral"}>
      {status === "active" ? "Internal: active" : status === "revoked" ? "Internal: revoked" : "No internal account"}
    </Badge>
  );
}
