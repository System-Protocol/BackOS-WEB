"use client";

import { useEffect, useRef, useState } from "react";
import { generatorApi } from "@/lib/api";
import { siteConfig } from "@/config/site.config";
import { useAuth } from "@/lib/auth/AuthContext";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { formatDateTime, formatRelativeToNow } from "@/lib/utils/format";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { GenerationStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Generation } from "@/types";

// Statuses of a generation that is queued or running (polled until it ends). AWAITING_APPROVAL is
// deliberately not one of them: nothing is queued or running until the owner approves it.
const ACTIVE_STATUSES = new Set(["PENDING", "RUNNING"]);

export default function PlatformGenerationsPage() {
  const {
    platform,
    members,
    refetch: refetchPlatform,
    canTriggerGeneration,
    needsGenerationApproval,
    canApproveGeneration,
    canReadGenerations,
  } = usePlatformDetail();
  const { jwt } = useAuth();
  const toast = useToast();

  const { data: generations, isLoading, error, refetch } = useApiData(() => generatorApi.list(platform.id), [platform.id]);

  const [isTriggering, setIsTriggering] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [liveGeneration, setLiveGeneration] = useState<Generation | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const startPolling = (generationId: string) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const gen = await generatorApi.getById(platform.id, generationId);
        setLiveGeneration(gen);
        if (!ACTIVE_STATUSES.has(gen.status)) {
          stopPolling();
          await refetch();
          await refetchPlatform();
          toast.push(gen.status === "SUCCESS" ? "Generation completed successfully." : "Generation failed.", gen.status === "SUCCESS" ? "success" : "error");
        }
      } catch {
        stopPolling();
      }
    }, siteConfig.generationPollingIntervalMs);
  };

  useEffect(() => {
    const active = generations?.find((g) => ACTIVE_STATUSES.has(g.status));
    if (active) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiveGeneration(active);
      startPolling(active.id);
    }
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generations]);

  const handleTrigger = async () => {
    setIsTriggering(true);
    try {
      const result = await generatorApi.trigger(platform.id);

      // An ADMIN's generation is only a REQUEST until the owner approves it: nothing runs yet, so
      // there is nothing to follow live - the request just shows up in the "awaiting approval" card.
      if (result.status === "AWAITING_APPROVAL") {
        toast.push("Generation requested. The platform owner must approve it before it runs.", "info");
        await refetch();
        return;
      }

      toast.push("Generation started.", "success");
      const gen = await generatorApi.getById(platform.id, result.generationId);
      setLiveGeneration(gen);
      startPolling(result.generationId);
      await refetch();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsTriggering(false);
    }
  };

  /** Owner approves: the job is queued and starts, so follow it live like a direct run. */
  const handleApprove = async (generationId: string) => {
    setIsDeciding(true);
    try {
      await generatorApi.approve(platform.id, generationId);
      toast.push("Generation approved and started.", "success");
      const gen = await generatorApi.getById(platform.id, generationId);
      setLiveGeneration(gen);
      startPolling(generationId);
      await refetch();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      await refetch();
    } finally {
      setIsDeciding(false);
    }
  };

  const handleReject = async (generationId: string) => {
    setIsDeciding(true);
    try {
      await generatorApi.reject(platform.id, generationId);
      toast.push("Generation request rejected.", "info");
      await refetch();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsDeciding(false);
    }
  };

  /** The requester withdraws their own request before the owner decides (never queued, so harmless). */
  const handleCancelRequest = async (generationId: string) => {
    setIsDeciding(true);
    try {
      await generatorApi.cancel(platform.id, generationId);
      toast.push("Generation request cancelled.", "info");
      await refetch();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsDeciding(false);
    }
  };

  const isGenerating = liveGeneration ? ACTIVE_STATUSES.has(liveGeneration.status) : false;

  // Reached by typing the URL: the tab is hidden for everyone else, and the server refuses anyway.
  if (!canReadGenerations) {
    return <Alert variant="info">Generation history is reserved to the platform owner and its ADMIN.</Alert>;
  }

  const awaiting = generations?.find((g) => g.status === "AWAITING_APPROVAL") ?? null;
  const requester = awaiting ? members.find((m) => m.userId === awaiting.triggeredById) : null;
  const requesterName = requester ? `${requester.user.firstName} ${requester.user.lastName}` : "An administrator";
  const isMyRequest = awaiting !== null && awaiting.triggeredById === jwt?.userId;

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-text-muted">Provisions a dedicated database, writes the project, installs, migrates, and builds.</p>
        {canTriggerGeneration && (
          <Button size="sm" onClick={handleTrigger} isLoading={isTriggering} disabled={isGenerating || awaiting !== null}>
            {isGenerating ? "Generating…" : needsGenerationApproval ? "Request generation" : "Run generation"}
          </Button>
        )}
        {isGenerating && (
          <Button variant="danger" size="sm"
            onClick={async () => {
              if (!liveGeneration) return;
              await generatorApi.cancel(platform.id, liveGeneration.id);
              toast.push('Cancellation requested.', 'info');
            }}
          >
            Cancel
          </Button>
        )}
      </div>

      {awaiting && (
        <Alert variant="warning" className="mb-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Generation awaiting the owner&apos;s approval</p>
              <p className="text-xs opacity-80">
                {requesterName} requested it on {formatDateTime(awaiting.startedAt)}. Nothing runs until the owner approves.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {canApproveGeneration && (
                <>
                  <Button size="sm" isLoading={isDeciding} onClick={() => handleApprove(awaiting.id)}>
                    Approve and run
                  </Button>
                  <Button variant="danger" size="sm" disabled={isDeciding} onClick={() => handleReject(awaiting.id)}>
                    Reject
                  </Button>
                </>
              )}
              {isMyRequest && !canApproveGeneration && (
                <Button variant="ghost" size="sm" isLoading={isDeciding} onClick={() => handleCancelRequest(awaiting.id)}>
                  Cancel request
                </Button>
              )}
            </div>
          </div>
        </Alert>
      )}

      {liveGeneration && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Live generation</CardTitle>
            <GenerationStatusBadge status={liveGeneration.status} />
          </CardHeader>
          <CardBody>
            <pre className="max-h-80 overflow-y-auto rounded-md bg-background p-3 font-mono text-xs text-text-secondary whitespace-pre-wrap">
              {liveGeneration.logs || "Waiting for the first logs…"}
            </pre>
            {liveGeneration.errorMsg && (
              <Alert variant="error" className="mt-3">
                {liveGeneration.errorMsg}
              </Alert>
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <CardBody className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Spinner />
            </div>
          ) : error ? (
            <div className="p-5">
              <Alert variant="error">{error}</Alert>
            </div>
          ) : !generations || generations.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No generation run yet" />
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {generations.map((gen) => (
                <li key={gen.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <p className="text-text-primary">{formatDateTime(gen.startedAt)}</p>
                    <p className="text-xs text-text-muted">
                      {gen.status === "AWAITING_APPROVAL"
                        ? "Waiting for the owner's approval"
                        : gen.finishedAt
                          ? `Finished ${formatRelativeToNow(gen.finishedAt)}`
                          : "In progress…"}
                      {gen.approvedAt ? ` · approved ${formatRelativeToNow(gen.approvedAt)}` : ""}
                    </p>
                  </div>
                  <GenerationStatusBadge status={gen.status} />
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
