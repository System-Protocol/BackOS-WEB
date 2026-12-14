"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { entitiesApi, fieldsApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FieldFormModal, type FieldFormValues } from "@/components/platform/FieldFormModal";
import type { Field } from "@/types";

export default function EntityDetailPage() {
  const { platform, canManageStructure } = usePlatformDetail();
  const { entityId } = useParams<{ id: string; entityId: string }>();
  const router = useRouter();
  const toast = useToast();

  const { data: entity, isLoading, error, refetch } = useApiData(
    () => entitiesApi.getById(platform.id, entityId),
    [platform.id, entityId],
  );

  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [editingField, setEditingField] = useState<Field | null>(null);
  const [isSubmittingField, setIsSubmittingField] = useState(false);
  const [confirmDeleteField, setConfirmDeleteField] = useState<Field | null>(null);
  const [confirmDeleteEntity, setConfirmDeleteEntity] = useState(false);
  const [isDeletingEntity, setIsDeletingEntity] = useState(false);

  const typeLocked = platform.status === "ACTIVE" || platform.status === "GENERATING";

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !entity) return <Alert variant="error">{error ?? "Entity not found."}</Alert>;

  const openCreateField = () => {
    setEditingField(null);
    setFieldModalOpen(true);
  };
  const openEditField = (field: Field) => {
    setEditingField(field);
    setFieldModalOpen(true);
  };

  const handleSubmitField = async (values: FieldFormValues) => {
    setIsSubmittingField(true);
    try {
      if (editingField) {
        await fieldsApi.update(platform.id, entity.id, editingField.id, {
          name: values.name,
          type: values.type,
          required: values.required,
          unique: values.unique,
          isArray: values.isArray,
          // A list (or an ENUM field) cannot keep a default value: send an explicit empty one so a
          // previous default is cleared (omitting it would leave the old value in place and the
          // backend would refuse).
          defaultValue: values.isArray || values.type === "ENUM" ? "" : values.defaultValue || undefined,
          enumDefinitionId: values.type === "ENUM" ? values.enumDefinitionId : undefined,
        });
        toast.push("Field updated.", "success");
      } else {
        await fieldsApi.create(platform.id, entity.id, {
          name: values.name,
          type: values.type,
          required: values.required,
          unique: values.unique,
          isArray: values.isArray,
          defaultValue: values.type === "ENUM" ? undefined : values.defaultValue || undefined,
          enumDefinitionId: values.type === "ENUM" ? values.enumDefinitionId : undefined,
        });
        toast.push("Field created.", "success");
      }
      await refetch();
      setFieldModalOpen(false);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSubmittingField(false);
    }
  };

  const handleArchiveField = async (field: Field) => {
    try {
      if (field.isArchived) await fieldsApi.restore(platform.id, entity.id, field.id);
      else await fieldsApi.archive(platform.id, entity.id, field.id);
      await refetch();
      toast.push(field.isArchived ? "Field restored." : "Field archived.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleDeleteField = async () => {
    if (!confirmDeleteField) return;
    try {
      await fieldsApi.delete(platform.id, entity.id, confirmDeleteField.id);
      await refetch();
      toast.push("Field deleted.", "success");
      setConfirmDeleteField(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleToggleSchedulable = async (enabled: boolean) => {
    try {
      await entitiesApi.setSchedulable(platform.id, entity.id, enabled);
      await refetch();
      toast.push(enabled ? "Availability window enabled." : "Availability window disabled.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleToggleAuthProtection = async (key: "create" | "read" | "update" | "delete", enabled: boolean) => {
    try {
      await entitiesApi.setAuthProtection(platform.id, entity.id, { [key]: enabled });
      await refetch();
      toast.push("Protection updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleDeleteEntity = async () => {
    setIsDeletingEntity(true);
    try {
      await entitiesApi.delete(platform.id, entity.id);
      toast.push("Entity deleted.", "success");
      router.push(`/platforms/${platform.id}/entities`);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setIsDeletingEntity(false);
      setConfirmDeleteEntity(false);
    }
  };

  const fields = entity.fields ?? [];

  return (
    <div>
      <PageHeader
        backHref={`/platforms/${platform.id}/entities`}
        title={entity.name}
        description={`Generated table: ${entity.tableName}`}
        action={
          <div className="flex items-center gap-2">
            <Badge tone={entity.isArchived ? "neutral" : "success"}>{entity.isArchived ? "Archived" : "Active"}</Badge>
            {!entity.isArchived && (
              <Link href={`/platforms/${platform.id}/entities/${entity.id}/records`}>
                <Button size="sm" variant="ghost">
                  Manage data →
                </Button>
              </Link>
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Fields ({fields.length})</CardTitle>
            {canManageStructure && (
              <Button size="sm" onClick={openCreateField}>
                New field
              </Button>
            )}
          </CardHeader>
          <CardBody className="p-0">
            {fields.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No fields yet" description="Add at least one field to this table." />
              </div>
            ) : (
              <Table>
                <Thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Column</Th>
                    <Th>Type</Th>
                    <Th>Options</Th>
                    <Th>Status</Th>
                    {canManageStructure && <Th></Th>}
                  </tr>
                </Thead>
                <Tbody>
                  {fields.map((field) => (
                    <Tr key={field.id}>
                      <Td className="font-medium">{field.name}</Td>
                      <Td className="font-mono text-xs text-text-secondary">{field.column}</Td>
                      <Td>
                        <Badge tone="accent">
                          {field.type === "ENUM" && field.enumDefinition ? field.enumDefinition.name : field.type}
                          {field.isArray ? "[]" : ""}
                        </Badge>
                      </Td>
                      <Td className="text-xs text-text-muted">
                        {[field.isArray && "list", field.required && "required", field.unique && "unique"]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </Td>
                      <Td>
                        <Badge tone={field.isArchived ? "neutral" : "success"}>{field.isArchived ? "Archived" : "Active"}</Badge>
                      </Td>
                      {canManageStructure && (
                        <Td>
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEditField(field)}>
                              Edit
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => handleArchiveField(field)}>
                              {field.isArchived ? "Restore" : "Archive"}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteField(field)}>
                              <span className="text-red-400">Delete</span>
                            </Button>
                          </div>
                        </Td>
                      )}
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardBody>
        </Card>

        {canManageStructure && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Availability window</CardTitle>
              </CardHeader>
              <CardBody>
                <Checkbox
                  label="Enable publishAt / unpublishAt on this entity"
                  description='Requires the "Scheduler" service (which itself needs "Auth & User" and "Mailing"). Visitors only ever see records that are published right now; unpublished ones (scheduled or expired) are visible to internal accounts only.'
                  checked={entity.isSchedulable}
                  onChange={(e) => handleToggleSchedulable(e.target.checked)}
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Authentication protection</CardTitle>
              </CardHeader>
              <CardBody className="flex flex-col gap-3">
                <p className="text-xs text-text-muted">
                  Requires the &quot;Auth &amp; User&quot; service to be active on this platform. Per HTTP action.
                  Reading a protected table needs any signed-in account (internal, or an external visitor);{" "}
                  creating, editing and deleting are always reserved to internal accounts - an external user can never
                  write.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Checkbox label="Create (POST)" checked={entity.authProtectCreate} onChange={(e) => handleToggleAuthProtection("create", e.target.checked)} />
                  <Checkbox label="Read (GET)" checked={entity.authProtectRead} onChange={(e) => handleToggleAuthProtection("read", e.target.checked)} />
                  <Checkbox label="Update (PATCH)" checked={entity.authProtectUpdate} onChange={(e) => handleToggleAuthProtection("update", e.target.checked)} />
                  <Checkbox label="Delete (DELETE)" checked={entity.authProtectDelete} onChange={(e) => handleToggleAuthProtection("delete", e.target.checked)} />
                </div>
              </CardBody>
            </Card>
          </>
        )}

        {canManageStructure && (
          <Card className="border-red-900/50">
            <CardHeader>
              <CardTitle className="text-red-300">Danger zone</CardTitle>
            </CardHeader>
            <CardBody className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Permanent deletion of this entity and its fields.</p>
              <Button variant="danger" size="sm" onClick={() => setConfirmDeleteEntity(true)}>
                Delete entity
              </Button>
            </CardBody>
          </Card>
        )}
      </div>

      {/* Mounted only while open, so every opening starts from the right field (or a blank form). */}
      {fieldModalOpen && (
        <FieldFormModal
          isOpen
          onClose={() => setFieldModalOpen(false)}
          onSubmit={handleSubmitField}
          initial={editingField}
          isSubmitting={isSubmittingField}
          typeLocked={Boolean(editingField) && typeLocked}
          platformId={platform.id}
        />
      )}

      <ConfirmDialog
        isOpen={confirmDeleteField !== null}
        onClose={() => setConfirmDeleteField(null)}
        onConfirm={handleDeleteField}
        title="Delete this field?"
        description={`Permanent deletion of "${confirmDeleteField?.name}". Consider archiving instead if unsure.`}
        confirmLabel="Delete"
      />

      <ConfirmDialog
        isOpen={confirmDeleteEntity}
        onClose={() => setConfirmDeleteEntity(false)}
        onConfirm={handleDeleteEntity}
        title="Delete this entity?"
        description="Permanent deletion, including all its fields. Restricted to the platform owner or a system admin."
        confirmLabel="Delete permanently"
        isLoading={isDeletingEntity}
      />
    </div>
  );
}
