import { apiClient } from "./client";

/**
 * Centralizes every HTTP call to the backend's `/backup` resource. Mirrors `BackupController`
 * one-to-one. Every route here requires the `backup.manage` permission - see
 * `PERMISSIONS.BACKUP_MANAGE` - and is intended for infra operators, not regular platform
 * owners/admins (a database dump is a full, unfiltered export).
 */

export interface BackupDumpSummary {
  fileName: string;
  sizeBytes: number;
  createdAt: string;
}

export interface BackupFailure {
  platformId: string;
  error: string;
}

export interface DumpAllPlatformsResult {
  dumps: BackupDumpSummary[];
  failures: BackupFailure[];
}

export const backupApi = {
  /** Dumps and immediately downloads the orchestrator's own database. */
  dumpOrchestrator: () => apiClient.downloadPost("/backup/orchestrator", undefined, "orchestrator-backup.sql.gz"),

  /** Dumps and immediately downloads a single platform's own database. */
  dumpPlatform: (platformId: string, platformSlug?: string) =>
    apiClient.downloadPost(`/backup/platforms/${platformId}`, undefined, `${platformSlug ?? platformId}-backup.sql.gz`),

  /**
   * Dumps every provisioned platform database sequentially. Does NOT download anything itself -
   * returns a summary so the caller can then download each successful dump individually via
   * `download()` below.
   */
  dumpAllPlatforms: () => apiClient.post<DumpAllPlatformsResult>("/backup/platforms"),

  /** Downloads (and the backend then deletes) a dump previously produced by `dumpAllPlatforms()`. */
  download: (fileName: string) => apiClient.download(`/backup/download?fileName=${encodeURIComponent(fileName)}`, fileName),
};
