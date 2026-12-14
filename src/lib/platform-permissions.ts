/**
 * Platform-scoped permission keys the UI gates on. Mirrors the subset of the backend's
 * `PLATFORM_PERMISSIONS` catalog (`platform-permissions.constant.ts`) that this app checks
 * directly; the role editor itself never hardcodes the list - it loads the full catalog from
 * `GET /platforms/:id/roles/catalog`, so a permission added on the backend shows up there
 * without any change here.
 *
 * Not to be confused with `PERMISSIONS` in `./permissions.ts`, which are BackOS-wide (global)
 * permissions: these only ever mean something inside ONE platform.
 */
export const PLATFORM_PERMISSIONS = {
  PLATFORM_UPDATE: "platform.update",
  PLATFORM_MANAGE_MEMBERS: "platform.manage-members",
  PLATFORM_MANAGE_ROLES: "platform.manage-roles",
  ENTITY_MANAGE: "entity.manage",
  FIELD_MANAGE: "field.manage",
  DATA_CREATE: "data.create",
  DATA_READ: "data.read",
  DATA_UPDATE: "data.update",
  DATA_DELETE: "data.delete",
  GENERATOR_EXECUTE: "generator.execute",
  RUNTIME_MANAGE: "runtime.manage",
  PLANNING_MANAGE: "planning.manage",
} as const;

/** Suggested starting point for the "Data Operator" role: records only, never the structure. */
export const DATA_OPERATOR_PERMISSIONS: readonly string[] = [
  PLATFORM_PERMISSIONS.DATA_CREATE,
  PLATFORM_PERMISSIONS.DATA_READ,
  PLATFORM_PERMISSIONS.DATA_UPDATE,
  PLATFORM_PERMISSIONS.DATA_DELETE,
];
