"use client";

import { useState } from "react";
import Link from "next/link";
import { entitiesApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";

export default function PlatformEntitiesPage() {
  const { platform, canManageEntities } = usePlatformDetail();
  const toast = useToast();
  const [includeArchived, setIncludeArchived] = useState(false);
  const { data: entities, isLoading, error, refetch } = useApiData(
    () => entitiesApi.list(platform.id, includeArchived),
    [platform.id, includeArchived],
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      await entitiesApi.create(platform.id, newName);
      await refetch();
      toast.push("Entity created.", "success");
      setModalOpen(false);
      setNewName("");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsCreating(false);
    }
  };

  const handleArchiveToggle = async (entityId: string, isArchived: boolean) => {
    try {
      if (isArchived) await entitiesApi.restore(platform.id, entityId);
      else await entitiesApi.archive(platform.id, entityId);
      await refetch();
      toast.push(isArchived ? "Entity restored." : "Entity archived.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <Checkbox label="Show archived entities" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} />
        {canManageEntities && (
          <Button size="sm" onClick={() => setModalOpen(true)}>
            New entity
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : error ? (
        <Alert variant="error">{error}</Alert>
      ) : !entities || entities.length === 0 ? (
        <EmptyState
          title="No entities yet"
          description="Create your first table for this platform."
          action={canManageEntities ? <Button size="sm" onClick={() => setModalOpen(true)}>Create an entity</Button> : undefined}
        />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>Name</Th>
                <Th>Table</Th>
                <Th>Fields</Th>
                <Th>Protection</Th>
                <Th>Status</Th>
                <Th>Data</Th>
                {canManageEntities && <Th></Th>}
              </tr>
            </Thead>
            <Tbody>
              {entities.map((entity) => (
                <Tr key={entity.id}>
                  <Td>
                    <Link href={`/platforms/${platform.id}/entities/${entity.id}`} className="font-medium hover:text-accent">
                      {entity.name}
                    </Link>
                  </Td>
                  <Td className="font-mono text-xs text-text-secondary">{entity.tableName}</Td>
                  <Td className="text-text-secondary">{entity.fields?.length ?? "—"}</Td>
                  <Td>
                    {entity.authProtectCreate || entity.authProtectRead || entity.authProtectUpdate || entity.authProtectDelete ? (
                      <Badge tone="warning">🔒 protected</Badge>
                    ) : (
                      <Badge tone="neutral">public</Badge>
                    )}
                  </Td>
                  <Td>
                    <Badge tone={entity.isArchived ? "neutral" : "success"}>{entity.isArchived ? "Archived" : "Active"}</Badge>
                  </Td>
                  <Td>
                    {!entity.isArchived && (
                      <Link
                        href={`/platforms/${platform.id}/entities/${entity.id}/records`}
                        className="text-xs font-medium text-accent hover:underline"
                      >
                        Manage data →
                      </Link>
                    )}
                  </Td>
                  {canManageEntities && (
                    <Td>
                      <Button variant="ghost" size="sm" onClick={() => handleArchiveToggle(entity.id, entity.isArchived)}>
                        {entity.isArchived ? "Restore" : "Archive"}
                      </Button>
                    </Td>
                  )}
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Card>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="New entity">
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Input
            label="Name"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Projects"
            autoFocus
            hint="The database table name is derived automatically (slugified, SQL-safe)."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={isCreating}>
              Create
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
