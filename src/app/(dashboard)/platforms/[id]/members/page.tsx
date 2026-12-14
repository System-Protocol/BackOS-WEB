"use client";

import Link from "next/link";
import { useState } from "react";
import { platformsApi, platformRolesApi, usersApi } from "@/lib/api";
import { PERMISSIONS } from "@/lib/permissions";
import { useAuth } from "@/lib/auth/AuthContext";
import { usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { useApiData } from "@/lib/hooks/useApiData";
import { useToast } from "@/lib/toast/ToastContext";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { formatDateTime } from "@/lib/utils/format";
import { Card } from "@/components/ui/Card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Modal } from "@/components/ui/Modal";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import type { PlatformRole } from "@/types";

export default function PlatformMembersPage() {
  const { platform, members, refetchMembers, isOwner, access, canExportMemberData, canManageRoles } = usePlatformDetail();
  const { hasPermission } = useAuth();
  const toast = useToast();

  const { data: allUsers, isLoading: usersLoading } = useApiData(() => usersApi.list(), []);
  const { data: roles, isLoading: rolesLoading } = useApiData(() => platformRolesApi.list(platform.id), [platform.id]);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const memberUserIds = new Set(members.map((m) => m.userId));
  const availableUsers = (allUsers ?? []).filter((u) => u.id !== platform.ownerId && !memberUserIds.has(u.id));

  const myPermissions = new Set(access.permissions);

  /**
   * Mirrors the server's rule (`PlatformsService.assertCanGrantRole`), only to grey out what would
   * be refused - the server stays the judge: the system ADMIN role can only be granted by the
   * owner; a custom role only by someone who holds every permission it carries.
   */
  const canGrant = (role: PlatformRole): boolean => {
    if (role.isSystem) return isOwner || hasPermission(PERMISSIONS.PLATFORM_MANAGE_MEMBERS);
    return role.rolePermissions.every((rp) => myPermissions.has(rp.platformPermission.key));
  };

  const roleLabel = (role: PlatformRole) => {
    if (role.isSystem) return `${role.name} — manages the platform (generation needs the owner's approval)`;
    const count = role.rolePermissions.length;
    return `${role.name} — ${count} permission${count === 1 ? "" : "s"}`;
  };

  const grantableRoles = (roles ?? []).filter(canGrant);

  const openAddModal = () => {
    setFormError(null);
    // Preselect the first custom role the caller can grant (never ADMIN by default).
    const firstCustom = grantableRoles.find((r) => !r.isSystem) ?? grantableRoles[0];
    setSelectedRoleId(firstCustom?.id ?? "");
    setModalOpen(true);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !selectedRoleId) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      await platformsApi.addMember(platform.id, selectedUserId, selectedRoleId);
      await refetchMembers();
      toast.push("Member added.", "success");
      setModalOpen(false);
      setSelectedUserId("");
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async (userId: string, platformRoleId: string) => {
    try {
      await platformsApi.updateMemberRole(platform.id, userId, platformRoleId);
      await refetchMembers();
      toast.push("Role updated.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleRemove = async (userId: string) => {
    try {
      const result = await platformsApi.removeMember(platform.id, userId);
      await refetchMembers();
      toast.push(
        result.status === "pending_approval" ? "Removal request sent, awaiting owner confirmation." : "Member removed.",
        "success",
      );
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleConfirmRemoval = async (userId: string) => {
    try {
      await platformsApi.confirmMemberRemoval(platform.id, userId);
      await refetchMembers();
      toast.push("Removal confirmed.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  const handleCancelRemoval = async (userId: string) => {
    try {
      await platformsApi.cancelMemberRemoval(platform.id, userId);
      await refetchMembers();
      toast.push("Removal request canceled.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    }
  };

  /** GDPR right of access: downloads the member's personal data as JSON (owner / ADMIN only). */
  const handleExport = async (userId: string, username: string) => {
    setExportingId(userId);
    try {
      const data = await usersApi.exportById(userId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `export-${username}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.push("Export downloaded.", "success");
    } catch (err) {
      toast.push(getErrorMessage(err), "error");
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-text-muted">
          Each member holds one role on this platform. Roles are managed on the{" "}
          <Link href={`/platforms/${platform.id}/roles`} className="text-accent hover:underline">
            Roles tab
          </Link>
          .
        </p>
        <Button size="sm" onClick={openAddModal} disabled={rolesLoading}>
          Add member
        </Button>
      </div>

      {members.length === 0 ? (
        <EmptyState title="No members" description="This platform hasn't been shared with anyone." />
      ) : (
        <Card>
          <Table>
            <Thead>
              <tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Since</Th>
                <Th>Status</Th>
                <Th></Th>
              </tr>
            </Thead>
            <Tbody>
              {members.map((member) => (
                <Tr key={member.id}>
                  <Td>
                    <p className="font-medium">
                      {member.user.firstName} {member.user.lastName}
                    </p>
                    <p className="font-mono text-xs text-text-muted">{member.user.workEmail}</p>
                  </Td>
                  <Td>
                    <Select
                      value={member.platformRoleId}
                      onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                      className="h-8 text-xs"
                      disabled={rolesLoading}
                    >
                      {/* Keep the current role selectable even if the list hasn't loaded yet. */}
                      {!roles?.some((r) => r.id === member.platformRoleId) && (
                        <option value={member.platformRoleId}>{member.platformRole.name}</option>
                      )}
                      {(roles ?? []).map((role) => (
                        <option key={role.id} value={role.id} disabled={role.id !== member.platformRoleId && !canGrant(role)}>
                          {role.name}
                        </option>
                      ))}
                    </Select>
                  </Td>
                  <Td className="text-text-muted">{formatDateTime(member.createdAt)}</Td>
                  <Td>
                    {member.removalRequestedAt ? <Badge tone="warning">Removal requested</Badge> : <Badge tone="success">Active</Badge>}
                  </Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {canExportMemberData && (
                        <Button
                          variant="ghost"
                          size="sm"
                          isLoading={exportingId === member.userId}
                          onClick={() => handleExport(member.userId, member.user.username)}
                        >
                          Export data
                        </Button>
                      )}
                      {member.removalRequestedAt ? (
                        <>
                          {isOwner && (
                            <Button variant="ghost" size="sm" onClick={() => handleConfirmRemoval(member.userId)}>
                              <span className="text-red-400">Confirm removal</span>
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => handleCancelRemoval(member.userId)}>
                            Cancel request
                          </Button>
                        </>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => handleRemove(member.userId)}>
                          <span className="text-red-400">Remove</span>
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add a member">
        <form onSubmit={handleAddMember} className="flex flex-col gap-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          {usersLoading || rolesLoading ? (
            <Spinner />
          ) : availableUsers.length === 0 ? (
            <p className="text-sm text-text-muted">Every user is already a member or the owner.</p>
          ) : grantableRoles.length === 0 ? (
            <p className="text-sm text-text-muted">
              There is no role you can assign yet.{" "}
              {canManageRoles ? (
                <Link href={`/platforms/${platform.id}/roles`} className="text-accent hover:underline">
                  Create one on the Roles tab
                </Link>
              ) : (
                "Ask the owner or an ADMIN to create one."
              )}
              .
            </p>
          ) : (
            <>
              <Select label="User" required value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
                <option value="">Choose…</option>
                {availableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName} ({u.workEmail})
                  </option>
                ))}
              </Select>
              <Select label="Role" required value={selectedRoleId} onChange={(e) => setSelectedRoleId(e.target.value)}>
                {(roles ?? []).map((role) => (
                  <option key={role.id} value={role.id} disabled={!canGrant(role)}>
                    {roleLabel(role)}
                  </option>
                ))}
              </Select>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" isLoading={isSubmitting}>
                  Add
                </Button>
              </div>
            </>
          )}
        </form>
      </Modal>
    </div>
  );
}
