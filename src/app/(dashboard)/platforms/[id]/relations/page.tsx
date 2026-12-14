"use client";

import { useState } from "react";
import { entitiesApi, relationsApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { Relation, RelationType } from "@/types";

const RELATION_TYPE_LABEL: Record<RelationType, string> = {
  ONE_TO_ONE: "One-to-one",
  ONE_TO_MANY: "One-to-many",
  MANY_TO_MANY: "Many-to-many",
};

export default function PlatformRelationsPage() {
  const { platform, canManageEntities } = usePlatformDetail();
  const toast = useToast();

  const { data: entities } = useApiData(() => entitiesApi.list(platform.id), [platform.id]);
  const { data: relations, isLoading, error, refetch } = useApiData(() => relationsApi.list(platform.id), [platform.id]);

  const [modalOpen, setModalOpen] = useState(false);
  const [type, setType] = useState<RelationType>("ONE_TO_MANY");
  const [entityAId, setEntityAId] = useState("");
  const [entityBId, setEntityBId] = useState("");
  const [fieldNameOnA, setFieldNameOnA] = useState("");
  const [fieldNameOnB, setFieldNameOnB] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Relation | null>(null);

  const entityNameById = (id: string) => entities?.find((e) => e.id === id)?.name ?? id;

  const resetForm = () => {
    setType("ONE_TO_MANY");
    setEntityAId("");
    setEntityBId("");
    setFieldNameOnA("");
    setFieldNameOnB("");
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      await relationsApi.create(platform.id, { type, entityAId, entityBId, fieldNameOnA, fieldNameOnB });
      await refetch();
      toast.push("Relation created.", "success");
      setModalOpen(false);
      resetForm();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await relationsApi.delete(platform.id, confirmDelete.id);
      await refetch();
      toast.push("Relation deleted.", "success");
      setConfirmDelete(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const hasEnoughEntities = (entities?.length ?? 0) >= 2;

  return (
    <div>
      {canManageEntities && (
        <div className="mb-4 flex items-center justify-end">
          <Button
            size="sm"
            onClick={() => setModalOpen(true)}
            disabled={!hasEnoughEntities}
            title={!hasEnoughEntities ? "Create at least 2 entities first" : undefined}
          >
            New relation
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !relations || relations.length === 0 ? (
        <EmptyState title="No relations yet" description="Link two entities together." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Type</Th>
                <Th>Entity A</Th>
                <Th>Field on A</Th>
                <Th>Entity B</Th>
                <Th>Field on B</Th>
                {canManageEntities && <Th></Th>}
              </tr>
            </Thead>
            <Tbody>
              {relations.map((relation) => (
                <Tr key={relation.id}>
                  <Td>
                    <Badge tone="accent">{RELATION_TYPE_LABEL[relation.type]}</Badge>
                  </Td>
                  <Td className="font-medium">{entityNameById(relation.entityAId)}</Td>
                  <Td className="font-mono text-xs text-text-secondary">{relation.fieldNameOnA}</Td>
                  <Td className="font-medium">{entityNameById(relation.entityBId)}</Td>
                  <Td className="font-mono text-xs text-text-secondary">{relation.fieldNameOnB}</Td>
                  {canManageEntities && (
                    <Td>
                      <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(relation)}>
                        <span className="text-red-400">Delete</span>
                      </Button>
                    </Td>
                  )}
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      <Modal isOpen={modalOpen} onClose={() => { setModalOpen(false); resetForm(); }} title="New relation">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <Select label="Relation type" value={type} onChange={(e) => setType(e.target.value as RelationType)}>
            <option value="ONE_TO_ONE">One-to-one</option>
            <option value="ONE_TO_MANY">One-to-many</option>
            <option value="MANY_TO_MANY">Many-to-many</option>
          </Select>
          <Select label="Entity A" required value={entityAId} onChange={(e) => setEntityAId(e.target.value)}>
            <option value="">Choose…</option>
            {entities?.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </Select>
          <Input label="Field name on A" required value={fieldNameOnA} onChange={(e) => setFieldNameOnA(e.target.value)} placeholder={type === "ONE_TO_MANY" ? "e.g. products" : "e.g. profile"} />
          <Select label="Entity B" required value={entityBId} onChange={(e) => setEntityBId(e.target.value)}>
            <option value="">Choose…</option>
            {entities?.map((entity) => (
              <option key={entity.id} value={entity.id}>
                {entity.name}
              </option>
            ))}
          </Select>
          <Input label="Field name on B" required value={fieldNameOnB} onChange={(e) => setFieldNameOnB(e.target.value)} placeholder={type === "ONE_TO_MANY" ? "e.g. category" : "e.g. user"} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isSubmitting}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title="Delete this relation?"
        description="It will disappear from the generated schema on the next generation."
        confirmLabel="Delete"
      />
    </div>
  );
}
