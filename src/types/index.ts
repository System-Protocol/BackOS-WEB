// ----------------------------------------------------------
// Auth / Users
// ----------------------------------------------------------

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Answer of `POST /auth/login/recovery`. For an account that owns passkeys the server does NOT open a
 * full session: it returns a short "recovery session" (`recoveryOnly`, no refresh token) that can only
 * register a new passkey and revoke lost ones.
 */
export type RecoveryLoginResult = AuthTokens | { accessToken: string; recoveryOnly: true };

export interface Passkey {
  id: string;
  name: string;
  deviceType: "singleDevice" | "multiDevice" | string;
  backedUp: boolean;
  transports: string[];
  createdAt: string;
  lastUsedAt: string | null;
}

export interface PasskeyList {
  passkeys: Passkey[];
  /** True once the account owns at least two passkeys (a lost device is then not a lockout). */
  recommendedMinimumReached: boolean;
}

export type UserStatus = "INVITED" | "ACTIVATING" | "ACTIVE" | "SUSPENDED" | "DISABLED";

/** Mirrors the backend's `StatusChangeReason` enum (`prisma/schema.prisma`). */
export type StatusChangeReason =
  | "ONBOARDING"
  | "VOLUNTARY_LEAVE"
  | "TERMINATION"
  | "LONG_LEAVE"
  | "SECURITY_SUSPENSION"
  | "PERIODIC_CLEANUP"
  | "OTHER";

/** Mirrors the backend's `RetentionAction` enum (`dto/process-disabled-user.dto.ts`). */
export type RetentionAction = "ANONYMIZE" | "DELETE";

export interface UserStatusHistoryEntry {
  id: string;
  userId: string | null;
  previousStatus: UserStatus | null;
  newStatus: UserStatus;
  reason: StatusChangeReason | null;
  comment: string | null;
  changedById: string | null;
  createdAt: string;
}

export interface UserStatusAudit {
  userId: string;
  deactivationCount: number;
  totalDeactivatedDays: number;
  history: UserStatusHistoryEntry[];
}

export interface UserRoleRef {
  role: { id: string; name: string };
}

export interface User {
  id: string;
  workEmail: string;
  firstName: string;
  lastName: string;
  username: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
  userRoles: UserRoleRef[];
}

export interface UserProfileDetails {
  personalEmail: string | null;
  bio: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  location: string | null;
  country: string | null;
  company: string | null;
  jobTitle: string | null;
  websiteUrl: string | null;
  avatarUrl: string | null;
  language: string | null;
  timezone: string | null;
  socialLinks: Record<string, string> | null;
}

export interface CurrentUserJwt {
  userId: string;
  email: string;
  permissions: string[];
  /** "recovery" = restricted session obtained with a recovery code (passkey registration only). */
  scope?: string;
}

// ----------------------------------------------------------
// RBAC
// ----------------------------------------------------------

export interface Permission {
  id: string;
  key: string;
  description: string | null;
}

export interface RolePermissionRef {
  permission: Permission;
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  level: number;
  createdAt: string;
  updatedAt: string;
  rolePermissions: RolePermissionRef[];
}

// ----------------------------------------------------------
// Audit
// ----------------------------------------------------------

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  user?: { id: string; workEmail: string } | null;
}

// ----------------------------------------------------------
// Platforms
// ----------------------------------------------------------

export type PlatformStatus = "DRAFT" | "GENERATING" | "ACTIVE" | "ERROR" | "ARCHIVED";

/** Runtime state of a generated backend's Node.js process, managed by RuntimeManagerService on the backend. */
export type RuntimeStatus = "STOPPED" | "STARTING" | "RUNNING" | "CRASHED";

export interface Platform {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  url: string | null;
  status: PlatformStatus;
  ownerId: string;
  generatedPort: number | null;
  runtimeStatus?: RuntimeStatus;
  runtimePid?: number | null;
  runtimeStartedAt?: string | null;
  /**
   * Set the instant the platform is archived, cleared the instant it is restored - `null` for
   * any non-archived platform. The backend permanently deletes an archived platform once this
   * is more than `PLATFORM_ARCHIVE_RETENTION_DAYS` (30 by default) in the past - see
   * `PlatformsService.archive()`/`restore()`/`purgeExpiredArchives()`. Re-archiving after a
   * restore always writes a fresh timestamp, so the countdown restarts from zero rather than
   * resuming.
   */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * A role scoped to ONE platform. Every platform has exactly one system role, "ADMIN"
 * (`isSystem: true`: fixed, cannot be renamed, edited or deleted); every other role is a custom
 * one an owner / ADMIN created (e.g. "Data Operator", "RH"), each a separate copy on its own
 * platform - two platforms can both have an "RH" role with different permissions.
 */
export interface PlatformRoleRef {
  id: string;
  name: string;
  isSystem: boolean;
}

/** A platform role with its permission keys, as returned by `GET /platforms/:id/roles`. */
export interface PlatformRole extends PlatformRoleRef {
  platformId: string;
  createdAt: string;
  updatedAt: string;
  /** Empty for the system ADMIN role: its permissions are implicit (everything grantable). */
  rolePermissions: { id: string; platformPermission: { id: string; key: string; description: string | null } }[];
}

/** One entry of the platform permission catalog; `grantable` = the caller holds it, so may put it in a role. */
export interface PlatformPermissionItem {
  key: string;
  description: string | null;
  grantable: boolean;
}

/** The caller's own effective access on one platform (`GET /platforms/:id/my-access`). */
export interface PlatformAccess {
  isOwner: boolean;
  isAdmin: boolean;
  role: PlatformRoleRef | null;
  /** Platform-scoped permission keys held (owner and ADMIN hold every one). */
  permissions: string[];
}

export interface PlatformMember {
  id: string;
  platformId: string;
  userId: string;
  platformRoleId: string;
  platformRole: PlatformRoleRef;
  removalRequestedAt: string | null;
  removalRequestedById: string | null;
  createdAt: string;
  updatedAt: string;
  user: { id: string; username: string; workEmail: string; firstName: string; lastName: string };
}

// ----------------------------------------------------------
// Entities / Fields
// ----------------------------------------------------------

export type FieldType =
  | "STRING"
  | "TEXT"
  | "NUMBER"
  | "BOOLEAN"
  | "DATE"
  | "IMAGE"
  | "FILE"
  | "VIDEO"
  | "MEDIA"
  | "URL"
  | "JSON"
  | "ENUM";

/**
 * Field types whose value is a reference (URL) to a file uploaded through the generated backend's
 * `POST /uploads`. `MEDIA` accepts an image OR a video - the natural type for a mixed gallery.
 */
export const UPLOAD_FIELD_TYPES: ReadonlySet<FieldType> = new Set<FieldType>(["IMAGE", "VIDEO", "MEDIA", "FILE"]);

/**
 * A reusable, named set of options (e.g. "Project Status": DRAFT / IN_PROGRESS / DONE) a platform
 * owner defines once and picks for any number of ENUM fields across the platform's entities. See
 * `enumDefinitionsApi` and `common/utils/enum-value.util.ts` on the backend for the value shape
 * restriction (letters/digits/underscore) - the exact same string is both the Prisma enum member
 * name in the generated backend and the literal value its API speaks in.
 */
export interface EnumDefinition {
  id: string;
  name: string;
  values: string[];
  platformId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Field {
  id: string;
  name: string;
  column: string;
  type: FieldType;
  required: boolean;
  unique: boolean;
  /** True when the field holds a LIST of values (tags, a gallery, ...) instead of a single one. */
  isArray: boolean;
  /** Set (and required) only when `type === "ENUM"`: which `EnumDefinition` this field uses. */
  enumDefinitionId: string | null;
  enumDefinition?: EnumDefinition | null;
  defaultValue: string | null;
  config: Record<string, unknown> | null;
  isArchived: boolean;
  order: number;
  entityId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Entity {
  id: string;
  name: string;
  tableName: string;
  platformId: string;
  isArchived: boolean;
  isSchedulable: boolean;
  authProtectCreate: boolean;
  authProtectRead: boolean;
  authProtectUpdate: boolean;
  authProtectDelete: boolean;
  createdAt: string;
  updatedAt: string;
  fields?: Field[];
}

// ----------------------------------------------------------
// Relations
// ----------------------------------------------------------

export type RelationType = "ONE_TO_ONE" | "ONE_TO_MANY" | "MANY_TO_MANY";

export interface Relation {
  id: string;
  platformId: string;
  type: RelationType;
  entityAId: string;
  entityBId: string;
  fieldNameOnA: string;
  fieldNameOnB: string;
  createdAt: string;
  updatedAt: string;
  /** Always populated by the backend (`RelationsService.list()` includes both), never optional. */
  entityA: Entity;
  entityB: Entity;
}

// ----------------------------------------------------------
// Service Catalog
// ----------------------------------------------------------

export interface ServiceConfigField {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
  placeholder?: string;
  /** Kind of input: a text box by default, a toggle for `boolean`, a numeric box for `number`. */
  type?: "string" | "boolean" | "number";
  /** Longer explanation shown under the field. */
  description?: string;
}

export interface ServiceBlueprint {
  key: string;
  name: string;
  description: string;
  /** Keys of the services that must be active on the platform before this one can be enabled. */
  dependsOn: string[];
  pnpmDependencies: Record<string, string>;
  configFields: ServiceConfigField[];
}

/**
 * One field of the PROFILE external users of a generated backend fill in after signing up
 * ("Auth & User" service, when external users are enabled). See `platformServicesApi.setProfileFields`.
 */
export interface ProfileFieldDefinition {
  name: string;
  /** SQL-safe column derived by the backend from `name` - present on fields already saved. */
  column: string;
  type: FieldType;
  required: boolean;
  isArray: boolean;
}

/** What is sent when saving the profile definition (the backend derives `column` itself). */
export type ProfileFieldInput = Pick<ProfileFieldDefinition, "name" | "type" | "required" | "isArray">;

export interface ProfileFieldsState {
  externalUsersEnabled: boolean;
  fields: ProfileFieldDefinition[];
}

export interface PlatformServiceState {
  serviceKey: string;
  config: Record<string, unknown> | null;
  hasSecretConfig: boolean;
  createdAt: string;
  updatedAt: string;
}

// ----------------------------------------------------------
// Generator
// ----------------------------------------------------------

/**
 * `AWAITING_APPROVAL`: an ADMIN (or another non-owner) requested a generation and the platform
 * owner has not approved it yet - nothing is queued or running until they do.
 */
export type GenerationStatus = "AWAITING_APPROVAL" | "PENDING" | "RUNNING" | "SUCCESS" | "FAILED";

export interface Generation {
  id: string;
  platformId: string;
  triggeredById: string | null;
  approvedById: string | null;
  approvedAt: string | null;
  status: GenerationStatus;
  logs: string | null;
  errorMsg: string | null;
  startedAt: string;
  finishedAt: string | null;
}

// ----------------------------------------------------------
// Files
// ----------------------------------------------------------

export type FileCategory = "DOCUMENT" | "SPREADSHEET" | "PRESENTATION" | "IMAGE" | "ARCHIVE";

export interface FileAsset {
  id: string;
  uploaderId: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  extension: string;
  category: FileCategory;
  sizeBytes: number;
  planningEntryId: string | null;
  /** A file attaches to at most ONE of these three - see `FilesService.assertSingleParent()` on the backend. */
  projectId: string | null;
  contractId: string | null;
  createdAt: string;
}

// ----------------------------------------------------------
// Planning
// ----------------------------------------------------------

/** Mirrors the backend's `PlanningItemType` enum (`schema.prisma`). */
export type PlanningItemType =
  | "EVENT"
  | "TASK"
  | "NOTE"
  | "MILESTONE"
  | "SHIFT"
  | "LEAVE"
  | "ON_CALL"
  | "MEETING"
  | "HOLIDAY";
export type PlanningItemStatus = "TODO" | "IN_PROGRESS" | "DONE";
/** Mirrors the backend's `PlanningWeekDay` enum (`schema.prisma`). */
export type PlanningWeekDay =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export interface PlanningResponsibleUser {
  id: string;
  firstName: string;
  lastName: string;
  workEmail: string;
}

export interface PlanningResponsible {
  responsibleId: string | null;
  responsible: PlanningResponsibleUser | null;
}

export interface PlanningEntryAssignee {
  id: string;
  entryId: string;
  userId: string;
  createdAt: string;
  user?: { id: string; firstName: string; lastName: string };
}

export interface PlanningEntry {
  id: string;
  type: PlanningItemType;
  personalUserId: string | null;
  platformId: string | null;
  creatorId: string;
  title: string;
  description: string | null;
  startAt: string | null;
  endAt: string | null;
  dueDate: string | null;
  targetDate: string | null;
  status: PlanningItemStatus | null;
  createdAt: string;
  updatedAt: string;
  attachments?: FileAsset[];
  assignees?: PlanningEntryAssignee[];
  /** Set only on entries generated from a `PlanningProgram` template - see below. */
  programEntryId?: string | null;
  occurrenceDate?: string | null;
}

// ----------------------------------------------------------
// Planning Programs (recurring templates - e.g. "Sport", "Cours")
// ----------------------------------------------------------

/** Mirrors the backend's `ProgramActivationMode` (`dto/schedule-program.dto.ts`). */
export type ProgramActivationMode = "OFF" | "CONTINUOUS" | "SCHEDULED";

export interface PlanningProgramEntry {
  id: string;
  dayId: string;
  type: PlanningItemType;
  title: string;
  description: string | null;
  /** "HH:mm" 24h clock time, relative to whichever real date this gets applied to. Optional. */
  startTime: string | null;
  endTime: string | null;
  order: number;
}

export interface PlanningProgramDay {
  id: string;
  weekId: string;
  dayOfWeek: PlanningWeekDay;
  entries: PlanningProgramEntry[];
}

export interface PlanningProgramWeek {
  id: string;
  programId: string;
  weekIndex: number;
  days: PlanningProgramDay[];
}

export interface PlanningProgram {
  id: string;
  name: string;
  description: string | null;
  cycleWeeks: number;
  timezone: string | null;
  planningId: string | null;
  createdById: string;
  schedule: boolean;
  active: boolean;
  startDate: string | null;
  endDate: string | null;
  anchorDate: string | null;
  createdAt: string;
  updatedAt: string;
  weeks?: PlanningProgramWeek[];
}

/** Shape returned by the list endpoints - weeks are index-only (no days/entries). */
export interface PlanningProgramSummary extends Omit<PlanningProgram, "weeks"> {
  weeks?: { weekIndex: number }[];
}

/** Read-only result of previewing what a program resolves to on a given real date. */
export interface PlanningProgramPreview {
  date: string;
  active: boolean;
  weekIndex?: number;
  dayOfWeek?: PlanningWeekDay;
  entries: PlanningProgramEntry[];
}

// ----------------------------------------------------------
// Messaging
// ----------------------------------------------------------

export type ConversationType = "DIRECT" | "PLATFORM_CHANNEL";

export interface MessageSenderRef {
  id: string;
  firstName: string;
  lastName: string;
}

export interface MessageReplyRef {
  id: string;
  content: string | null;
  isDeletedForEveryone: boolean;
  sender: MessageSenderRef;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  /** `null` when `isDeletedForEveryone` is true - the backend never sends deleted content. */
  content: string | null;
  isDeletedForEveryone: boolean;
  replyTo?: MessageReplyRef | null;
  createdAt: string;
  sender?: MessageSenderRef;
}

export interface ConversationParticipant {
  id: string;
  conversationId: string;
  userId: string;
  user?: MessageSenderRef;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  platformId: string | null;
  createdAt: string;
  participants?: ConversationParticipant[];
  platform?: { id: string; name: string; slug: string };
  messages?: Message[];
  unreadCount: number;
}

// ----------------------------------------------------------
// Generic API
// ----------------------------------------------------------

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error: string;
  timestamp: string;
  path: string;
}

// ----------------------------------------------------------
// Clients / Contracts / Testimonials
// ----------------------------------------------------------

export type ClientType = "INDIVIDUAL" | "COMPANY";
export type ClientStatus = "PROSPECT" | "ONBOARDING" | "ACTIVE" | "SUSPENDED" | "TERMINATED" | "ARCHIVED";
export type ContractStatus = "DRAFT" | "PENDING_SIGNATURE" | "ACTIVE" | "EXPIRED" | "TERMINATED" | "CANCELED" | "ARCHIVED";

export interface ClientContract {
  id: string;
  clientId: string;
  title: string;
  description: string | null;
  status: ContractStatus;
  contractNumber: string;
  billingAmount: number | null;
  currency: string;
  serviceKey: string | null;
  signedAt: string | null;
  startedAt: string | null;
  expiresAt: string | null;
  /**
   * Set the instant the contract is archived, cleared the instant it is restored - mirrors
   * `Client.archivedAt`/`Platform.archivedAt`. The backend permanently deletes an archived
   * contract (and its files) once this is more than `CONTRACT_ARCHIVE_RETENTION_DAYS` (30 by
   * default) in the past - see `ClientsService.archiveContract()`/`restoreContract()`/
   * `purgeExpiredContractArchives()`. A contract archives/restores/purges independently of its
   * client.
   */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Only populated when fetched via `contractsApi.getById()` - not on the list nested under a client. */
  files?: FileAsset[];
}

export interface Client {
  id: string;
  type: ClientType;
  companyName: string | null;
  vatNumber: string | null;
  registrationNumber: string | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  streetAddress: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  status: ClientStatus;
  notes: string | null;
  testimonialText: string | null;
  testimonialRating: number | null;
  testimonialGivenAt: string | null;
  isTestimonialPublic: boolean;
  platformId: string | null;
  customServiceScope: string | null;
  /** Same countdown mechanism as `ClientContract.archivedAt` - see there for the full rationale. */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  platform?: { id: string; name: string; slug: string } | null;
  contracts?: ClientContract[];
  _count?: { contracts: number };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ----------------------------------------------------------
// Projects
// ----------------------------------------------------------

export type ProjectStatus = "PLANNED" | "IN_PROGRESS" | "ON_HOLD" | "COMPLETED" | "CANCELLED";

export interface Project {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  status: ProjectStatus;
  platformId: string | null;
  /** The client this project is being built for - see `ProjectsService.assertClientContractConsistency()` on the backend for the platform-consistency rule enforced when both are set. */
  clientId: string | null;
  /** The contract governing this project - must belong to `clientId` when both are set. */
  contractId: string | null;
  managerId: string | null;
  startAt: string | null;
  targetEndAt: string | null;
  completedAt: string | null;
  priority: number;
  createdAt: string;
  updatedAt: string;
  /** Only populated when fetched via `projectsApi.getById()` - not on the list. */
  files?: FileAsset[];
}

// ----------------------------------------------------------
// Generated backend API manifest
// ----------------------------------------------------------

export interface ApiManifestFieldShape {
  name: string;
  type: string;
  required: boolean;
  /** True on a field holding a file URL (IMAGE / VIDEO / MEDIA / FILE): upload first, then send the URL(s). */
  upload?: boolean;
  /** On an ENUM field: the exact allowed values (in order), the same ones the API validates against. */
  enumValues?: string[];
}

/**
 * Who may call a route of a generated backend: anyone (`public`), any signed-in account
 * (`authenticated`: internal staff or an external visitor), or internal accounts only (`internal`).
 */
export type ApiManifestAccess = "public" | "authenticated" | "internal";

export interface ApiManifestEndpoint {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  requiresAuth: boolean;
  access: ApiManifestAccess;
  description: string;
  requestBody: ApiManifestFieldShape[] | null;
  responseBody: ApiManifestFieldShape[] | "array" | null;
}

export interface ApiManifestResource {
  entity: string;
  tableName: string;
  basePath: string;
  endpoints: ApiManifestEndpoint[];
}

export interface ApiManifest {
  platform: { id: string; slug: string };
  publicBaseUrl: string;
  generatedAt: string;
  resourceCount: number;
  resources: ApiManifestResource[];
}
