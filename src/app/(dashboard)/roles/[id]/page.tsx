"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { rolesApi, permissionsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PermissionPicker } from "@/components/platform/PermissionPicker";

export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const { data: role, isLoading, error, refetch } = useApiData(() => rolesApi.getById(id), [id]);
  const { data: allPermissions } = useApiData(() => permissionsApi.list(), []);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPerms, setIsSavingPerms] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (role) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setName(role.name);
      setDescription(role.description ?? "");
      setSelectedKeys(new Set(role.rolePermissions.map((rp) => rp.permission.key)));
    }
  }, [role]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error || !role) return <Alert variant="error">{error ?? "Role not found."}</Alert>;

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await rolesApi.update(role.id, { name, description: description || undefined });
      await refetch();
      toast.push("Role updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    setIsSavingPerms(true);
    try {
      await rolesApi.replacePermissions(role.id, Array.from(selectedKeys));
      await refetch();
      toast.push("Permissions updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setIsSavingPerms(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await rolesApi.delete(role.id);
      toast.push("Role deleted.", "success");
      router.push("/roles");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div className="max-w-2xl">
      <PageHeader
        backHref="/roles"
        title={role.name}
        description={`Level ${role.level}`}
        action={<Badge tone={role.isSystem ? "warning" : "neutral"}>{role.isSystem ? "System" : "Custom"}</Badge>}
      />

      {role.isSystem && (
        <Alert variant="info" className="mb-6">
          This role is system-protected: name, description, and permissions can&apos;t be changed, and it can&apos;t
          be deleted.
        </Alert>
      )}

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Information</CardTitle>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSaveInfo} className="flex flex-col gap-4">
              <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} disabled={role.isSystem} />
              <Textarea
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={role.isSystem}
              />
              {!role.isSystem && (
                <div className="flex justify-end">
                  <Button type="submit" size="sm" isLoading={isSaving}>
                    Save
                  </Button>
                </div>
              )}
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Permissions ({role.rolePermissions.length})</CardTitle>
            {!role.isSystem && (
              <Button size="sm" variant="secondary" onClick={handleSavePermissions} isLoading={isSavingPerms}>
                Save permissions
              </Button>
            )}
          </CardHeader>
          <CardBody>
            {role.isSystem ? (
              <div className="flex flex-wrap gap-1.5">
                {role.rolePermissions.map((rp) => (
                  <Badge key={rp.permission.id} tone="accent">
                    {rp.permission.key}
                  </Badge>
                ))}
              </div>
            ) : (
              <PermissionPicker allPermissions={allPermissions ?? []} selectedKeys={selectedKeys} onChange={setSelectedKeys} />
            )}
          </CardBody>
        </Card>

        {!role.isSystem && (
          <Card className="border-red-900/50">
            <CardHeader>
              <CardTitle className="text-red-300">Danger zone</CardTitle>
            </CardHeader>
            <CardBody className="flex items-center justify-between">
              <p className="text-sm text-text-muted">Refused if this role is still assigned to any user.</p>
              <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
                Delete role
              </Button>
            </CardBody>
          </Card>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        title="Delete this role?"
        description="Irreversible. Remove it from any assigned users first if needed."
        confirmLabel="Delete"
        isLoading={isDeleting}
      />
    </div>
  );
}
