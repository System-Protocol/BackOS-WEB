"use client";

import { useState } from "react";
import { platformRolesApi } from "@/lib/api";
import { DATA_OPERATOR_PERMISSIONS } from "@/lib/platform-permissions";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import { Modal } from "@/components/ui/Modal";
import { Input } from "@/components/ui/Input";
import { Checkbox } from "@/components/ui/Checkbox";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import type { PlatformPermissionItem, PlatformRole } from "@/types";

/** Groups permission keys by their prefix ("data.create" -> "data") for a readable picker. */
function groupByCategory(items: PlatformPermissionItem[]): [string, PlatformPermissionItem[]][] {
  const groups = new Map<string, PlatformPermissionItem[]>();
  for (const item of items) {
    const category = item.key.split(".")[0];
    groups.set(category, [...(groups.get(category) ?? []), item]);
  }
  return Array.from(groups.entries());
}

/**
 * Creates or edits a custom role on ONE platform. The permission list comes from the backend's
 * catalog, each entry flagged `grantable`: you can only put in a role what you hold yourself, so
 * anything else is shown greyed out (the server enforces the same rule on submit).
 *
 * Editing a role that carries permissions the caller does not hold: those cannot be kept through
 * this caller's hands (saving a permission list would try to re-grant them), so the permissions
 * are locked and only the name can change.
 */
export function PlatformRoleFormModal({
  platformId,
  role,
  catalog,
  onClose,
  onSaved,
}: {
  platformId: string;
  /** The role being edited, or null to create a new one. */
  role: PlatformRole | null;
  catalog: PlatformPermissionItem[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const grantableKeys = new Set(catalog.filter((c) => c.grantable).map((c) => c.key));
  const initialKeys = new Set((role?.rolePermissions ?? []).map((rp) => rp.platformPermission.key));
  const permissionsLocked = role !== null && Array.from(initialKeys).some((key) => !grantableKeys.has(key));

  const [name, setName] = useState(role?.name ?? "");
  const [selected, setSelected] = useState<Set<string>>(initialKeys);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setSelected(next);
  };

  const applyDataOperatorPreset = () => {
    setSelected(new Set(DATA_OPERATOR_PERMISSIONS.filter((key) => grantableKeys.has(key))));
    if (!name.trim()) setName("Data Operator");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (role) {
        await platformRolesApi.update(platformId, role.id, {
          name: name.trim(),
          ...(permissionsLocked ? {} : { permissions: Array.from(selected) }),
        });
      } else {
        await platformRolesApi.create(platformId, { name: name.trim(), permissions: Array.from(selected) });
      }
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title={role ? `Edit role "${role.name}"` : "Create a role"} maxWidthClass="max-w-2xl">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {error && <Alert variant="error">{error}</Alert>}

        <Input
          label="Role name"
          required
          minLength={2}
          maxLength={50}
          value={name}
          onChange={(e) => setName(e.target.value)}
          hint="Unique on this platform, e.g. Data Operator or RH."
          autoFocus
        />

        {permissionsLocked && (
          <Alert variant="info">
            This role carries permissions you don&apos;t hold yourself, so you can rename it but not change its
            permissions.
          </Alert>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-text-secondary">Permissions</p>
            {!permissionsLocked && (
              <Button type="button" variant="ghost" size="sm" onClick={applyDataOperatorPreset}>
                Data Operator preset
              </Button>
            )}
          </div>
          <p className="text-xs text-text-muted">
            You can only grant permissions you hold yourself. Greyed-out ones are not available to you.
          </p>

          <div className="flex max-h-80 flex-col gap-4 overflow-y-auto pr-1">
            {groupByCategory(catalog).map(([category, items]) => (
              <div key={category}>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{category}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {items.map((item) => (
                    <Checkbox
                      key={item.key}
                      label={item.key}
                      description={item.description ?? undefined}
                      checked={selected.has(item.key)}
                      disabled={permissionsLocked || !item.grantable}
                      onChange={() => toggle(item.key)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isSubmitting} disabled={!name.trim()}>
            {role ? "Save" : "Create role"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
