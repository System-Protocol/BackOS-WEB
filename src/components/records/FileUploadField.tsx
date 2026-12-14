"use client";

import { useRef, useState } from "react";
import {
  uploadToGeneratedBackend,
  acceptedMimeTypes,
  GeneratedUploadError,
  GeneratedBackendUnreachableError,
  GeneratedEntityProtectedError,
  GeneratedSignInRequiredError,
} from "@/lib/api/generated-records";
import { MediaPreview } from "@/components/records/MediaPreview";
import { fileNameFromUrl } from "@/lib/utils/media";
import { Spinner } from "@/components/ui/Spinner";
import { Button } from "@/components/ui/Button";
import type { FieldType } from "@/types";

type UploadKind = Extract<FieldType, "IMAGE" | "FILE" | "VIDEO" | "MEDIA">;

const NOUN: Record<UploadKind, string> = {
  IMAGE: "image",
  FILE: "file",
  VIDEO: "video",
  MEDIA: "image or video",
};

const HINT: Record<UploadKind, string> = {
  IMAGE: "JPEG, PNG, GIF or WEBP - up to 5 MB.",
  FILE: "An image or a PDF - up to 5 MB.",
  VIDEO: "MP4, WEBM or MOV - up to 100 MB.",
  MEDIA: "Images (up to 5 MB) or videos (up to 100 MB).",
};

/**
 * Drives an actual "choose a file" upload for an `IMAGE` / `FILE` / `VIDEO` / `MEDIA` field, instead
 * of asking the user to paste a URL by hand. On selection, the file is immediately uploaded to the
 * platform's own generated backend (`uploadToGeneratedBackend`); once that resolves, the returned
 * public URL becomes the field's value - the rest of the record form treats it exactly like a plain
 * string sent to the entity's create/update endpoint.
 *
 * Uploading needs an INTERNAL session on the generated backend (see `GeneratedSessionPanel`).
 */
export function FileUploadField({
  platformSlug,
  label,
  kind,
  value,
  onChange,
  error,
  requireSession = true,
}: {
  platformSlug: string;
  label: string;
  kind: UploadKind;
  value: string | undefined;
  onChange: (url: string | undefined) => void;
  error?: string;
  /** False for a platform without the Auth & User service, whose uploads are not gated by a sign-in. */
  requireSession?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);
    try {
      const url = await uploadToGeneratedBackend(platformSlug, file, kind, { requireSession });
      onChange(url);
    } catch (err) {
      setUploadError(describeUploadError(err));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-secondary">{label}</span>

      <div className="flex items-center gap-3">
        {value && <MediaPreview url={value} />}

        <input
          ref={inputRef}
          type="file"
          accept={acceptedMimeTypes(kind).join(",")}
          onChange={handleFileChange}
          className="hidden"
        />

        <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()} isLoading={isUploading}>
          {value ? "Replace" : `Upload ${NOUN[kind]}`}
        </Button>

        {value && !isUploading && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="text-xs text-text-muted hover:text-danger"
          >
            Remove
          </button>
        )}

        {isUploading && <Spinner size={16} />}
      </div>

      <p className="text-xs text-text-muted">{HINT[kind]}</p>
      {(uploadError || error) && <p className="text-xs text-danger">{uploadError ?? error}</p>}
    </div>
  );
}

/**
 * The ARRAY version: a gallery of uploaded files - e.g. an "illustration" field of type `MEDIA`
 * mixing images and videos. Several files can be chosen at once; the generated backend takes ONE
 * file per request, so they are uploaded one after the other and each URL is added to the list as
 * soon as it is stored. A file that fails (wrong type, too large, storage full...) does not stop
 * the others: the reasons are listed at the end. Items can be reordered and removed.
 */
export function FileGalleryField({
  platformSlug,
  label,
  kind,
  value,
  onChange,
  error,
  requireSession = true,
}: {
  platformSlug: string;
  label: string;
  kind: UploadKind;
  value: string[];
  onChange: (urls: string[]) => void;
  error?: string;
  requireSession?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const isUploading = progress !== null;

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    setUploadErrors([]);
    setProgress({ done: 0, total: files.length });

    // Accumulated locally: `value` is a snapshot from the render that started the upload.
    let current = [...value];
    const failures: string[] = [];

    for (let index = 0; index < files.length; index++) {
      const file = files[index];
      try {
        const url = await uploadToGeneratedBackend(platformSlug, file, kind, { requireSession });
        current = [...current, url];
        onChange(current);
      } catch (err) {
        failures.push(`${file.name}: ${describeUploadError(err)}`);
        // Without a session, every remaining file would fail the same way.
        if (err instanceof GeneratedSignInRequiredError || err instanceof GeneratedBackendUnreachableError) break;
      }
      setProgress({ done: index + 1, total: files.length });
    }

    setProgress(null);
    setUploadErrors(failures);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-text-secondary">{label}</span>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-3" aria-label={`${label} - ${value.length} item${value.length === 1 ? "" : "s"}`}>
          {value.map((url, index) => (
            <li key={`${url}-${index}`} className="flex flex-col items-start gap-1">
              <MediaPreview url={url} />
              <span className="max-w-[10rem] truncate text-[10px] text-text-muted" title={fileNameFromUrl(url)}>
                {fileNameFromUrl(url)}
              </span>
              <span className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={isUploading || index === 0}
                  aria-label="Move earlier"
                  className="text-text-muted hover:text-text-primary disabled:opacity-30"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={isUploading || index === value.length - 1}
                  aria-label="Move later"
                  className="text-text-muted hover:text-text-primary disabled:opacity-30"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  disabled={isUploading}
                  className="text-text-muted hover:text-danger disabled:opacity-30"
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={acceptedMimeTypes(kind).join(",")}
          onChange={handleFilesChange}
          className="hidden"
        />
        <Button type="button" variant="ghost" size="sm" onClick={() => inputRef.current?.click()} disabled={isUploading}>
          {value.length > 0 ? `Add more (${NOUN[kind]})` : `Upload ${NOUN[kind]}s`}
        </Button>
        {progress && (
          <span className="flex items-center gap-2 text-xs text-text-muted" role="status">
            <Spinner size={16} /> Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          </span>
        )}
      </div>

      <p className="text-xs text-text-muted">{HINT[kind]} You can select several files at once.</p>

      {uploadErrors.length > 0 && (
        <ul className="text-xs text-danger" role="alert">
          {uploadErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

function describeUploadError(err: unknown): string {
  if (
    err instanceof GeneratedUploadError ||
    err instanceof GeneratedBackendUnreachableError ||
    err instanceof GeneratedEntityProtectedError ||
    err instanceof GeneratedSignInRequiredError
  ) {
    return err.message;
  }
  return "This file couldn't be uploaded. Please try again.";
}
