"use client";

import { useState } from "react";
import { platformRolesApi } from "@/lib/api";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData, getErrorMessage } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { PlatformRoleFormModal } from "@/components/platform/PlatformRoleFormModal";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { PlatformRole } from "@/types";

/**
 * The roles of ONE platform: the fixed system "ADMIN" role plus the custom roles the owner / an
 * ADMIN create to delegate specific tasks (a "Data Operator" who only works on records, an "RH"
 * who only manages members and planning...). Each role belongs to this platform alone - another
 * platform can have a role with the same name and completely different permissions.
 *
 * A role can only carry permissions its creator holds themselves; members holding a role that
 * carries `data.*` permissions automatically get an internal account on the generated backend.
 */
export default function PlatformRolesPage() {
  const { platform, members, canManageRoles } = usePlatformDetail();
  const toast = useToast();

  const { data: roles, isLoading, error, refetch } = useApiData(() => platformRolesApi.list(platform.id), [platform.id]);
  const { data: catalog } = useApiData(() => platformRolesApi.catalog(platform.id), [platform.id]);

  const [formTarget, setFormTarget] = useState<PlatformRole | "new" | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformRole | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const memberCount = (roleId: string) => members.filter((m) => m.platformRoleId === roleId).length;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await platformRolesApi.remove(platform.id, deleteTarget.id);
      toast.push("Role deleted.", "success");
      await refetch();
      setDeleteTarget(null);
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (error) return <Alert variant="error">{error}</Alert>;

  const systemRoles = (roles ?? []).filter((r) => r.isSystem);
  const customRoles = (roles ?? []).filter((r) => !r.isSystem);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-text-muted">
          Create roles for the people you add to this platform, with only the permissions their tasks need. You can only
          grant permissions you hold yourself.
        </p>
        {canManageRoles && (
          <Button size="sm" onClick={() => setFormTarget("new")} disabled={!catalog}>
            Create a role
          </Button>
        )}
      </div>

      {systemRoles.map((role) => (
        <Card key={role.id}>
          <CardHeader className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              {role.name}
              <Badge tone="warning">System role</Badge>
            </CardTitle>
            <span className="text-xs text-text-muted">
              {memberCount(role.id)} member{memberCount(role.id) === 1 ? "" : "s"}
            </span>
          </CardHeader>
          <CardBody>
            <p className="text-sm text-text-muted">
              Fixed role: manages almost everything on this platform, including its structure, members and roles. It
              cannot delete the platform, and a generation it requests must be approved by the owner before it runs.
              Cannot be edited or deleted.
            </p>
          </CardBody>
        </Card>
      ))}

      {customRoles.length === 0 ? (
        <EmptyState
          title="No custom role yet"
          description="Create a role, for example a Data Operator who can only work on records, then assign it to a member."
        />
      ) : (
        customRoles.map((role) => {
          const count = memberCount(role.id);
          return (
            <Card key={role.id}>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>{role.name}</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-text-muted">
                    {count} member{count === 1 ? "" : "s"}
                  </span>
                  {canManageRoles && (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => setFormTarget(role)} disabled={!catalog}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(role)}>
                        <span className="text-red-400">Delete</span>
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardBody>
                {role.rolePermissions.length === 0 ? (
                  <p className="text-sm text-text-muted">No permission.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {role.rolePermissions
                      .map((rp) => rp.platformPermission.key)
                      .sort()
                      .map((key) => (
                        <Badge key={key} tone="neutral" className="font-mono">
                          {key}
                        </Badge>
                      ))}
                  </div>
                )}
              </CardBody>
            </Card>
          );
        })
      )}

      {formTarget !== null && catalog && (
        <PlatformRoleFormModal
          platformId={platform.id}
          role={formTarget === "new" ? null : formTarget}
          catalog={catalog}
          onClose={() => setFormTarget(null)}
          onSaved={async () => {
            toast.push(formTarget === "new" ? "Role created." : "Role updated.", "success");
            setFormTarget(null);
            await refetch();
          }}
        />
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isLoading={isDeleting}
        title="Delete this role?"
        description={
          deleteTarget && memberCount(deleteTarget.id) > 0
            ? `${memberCount(deleteTarget.id)} member(s) still hold "${deleteTarget.name}". Reassign them to another role first - the deletion will be refused otherwise.`
            : `The role "${deleteTarget?.name}" will be permanently deleted.`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
