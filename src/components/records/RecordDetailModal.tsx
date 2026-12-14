"use client";

import type { Field } from "@/types";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { MediaPreview } from "@/components/records/MediaPreview";
import { isUploadFieldType } from "@/lib/utils/media";
import { formatDateTime } from "@/lib/utils/format";
import { toCamelCase } from "@/lib/utils/case";

/**
 * A read-only, full-detail view of ONE record - the counterpart of the (necessarily truncated,
 * one-line-per-row) table on the records page. Nothing here is cut off: long text wraps, every
 * item of a list is shown, every uploaded file gets its real preview, not just a compact icon.
 */
export function RecordDetailModal({
  record,
  fields,
  title,
  onClose,
  onEdit,
}: {
  record: Record<string, unknown>;
  fields: Field[];
  title: string;
  onClose: () => void;
  /** Omit to hide the "Edit" shortcut (e.g. the viewer has no write access to this table). */
  onEdit?: () => void;
}) {
  return (
    <Modal isOpen onClose={onClose} title={title} maxWidthClass="max-w-2xl">
      <dl className="flex flex-col divide-y divide-border-subtle">
        {fields.map((field) => {
          const key = toCamelCase(field.column);
          return (
            <div key={field.id} className="grid grid-cols-3 gap-4 py-3 first:pt-0">
              <dt className="text-xs font-medium text-text-muted">{field.name}</dt>
              <dd className="col-span-2 break-words text-sm text-text-primary">
                <FieldValue field={field} value={record[key]} />
              </dd>
            </div>
          );
        })}
        {("publishAt" in record || "unpublishAt" in record) && (
          <>
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-text-muted">Publish at</dt>
              <dd className="col-span-2 text-sm text-text-primary">{formatDateTime(record.publishAt as string) || "—"}</dd>
            </div>
            <div className="grid grid-cols-3 gap-4 py-3">
              <dt className="text-xs font-medium text-text-muted">Unpublish at</dt>
              <dd className="col-span-2 text-sm text-text-primary">{formatDateTime(record.unpublishAt as string) || "—"}</dd>
            </div>
          </>
        )}
      </dl>

      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
        {onEdit && (
          <Button type="button" size="sm" onClick={onEdit}>
            Edit
          </Button>
        )}
      </div>
    </Modal>
  );
}

function FieldValue({ field, value }: { field: Field; value: unknown }) {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
    return <span className="text-text-muted">—</span>;
  }

  const items = field.isArray ? (Array.isArray(value) ? value : []) : [value];

  if (isUploadFieldType(field.type)) {
    return (
      <div className="flex flex-wrap gap-3">
        {items.map((item, index) => (
          <MediaPreview key={`${String(item)}-${index}`} url={String(item)} />
        ))}
      </div>
    );
  }

  if (field.type === "DATE") {
    return <>{items.map((item) => formatDateTime(String(item))).join(", ")}</>;
  }
  if (field.type === "BOOLEAN") {
    return <>{items.map((item) => (item ? "Yes" : "No")).join(", ")}</>;
  }
  if (field.type === "JSON") {
    return (
      <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-surface-raised p-2 text-xs">
        {items.map((item) => JSON.stringify(item, null, 2)).join("\n\n")}
      </pre>
    );
  }
  if (field.type === "URL") {
    return (
      <div className="flex flex-col gap-1">
        {items.map((item, index) => (
          <a key={index} href={String(item)} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
            {String(item)}
          </a>
        ))}
      </div>
    );
  }
  if (field.isArray) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, index) => (
          <span key={index} className="rounded-full border border-border-default bg-surface-raised px-2.5 py-0.5 text-xs">
            {String(item)}
          </span>
        ))}
      </div>
    );
  }
  return <>{String(value)}</>;
}
