"use client";

import { useEffect, useRef, useState } from "react";
import { generatorApi, type RuntimeStatusResponse } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { formatDateTime, formatRelativeToNow } from "@/lib/utils/format";
import { siteConfig } from "@/config/site.config";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { RuntimeStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

const POLL_INTERVAL_MS = 4000;
const LOG_POLL_INTERVAL_MS = 3000;

/**
 * Lets a platform member see and control the lifecycle of their platform's generated backend
 * process directly from BackOS: start it, stop it, watch its health, and tail its logs -
 * without needing shell access to the host machine.
 */
export default function PlatformRuntimePage() {
  const { platform, canManageRuntime } = usePlatformDetail();
  const toast = useToast();

  const [status, setStatus] = useState<RuntimeStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);

  const [logs, setLogs] = useState<string>("");
  const [logsError, setLogsError] = useState<string | null>(null);
  const logsBoxRef = useRef<HTMLPreElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isExportingManifest, setIsExportingManifest] = useState(false);

  const canStartPlatform = platform.status === "ACTIVE";

  const refreshStatus = async () => {
    try {
      const result = await generatorApi.getRuntimeStatus(platform.id);
      setStatus(result);
      setStatusError(null);
    } catch (err) {
      setStatusError(getErrorMessage(err));
    } finally {
      setIsLoadingStatus(false);
    }
  };

  const refreshLogs = async () => {
    try {
      const result = await generatorApi.getRuntimeLogs(platform.id, 300);
      setLogs(result.logs);
      setLogsError(null);
    } catch (err) {
      setLogsError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    void refreshStatus();
    void refreshLogs();
    const statusInterval = setInterval(refreshStatus, POLL_INTERVAL_MS);
    const logsInterval = setInterval(refreshLogs, LOG_POLL_INTERVAL_MS);
    return () => {
      clearInterval(statusInterval);
      clearInterval(logsInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform.id]);

  useEffect(() => {
    if (autoScroll && logsBoxRef.current) {
      logsBoxRef.current.scrollTop = logsBoxRef.current.scrollHeight;
    }
  }, [logs, autoScroll]);

  const handleStart = async () => {
    setIsStarting(true);
    try {
      await generatorApi.startRuntime(platform.id);
      toast.push("Starting the backend…", "success");
      await refreshStatus();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsStarting(false);
    }
  };

  const handleStop = async () => {
    setIsStopping(true);
    try {
      await generatorApi.stopRuntime(platform.id);
      toast.push("Backend stopped.", "success");
      await refreshStatus();
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsStopping(false);
    }
  };

  const handleExportManifest = async () => {
    setIsExportingManifest(true);
    try {
      await generatorApi.exportApiManifest(platform.id, platform.slug);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsExportingManifest(false);
    }
  };

  const apiDocsUrl = `${siteConfig.generatedGatewayUrl}/${platform.slug}/docs`;
  const isBackendReachable = status?.status === "RUNNING";

  return (
    <div className="flex flex-col gap-4">
      {!canStartPlatform && (
        <Alert variant="warning">
          This platform hasn&apos;t been generated successfully yet — head to the Generations tab first.
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardBody>
          {isLoadingStatus ? (
            <div className="flex justify-center py-8">
              <Spinner />
            </div>
          ) : statusError ? (
            <Alert variant="error">{statusError}</Alert>
          ) : status ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <RuntimeStatusBadge status={status.status} />
                {status.status === "RUNNING" && (
                  <span className={`text-xs ${status.healthy ? "text-success" : "text-warning"}`}>
                    {status.healthy ? "● Healthy" : "● Health check not responding"}
                  </span>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
                <div>
                  <dt className="text-text-muted">PID</dt>
                  <dd className="font-mono text-text-secondary">{status.pid ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Internal port</dt>
                  <dd className="font-mono text-text-secondary">{status.port ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Started</dt>
                  <dd className="text-text-secondary">{status.startedAt ? formatRelativeToNow(status.startedAt) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Since</dt>
                  <dd className="text-text-secondary">{status.startedAt ? formatDateTime(status.startedAt) : "—"}</dd>
                </div>
              </dl>

              {canManageRuntime && (
                <div className="flex gap-2">
                  {status.status === "RUNNING" || status.status === "STARTING" ? (
                    <Button variant="danger" size="sm" onClick={handleStop} isLoading={isStopping}>
                      Stop backend
                    </Button>
                  ) : (
                    <Button size="sm" onClick={handleStart} isLoading={isStarting} disabled={!canStartPlatform}>
                      Start backend
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>API</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-wrap items-center gap-3">
          <p className="flex-1 text-sm text-text-muted">
            {isBackendReachable
              ? "Browse the interactive documentation, or export every route and its request/response shapes as JSON."
              : "The interactive docs need the backend to be running. The exported manifest works either way — it's computed from this platform's entity/field definitions."}
          </p>
          <a
            href={apiDocsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={!isBackendReachable ? "pointer-events-none" : undefined}
            tabIndex={isBackendReachable ? undefined : -1}
          >
            <Button variant="secondary" size="sm" disabled={!isBackendReachable}>
              Open API docs ↗
            </Button>
          </a>
          <Button variant="secondary" size="sm" onClick={handleExportManifest} isLoading={isExportingManifest}>
            Export API manifest
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Logs</CardTitle>
            <label className="flex items-center gap-1.5 text-xs text-text-muted">
              <input
                type="checkbox"
                checked={autoScroll}
                onChange={(e) => setAutoScroll(e.target.checked)}
                className="accent-accent"
              />
              Auto-scroll
            </label>
          </div>
        </CardHeader>
        <CardBody>
          {logsError ? (
            <Alert variant="error">{logsError}</Alert>
          ) : !logs ? (
            <EmptyState title="No log output yet" description="Logs will appear here once the backend has run at least once." />
          ) : (
            <pre
              ref={logsBoxRef}
              className="max-h-96 overflow-auto rounded-md bg-black/40 p-3 font-mono text-xs leading-relaxed text-text-secondary"
            >
              {logs}
            </pre>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
