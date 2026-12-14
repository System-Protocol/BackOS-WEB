"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { entitiesApi, relationsApi, platformServicesApi } from "@/lib/api";
import {
  generatedRecordsApi,
  GeneratedBackendUnreachableError,
  GeneratedEntityProtectedError,
  GeneratedRecordValidationError,
  GeneratedSignInRequiredError,
  GeneratedUploadError,
} from "@/lib/api/generated-records";
import { useGeneratedSession } from "@/lib/hooks/useGeneratedSession";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { toCamelCase } from "@/lib/utils/case";
import { formatDateTime } from "@/lib/utils/format";
import { isUploadFieldType } from "@/lib/utils/media";
import { computeWritableRelationFields } from "@/lib/utils/relations";
import { PageHeader } from "@/components/layout/PageHeader";
import { DynamicFieldForm } from "@/components/records/DynamicFieldForm";
import { GeneratedSessionPanel } from "@/components/records/GeneratedSessionPanel";
import { MediaPreview } from "@/components/records/MediaPreview";
import { RecordDetailModal } from "@/components/records/RecordDetailModal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SearchInput } from "@/components/ui/SearchInput";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Field } from "@/types";

type Record_ = Record<string, unknown> & { id: string; createdAt?: string };

export default function EntityRecordsPage() {
  const { platform, canManageStructure } = usePlatformDetail();
  const { entityId } = useParams<{ entityId: string }>();
  const toast = useToast();

  const { data: entity, isLoading: entityLoading, error: entityError } = useApiData(
    () => entitiesApi.getById(platform.id, entityId),
    [platform.id, entityId],
  );

  // Needed to know which of this entity's fields are actually relations (foreign keys / M2M),
  // so the record form can offer a picker for them instead of silently omitting them - a
  // relation's scalar FK is always required by the generated backend's own CreateDto (see
  // `computeWritableRelationFields`), so leaving it out of the form would make every "New
  // record" submission on a related entity fail with a validation error the form never warned
  // about.
  const { data: relations } = useApiData(() => relationsApi.list(platform.id), [platform.id]);
  const relationFields = useMemo(
    () => (relations && entity ? computeWritableRelationFields(relations, entity.id) : []),
    [relations, entity],
  );

  // Whether the platform has the "Auth & User" service at all - without it there is no sign-in
  // on the generated backend, and nothing on this page is gated by one.
  const { data: enabledServices } = useApiData(() => platformServicesApi.list(platform.id), [platform.id]);
  const authEnabled = enabledServices ? enabledServices.some((service) => service.serviceKey === "auth-user") : null;

  // The internal session on the generated backend (BackOS username + authenticator code) - see
  // `GeneratedSessionPanel`. Kept in sync with the panel and with silent token refreshes.
  const session = useGeneratedSession(platform.slug);

  // Whether this page needs that session. On the generated backend, internal accounts are the only
  // ones allowed to: read/write a PROTECTED table (any of the four flags), see the UNPUBLISHED
  // records of a SCHEDULABLE table, and UPLOAD files (any IMAGE / VIDEO / MEDIA / FILE field).
  const hasUploadFields = Boolean(entity && entity.fields?.some((f) => !f.isArchived && isUploadFieldType(f.type)));
  const needsGeneratedAuth = Boolean(
    authEnabled &&
      entity &&
      (entity.authProtectRead ||
        entity.authProtectCreate ||
        entity.authProtectUpdate ||
        entity.authProtectDelete ||
        entity.isSchedulable ||
        hasUploadFields),
  );

  const [records, setRecords] = useState<Record_[] | null>(null);
  const [isLoadingRecords, setIsLoadingRecords] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const isPlatformRunnable = platform.status === "ACTIVE";
  const isProtectedForRead = entity?.authProtectRead ?? false;
  const isBlockedForRead = isProtectedForRead && !session;

  const loadRecords = async () => {
    if (!entity || !isPlatformRunnable || isBlockedForRead) {
      setIsLoadingRecords(false);
      return;
    }
    setIsLoadingRecords(true);
    setLoadError(null);
    try {
      // A schedulable table's unpublished records (scheduled for later, or expired) are only returned
      // to an internal session - without one, only the published records come back.
      const data = await generatedRecordsApi.list<Record_>(platform.slug, entity.tableName, {
        includeUnpublished: entity.isSchedulable,
      });
      setRecords(data);
    } catch (err) {
      setLoadError(describeError(err));
    } finally {
      setIsLoadingRecords(false);
    }
  };

  useEffect(() => {
    void loadRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity?.id, platform.slug, isPlatformRunnable, isBlockedForRead, Boolean(session)]);

  const activeFields = useMemo(
    () => (entity?.fields ?? []).filter((f) => !f.isArchived).sort((a, b) => a.order - b.order),
    [entity],
  );

  const filtered = useMemo(() => {
    if (!records) return [];
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter((record) => JSON.stringify(record).toLowerCase().includes(q));
  }, [records, query]);

  const [modalRecord, setModalRecord] = useState<Record_ | "new" | null>(null);
  const [viewTarget, setViewTarget] = useState<Record_ | null>(null);
  const [formValues, setFormValues] = useState<Record<string, unknown>>({});
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Record_ | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const openCreate = () => {
    setFormValues({});
    setFormErrors({});
    setModalRecord("new");
  };
  const openEdit = (record: Record_) => {
    setFormValues(record);
    setFormErrors({});
    setModalRecord(record);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entity) return;

    // A required ARRAY field must hold at least one item (the backend refuses an empty one).
    const missingLists: Record<string, string> = {};
    for (const field of activeFields) {
      if (!field.isArray || !field.required) continue;
      const items = formValues[toCamelCase(field.column)];
      if (!Array.isArray(items) || items.length === 0) missingLists[toCamelCase(field.column)] = "Add at least one item.";
    }
    if (Object.keys(missingLists).length > 0) {
      setFormErrors(missingLists);
      return;
    }

    setIsSaving(true);
    setFormErrors({});
    try {
      if (modalRecord === "new") {
        await generatedRecordsApi.create(platform.slug, entity.tableName, formValues);
        toast.push("Record created.", "success");
      } else if (modalRecord) {
        await generatedRecordsApi.update(platform.slug, entity.tableName, modalRecord.id, formValues);
        toast.push("Record updated.", "success");
      }
      setModalRecord(null);
      await loadRecords();
    } catch (err) {
      toast.push(describeError(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!entity || !deleteTarget) return;
    setIsDeleting(true);
    try {
      await generatedRecordsApi.remove(platform.slug, entity.tableName, deleteTarget.id);
      toast.push("Record deleted.", "success");
      setDeleteTarget(null);
      await loadRecords();
    } catch (err) {
      toast.push(describeError(err), "error");
    } finally {
      setIsDeleting(false);
    }
  };

  if (entityLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (entityError || !entity) return <Alert variant="error">{entityError ?? "This table could not be found."}</Alert>;

  return (
    <div>
      <PageHeader
        backHref={`/platforms/${platform.id}/entities/${entity.id}`}
        backLabel="Back to table settings"
        title={`${entity.name} — data`}
        description={`Browse and edit the actual rows stored in "${entity.tableName}" on the generated backend.`}
        action={
          isPlatformRunnable && (!entity.authProtectCreate || session) ? (
            <Button size="sm" onClick={openCreate} disabled={activeFields.length === 0}>
              New {entity.name.toLowerCase()}
            </Button>
          ) : undefined
        }
        search={
          records && records.length > 0 ? (
            <SearchInput value={query} onChange={setQuery} placeholder="Search records…" />
          ) : undefined
        }
      />

      {isPlatformRunnable && needsGeneratedAuth && (
        <div className="mb-4">
          <GeneratedSessionPanel
            platformSlug={platform.slug}
            description={
              entity.isSchedulable && !isProtectedForRead
                ? "Without signing in, only the PUBLISHED records are shown. Sign in to this platform's backend (separate from your BackOS session) to also see the scheduled and expired ones, and to add or change data and upload files."
                : undefined
            }
          />
        </div>
      )}

      {!isPlatformRunnable ? (
        <Alert variant="warning">
          This platform hasn&apos;t been generated successfully yet. Data entry becomes available once its status is
          Active — check the Generations tab.
        </Alert>
      ) : isBlockedForRead ? null : activeFields.length === 0 ? (
        <EmptyState title="No fields defined yet" description="Add fields to this table before entering data." />
      ) : isLoadingRecords ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : loadError ? (
        <Alert variant="error">{loadError}</Alert>
      ) : !records || records.length === 0 ? (
        <EmptyState
          title="No records yet"
          description={`Add the first ${entity.name.toLowerCase()} entry.`}
          action={
            !entity.authProtectCreate || session ? (
              <Button size="sm" onClick={openCreate}>
                New {entity.name.toLowerCase()}
              </Button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" description="Try a different search term." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                {activeFields.map((field) => (
                  <Th key={field.id}>{field.name}</Th>
                ))}
                {entity.isSchedulable && <Th>Visibility</Th>}
                <Th></Th>
              </tr>
            </Thead>
            <Tbody>
              {filtered.map((record) => (
                <Tr key={record.id}>
                  {activeFields.map((field) => (
                    <Td key={field.id} className="max-w-xs truncate text-text-secondary">
                      <RecordCellValue record={record} field={field} />
                    </Td>
                  ))}
                  {entity.isSchedulable && (
                    <Td>
                      <PublicationBadge record={record} />
                    </Td>
                  )}
                  <Td>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setViewTarget(record)}>
                        View
                      </Button>
                      {(!entity.authProtectUpdate || session) && (
                        <Button variant="ghost" size="sm" onClick={() => openEdit(record)}>
                          Edit
                        </Button>
                      )}
                      {(!entity.authProtectDelete || session) && (
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(record)}>
                          Delete
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      <Modal
        isOpen={modalRecord !== null}
        onClose={() => setModalRecord(null)}
        title={modalRecord === "new" ? `New ${entity.name.toLowerCase()}` : `Edit ${entity.name.toLowerCase()}`}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <DynamicFieldForm
            platformSlug={platform.slug}
            fields={activeFields}
            relationFields={relationFields}
            values={formValues}
            onChange={(key, value) => setFormValues((prev) => ({ ...prev, [key]: value }))}
            errors={formErrors}
            authEnabled={authEnabled ?? true}
            schedulable={entity.isSchedulable}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalRecord(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSaving}>
              Save
            </Button>
          </div>
        </form>
      </Modal>

      {viewTarget && (
        <RecordDetailModal
          record={viewTarget}
          fields={activeFields}
          title={entity.name}
          onClose={() => setViewTarget(null)}
          onEdit={
            !entity.authProtectUpdate || session
              ? () => {
                  openEdit(viewTarget);
                  setViewTarget(null);
                }
              : undefined
          }
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete this record?"
        description="This permanently removes the row from the generated database. This can't be undone."
        confirmLabel="Delete"
        isLoading={isDeleting}
      />
    </div>
  );
}

function RecordCellValue({ record, field }: { record: Record_; field: Field }) {
  const value = record[toCamelCase(field.column)];

  // ARRAY fields: an empty list reads as empty; otherwise a compact rendering of the items.
  if (field.isArray) {
    const items = Array.isArray(value) ? (value as unknown[]) : [];
    if (items.length === 0) return <>—</>;

    if (isUploadFieldType(field.type)) {
      const MAX_SHOWN = 3;
      return (
        <span className="flex items-center gap-1.5">
          {items.slice(0, MAX_SHOWN).map((item, index) => (
            <MediaPreview key={`${String(item)}-${index}`} url={String(item)} size="sm" />
          ))}
          {items.length > MAX_SHOWN && <span className="text-xs text-text-muted">+{items.length - MAX_SHOWN}</span>}
        </span>
      );
    }

    const text = items
      .map((item) => {
        if (field.type === "BOOLEAN") return item ? "Yes" : "No";
        if (field.type === "DATE") return formatDateTime(String(item));
        if (field.type === "JSON") return JSON.stringify(item);
        return String(item);
      })
      .join(", ");
    return <span title={text}>{text}</span>;
  }

  if (value === null || value === undefined || value === "") return <>—</>;
  if (field.type === "BOOLEAN") return <>{value ? "Yes" : "No"}</>;
  if (field.type === "DATE") return <>{formatDateTime(String(value))}</>;
  if (field.type === "JSON") return <>{typeof value === "string" ? value : JSON.stringify(value)}</>;
  if (isUploadFieldType(field.type)) return <MediaPreview url={String(value)} size="sm" />;
  return <>{String(value)}</>;
}

/**
 * What visitors see of a record of a SCHEDULABLE table right now: visible, scheduled for later, or
 * expired. (This panel lists every record because it holds an internal session; the platform's public
 * pages only ever get the "Published" ones.)
 */
function PublicationBadge({ record }: { record: Record_ }) {
  const publishAt = record.publishAt ? new Date(String(record.publishAt)) : null;
  const unpublishAt = record.unpublishAt ? new Date(String(record.unpublishAt)) : null;
  const now = new Date();

  if (publishAt && publishAt > now) {
    return <Badge tone="warning">Scheduled</Badge>;
  }
  if (unpublishAt && unpublishAt <= now) {
    return <Badge tone="neutral">Expired</Badge>;
  }
  return <Badge tone="success">Published</Badge>;
}

/** Turns the small set of custom errors this page can encounter into the message shown to the user. */
function describeError(err: unknown): string {
  if (
    err instanceof GeneratedBackendUnreachableError ||
    err instanceof GeneratedSignInRequiredError ||
    err instanceof GeneratedEntityProtectedError ||
    err instanceof GeneratedUploadError ||
    err instanceof GeneratedRecordValidationError
  ) {
    return err.message;
  }
  return "Something went wrong. Please try again.";
}
