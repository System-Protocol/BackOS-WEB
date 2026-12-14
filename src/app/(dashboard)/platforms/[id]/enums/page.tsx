"use client";

import { useState } from "react";
import { enumDefinitionsApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EnumFormModal } from "@/components/platform/EnumFormModal";
import type { EnumDefinition } from "@/types";

/**
 * Manages the platform's reusable ENUM option sets (see `EnumDefinition`): named lists of values
 * (e.g. "Project Status": DRAFT / IN_PROGRESS / DONE) any number of ENUM fields, across any of the
 * platform's entities, can pick from - defined once here, then selected in the field's own form
 * (see `FieldFormModal`) rather than typed out again for every field.
 */
export default function PlatformEnumsPage() {
  const { platform, canManageFields } = usePlatformDetail();
  const toast = useToast();
  const { data: enums, isLoading, error, refetch } = useApiData(() => enumDefinitionsApi.list(platform.id), [platform.id]);

  const [modalTarget, setModalTarget] = useState<EnumDefinition | "new" | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EnumDefinition | null>(null);

  const isLocked = platform.status === "ACTIVE" || platform.status === "GENERATING";

  const handleSubmit = async (values: { name: string; values: string[] }) => {
    setIsSaving(true);
    try {
      if (modalTarget === "new") {
        await enumDefinitionsApi.create(platform.id, values);
        toast.push("Enum created.", "success");
      } else if (modalTarget) {
        await enumDefinitionsApi.update(platform.id, modalTarget.id, values);
        toast.push("Enum updated.", "success");
      }
      await refetch();
      setModalTarget(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await enumDefinitionsApi.remove(platform.id, deleteTarget.id);
      await refetch();
      toast.push("Enum deleted.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-text-muted">
          Reusable sets of options for ENUM fields.{" "}
          {isLocked && "This platform has already been generated: existing values can only be added to, never renamed or removed."}
        </p>
        {canManageFields && (
          <Button size="sm" onClick={() => setModalTarget("new")}>
            New enum
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !enums || enums.length === 0 ? (
        <EmptyState
          title="No enums yet"
          description="Define a reusable set of options (e.g. a status) to use on ENUM fields."
          action={canManageFields ? <Button size="sm" onClick={() => setModalTarget("new")}>Create an enum</Button> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Values</Th>
                <Th></Th>
              </tr>
            </Thead>
            <Tbody>
              {enums.map((enumDefinition) => (
                <Tr key={enumDefinition.id}>
                  <Td className="font-medium text-text-primary">{enumDefinition.name}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {enumDefinition.values.map((value) => (
                        <Badge key={value} tone="neutral">
                          {value}
                        </Badge>
                      ))}
                    </div>
                  </Td>
                  <Td className="text-right">
                    {canManageFields && (
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setModalTarget(enumDefinition)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(enumDefinition)}>
                          <span className="text-red-400">Delete</span>
                        </Button>
                      </div>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      {modalTarget && (
        <EnumFormModal
          initial={modalTarget === "new" ? null : modalTarget}
          isLocked={isLocked}
          isSubmitting={isSaving}
          onClose={() => setModalTarget(null)}
          onSubmit={handleSubmit}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        title="Delete this enum?"
        description={`"${deleteTarget?.name}" will be permanently deleted. This only works if no field uses it anymore.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
