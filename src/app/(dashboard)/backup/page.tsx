"use client";

import { useState } from "react";
import { backupApi, platformsApi } from "@/lib/api";
import type { DumpAllPlatformsResult } from "@/lib/api/backup";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { RequirePermission } from "@/lib/auth/RequirePermission";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatFileSize } from "@/lib/utils/format";

function BackupPageContent() {
  const toast = useToast();
  const { data: platforms } = useApiData(() => platformsApi.list(), []);

  const [selectedPlatformId, setSelectedPlatformId] = useState("");
  const [isDumpingOrchestrator, setIsDumpingOrchestrator] = useState(false);
  const [isDumpingPlatform, setIsDumpingPlatform] = useState(false);
  const [isDumpingAll, setIsDumpingAll] = useState(false);
  const [batchResult, setBatchResult] = useState<DumpAllPlatformsResult | null>(null);
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);

  const handleDumpOrchestrator = async () => {
    setIsDumpingOrchestrator(true);
    try {
      await backupApi.dumpOrchestrator();
      toast.push("Orchestrator database downloaded.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsDumpingOrchestrator(false);
    }
  };

  const handleDumpPlatform = async () => {
    if (!selectedPlatformId) return;
    const platform = platforms?.find((p) => p.id === selectedPlatformId);
    setIsDumpingPlatform(true);
    try {
      await backupApi.dumpPlatform(selectedPlatformId, platform?.slug);
      toast.push("Platform database downloaded.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsDumpingPlatform(false);
    }
  };

  const handleDumpAll = async () => {
    setIsDumpingAll(true);
    setBatchResult(null);
    try {
      const result = await backupApi.dumpAllPlatforms();
      setBatchResult(result);
      if (result.failures.length > 0) {
        toast.push(`${result.failures.length} platform(s) failed to dump - see details below.`, "error");
      } else {
        toast.push(`${result.dumps.length} platform(s) dumped successfully.`, "success");
      }
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsDumpingAll(false);
    }
  };

  const handleDownload = async (fileName: string) => {
    setDownloadingFile(fileName);
    try {
      await backupApi.download(fileName);
      // A successful download deletes the dump server-side, so drop it from the list.
      setBatchResult((prev) => (prev ? { ...prev, dumps: prev.dumps.filter((d) => d.fileName !== fileName) } : prev));
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setDownloadingFile(null);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Backup"
        description="Export raw database dumps for backup or infra-migration purposes. Each dump is a full, unfiltered export - handle downloaded files accordingly."
      />

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Orchestrator database</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center justify-between">
            <p className="text-sm text-text-muted">Dumps and downloads this application&apos;s own database.</p>
            <Button size="sm" onClick={handleDumpOrchestrator} isLoading={isDumpingOrchestrator}>
              Dump &amp; download
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Single platform</CardTitle>
          </CardHeader>
          <CardBody className="flex items-center gap-3">
            <Select value={selectedPlatformId} onChange={(e) => setSelectedPlatformId(e.target.value)} className="flex-1">
              <option value="">Choose a platform…</option>
              {(platforms ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Button
              size="sm"
              onClick={handleDumpPlatform}
              isLoading={isDumpingPlatform}
              disabled={!selectedPlatformId}
            >
              Dump &amp; download
            </Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>All platforms</CardTitle>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-muted">
                Dumps every provisioned platform database sequentially, then lets you download each one
                individually below. Any dump left undownloaded is automatically purged after a retention
                window.
              </p>
              <Button size="sm" variant="secondary" onClick={handleDumpAll} isLoading={isDumpingAll}>
                Dump all
              </Button>
            </div>

            {batchResult && (
              <div className="flex flex-col gap-3">
                {batchResult.failures.length > 0 && (
                  <Alert variant="error">
                    {batchResult.failures.length} platform(s) failed:{" "}
                    {batchResult.failures.map((f) => f.platformId).join(", ")}
                  </Alert>
                )}
                {batchResult.dumps.length === 0 ? (
                  <EmptyState title="No dumps to download" description="Nothing succeeded, or everything has already been downloaded." />
                ) : (
                  <Table>
                    <Thead>
                      <Tr>
                        <Th>File</Th>
                        <Th>Size</Th>
                        <Th />
                      </Tr>
                    </Thead>
                    <Tbody>
                      {batchResult.dumps.map((d) => (
                        <Tr key={d.fileName}>
                          <Td className="font-mono text-xs">{d.fileName}</Td>
                          <Td>{formatFileSize(d.sizeBytes)}</Td>
                          <Td>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownload(d.fileName)}
                              isLoading={downloadingFile === d.fileName}
                            >
                              Download
                            </Button>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export default function BackupPage() {
  return (
    <RequirePermission any={[PERMISSIONS.BACKUP_MANAGE]}>
      <BackupPageContent />
    </RequirePermission>
  );
}
