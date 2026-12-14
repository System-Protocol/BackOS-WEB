/**
 * Which tabs of a platform's detail page a given person may see. One place, so the tab bar and
 * the direct-URL guard in `platforms/[id]/layout.tsx` can never disagree.
 *
 * The rules follow what the backend actually lets each kind of member do (see the platform
 * permission catalog, `PLATFORM_PERMISSIONS`, and the `assertCan…` checks of each service):
 *
 *  - Overview and Planning: everyone who can open the platform.
 *  - Channel: owner and members only - the backend refuses it to a global reader who isn't a member.
 *  - Entities: whoever manages the structure OR works with records (a "Data Operator" reaches
 *    records through this tab).
 *  - Enums, Relations: structure only. A "Data Operator" is meant to work on records "never the
 *    structure", so these stay hidden from them.
 *  - Users: the accounts of the generated backend. Needs an internal account there, which only the
 *    owner, the ADMIN and holders of a data permission have.
 *  - Runtime: whoever can run or trigger the backend.
 *  - Members, Roles, Services, Generations: administrative, unchanged.
 *
 * Hiding a tab is a UX affordance, never a security boundary: the backend re-checks every request.
 */

export type PlatformTabKey =
  | "overview"
  | "channel"
  | "entities"
  | "enums"
  | "relations"
  | "members"
  | "roles"
  | "services"
  | "users"
  | "generations"
  | "runtime"
  | "planning";

export interface PlatformTabInfo {
  key: PlatformTabKey;
  label: string;
  /** Path segment after `/platforms/:id/` - empty for the overview. */
  segment: string;
}

/** Display order. */
export const PLATFORM_TABS: readonly PlatformTabInfo[] = [
  { key: "overview", label: "Overview", segment: "" },
  { key: "channel", label: "Channel", segment: "channel" },
  { key: "entities", label: "Entities", segment: "entities" },
  { key: "enums", label: "Enums", segment: "enums" },
  { key: "relations", label: "Relations", segment: "relations" },
  { key: "members", label: "Members", segment: "members" },
  { key: "roles", label: "Roles", segment: "roles" },
  { key: "services", label: "Services", segment: "services" },
  { key: "users", label: "Users", segment: "users" },
  { key: "generations", label: "Generations", segment: "generations" },
  { key: "runtime", label: "Runtime", segment: "runtime" },
  { key: "planning", label: "Planning", segment: "planning" },
];

/** What `visiblePlatformTabs` needs to know about the person looking at the platform. */
export interface PlatformTabAccess {
  isOwner: boolean;
  isAdmin: boolean;
  /** Owner, or holds a role on this platform. False for a BackOS-wide reader who isn't a member. */
  isMember: boolean;
  /** Holds BackOS-wide `platform.read` (sees every platform, read-only). */
  isGlobalReader: boolean;
  /** Holds at least one of the platform's `data.*` permissions. */
  hasDataAccess: boolean;
  canManageEntities: boolean;
  canManageFields: boolean;
  canManageMembers: boolean;
  canManageRoles: boolean;
  canManageServices: boolean;
  canManageRuntime: boolean;
  canTriggerGeneration: boolean;
  canReadGenerations: boolean;
}

export function canSeePlatformTab(key: PlatformTabKey, a: PlatformTabAccess): boolean {
  const elevated = a.isOwner || a.isAdmin;
  const managesStructure = a.canManageEntities || a.canManageFields;

  switch (key) {
    case "overview":
    case "planning":
      return true;
    case "channel":
      return a.isMember;
    case "entities":
      return elevated || managesStructure || a.hasDataAccess || a.isGlobalReader;
    case "enums":
    case "relations":
      return elevated || managesStructure || a.isGlobalReader;
    case "members":
      return a.canManageMembers;
    case "roles":
      return a.canManageRoles || elevated;
    case "services":
      return a.canManageServices;
    case "users":
      return elevated || a.hasDataAccess;
    case "generations":
      return a.canReadGenerations;
    case "runtime":
      return elevated || a.canManageRuntime || a.canTriggerGeneration;
  }
}

export function visiblePlatformTabs(access: PlatformTabAccess): PlatformTabInfo[] {
  return PLATFORM_TABS.filter((tab) => canSeePlatformTab(tab.key, access));
}

/**
 * The tab a pathname belongs to, or null when it isn't one of the tab pages. Nested routes belong
 * to their first segment (`…/entities/:entityId/records` is the "entities" tab).
 */
export function platformTabForPath(pathname: string, basePath: string): PlatformTabKey | null {
  if (pathname === basePath || pathname === `${basePath}/`) return "overview";
  if (!pathname.startsWith(`${basePath}/`)) return null;
  const segment = pathname.slice(basePath.length + 1).split("/")[0];
  return PLATFORM_TABS.find((tab) => tab.segment === segment)?.key ?? null;
}
