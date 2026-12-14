"use client";

import type { Permission } from "@/types";
import { Checkbox } from "@/components/ui/Checkbox";

function groupByCategory(permissions: Permission[]): Record<string, Permission[]> {
  const groups: Record<string, Permission[]> = {};
  for (const perm of permissions) {
    const category = perm.key.split(".")[0];
    groups[category] = groups[category] ?? [];
    groups[category].push(perm);
  }
  return groups;
}

export function PermissionPicker({
  allPermissions,
  selectedKeys,
  onChange,
}: {
  allPermissions: Permission[];
  selectedKeys: Set<string>;
  onChange: (keys: Set<string>) => void;
}) {
  const grouped = groupByCategory(allPermissions);

  const toggle = (key: string) => {
    const next = new Set(selectedKeys);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {Object.entries(grouped).map(([category, perms]) => (
        <div key={category}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{category}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {perms.map((perm) => (
              <Checkbox
                key={perm.key}
                label={perm.key}
                description={perm.description ?? undefined}
                checked={selectedKeys.has(perm.key)}
                onChange={() => toggle(perm.key)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
