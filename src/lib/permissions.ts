export const PERMISSIONS = {
  USERS_READ: "users.read",
  USERS_CREATE: "users.create",
  USERS_UPDATE: "users.update",
  USERS_DEACTIVATE: "users.deactivate",
  USERS_DELETE: "users.delete",
  USERS_EXPORT: "users.export",
  USERS_MANAGE_ROLES: "users.manage-roles",

  ROLES_CREATE: "roles.create",
  ROLES_READ: "roles.read",
  ROLES_UPDATE: "roles.update",
  ROLES_DELETE: "roles.delete",
  PERMISSIONS_READ: "permissions.read",

  AUDIT_READ: "audit.read",

  PLATFORM_CREATE: "platform.create",
  PLATFORM_READ: "platform.read",
  PLATFORM_UPDATE: "platform.update",
  PLATFORM_DELETE: "platform.delete",
  PLATFORM_TRANSFER_OWNERSHIP: "platform.transfer-ownership",
  PLATFORM_MANAGE_MEMBERS: "platform.manage-members",

  ENTITY_CREATE: "entity.create",
  ENTITY_READ: "entity.read",
  ENTITY_UPDATE: "entity.update",
  ENTITY_DELETE: "entity.delete",

  FIELD_CREATE: "field.create",
  FIELD_READ: "field.read",
  FIELD_UPDATE: "field.update",
  FIELD_DELETE: "field.delete",

  GENERATOR_EXECUTE: "generator.execute",
  GENERATION_READ: "generation.read",

  FILE_MANAGE: "file.manage",
  PLANNING_READ: "planning.read",
  PLANNING_MANAGE: "planning.manage",

  CLIENT_CREATE: "client.create",
  CLIENT_READ: "client.read",
  CLIENT_UPDATE: "client.update",
  CLIENT_DELETE: "client.delete",
  CLIENT_MANAGE_TESTIMONIALS: "client.manage-testimonials",

  CONTRACT_CREATE: "contract.create",
  CONTRACT_READ: "contract.read",
  CONTRACT_UPDATE: "contract.update",
  CONTRACT_DELETE: "contract.delete",

  PROJECT_CREATE: "project.create",
  PROJECT_READ: "project.read",
  PROJECT_UPDATE: "project.update",
  PROJECT_DELETE: "project.delete",

  BACKUP_MANAGE: "backup.manage",
  RUNTIME_MANAGE: "runtime.manage",
} as const;
