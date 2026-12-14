"use client";

import { useRef, useState } from "react";
import { filesApi, type FileParent } from "@/lib/api/files";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { formatFileSize } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import type { FileAsset } from "@/types";

const CATEGORY_ICON: Record<string, string> = {
  DOCUMENT: "📄",
  SPREADSHEET: "📊",
  PRESENTATION: "📽️",
  IMAGE: "🖼️",
  ARCHIVE: "🗂️",
};

/**
 * Drag-and-drop file attachment list, reused across every kind of parent a `FileAsset` can
 * attach to (a planning entry, a project, or a contract - never more than one at once, see
 * `FilesService.assertSingleParent()` on the backend). Pass exactly one of `planningEntryId`/
 * `projectId`/`contractId`.
 */
export function FileDropzone({
  planningEntryId,
  projectId,
  contractId,
  existingFiles = [],
  onUploaded,
  onDeleted,
}: {
  planningEntryId?: string;
  projectId?: string;
  contractId?: string;
  existingFiles?: FileAsset[];
  onUploaded?: (file: FileAsset) => void;
  onDeleted?: (fileId: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parent: FileParent = { planningEntryId, projectId, contractId };

  const handleFiles = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);
    setIsUploading(true);
    try {
      const uploaded = await filesApi.upload(file, parent);
      onUploaded?.(uploaded);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert variant="error">{error}</Alert>}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors ${
          isDragging ? "border-accent bg-accent-muted/20" : "border-border-default"
        }`}
      >
        {isUploading ? (
          <Spinner />
        ) : (
          <>
            <p className="text-sm text-text-secondary">Drag a file here, or</p>
            <Button size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>
              Browse files
            </Button>
            <p className="text-xs text-text-muted">PDF, Word, Excel, PowerPoint, images, or zip archives</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>

      {existingFiles.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {existingFiles.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between rounded-md border border-border-subtle bg-surface-raised px-3 py-2 text-sm"
            >
              <button
                onClick={() => void filesApi.download(file)}
                className="flex min-w-0 items-center gap-2 text-left hover:text-accent"
              >
                <span>{CATEGORY_ICON[file.category] ?? "📎"}</span>
                <span className="truncate">{file.originalName}</span>
                <span className="shrink-0 text-xs text-text-muted">{formatFileSize(file.sizeBytes)}</span>
              </button>
              {onDeleted && (
                <button
                  onClick={async () => {
                    await filesApi.delete(file.id);
                    onDeleted(file.id);
                  }}
                  className="shrink-0 text-xs text-red-400 hover:text-red-300"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
