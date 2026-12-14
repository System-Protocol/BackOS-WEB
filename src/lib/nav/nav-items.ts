import { PERMISSIONS } from "@/lib/permissions";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: string;
  /** If set, the item is hidden unless the user has at least one of these permissions (or is a global owner-equivalent). */
  requiresAnyPermission?: string[];
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: "▤" },
  { id: "messages", label: "Messages", href: "/messages", icon: "✉" },
  { id: "platforms", label: "Platforms", href: "/platforms", icon: "◧" },
  {
    id: "clients",
    label: "Clients",
    href: "/clients",
    icon: "☺",
    requiresAnyPermission: [PERMISSIONS.CLIENT_READ],
  },
  // No permission gate: same "your own stuff, always visible" pattern as My Planning below -
  // ProjectsService already scopes the list server-side to projects the user manages unless
  // they hold the global PROJECT_READ permission, so hiding the nav item entirely would only
  // hide someone's own managed projects from them for no reason.
  { id: "projects", label: "Projects", href: "/projects", icon: "◫" },
  { id: "planning", label: "My Planning", href: "/planning", icon: "◷" },
  { id: "users", label: "Users", href: "/users", icon: "◍", requiresAnyPermission: [PERMISSIONS.USERS_READ] },
  { id: "roles", label: "Roles", href: "/roles", icon: "◈", requiresAnyPermission: [PERMISSIONS.ROLES_READ] },
  {
    id: "permissions",
    label: "Permissions",
    href: "/permissions",
    icon: "▦",
    requiresAnyPermission: [PERMISSIONS.PERMISSIONS_READ],
  },
  {
    id: "audit-logs",
    label: "Audit Log",
    href: "/audit-logs",
    icon: "◎",
    requiresAnyPermission: [PERMISSIONS.AUDIT_READ],
  },
  {
    id: "backup",
    label: "Backup",
    href: "/backup",
    icon: "⛁",
    requiresAnyPermission: [PERMISSIONS.BACKUP_MANAGE],
  },
];

/**
 * The entries the signed-in user may see: the base ones, then the ones contributed by the optional
 * features that are available (`useFeatures().navItems`, see src/lib/features/).
 */
export function visibleNavItems(
  hasAnyPermission: (keys: string[]) => boolean,
  featureItems: NavItem[] = [],
): NavItem[] {
  return [...NAV_ITEMS, ...featureItems].filter(
    (item) => !item.requiresAnyPermission || hasAnyPermission(item.requiresAnyPermission),
  );
}
