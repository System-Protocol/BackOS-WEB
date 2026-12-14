import { siteConfig } from "@/config/site.config";
import type { FieldType } from "@/types";
import { getStoredSession, refreshSession } from "./generated-auth";

/**
 * Talks directly to a GENERATED platform's own backend - e.g. the `Projects` table of a
 * "Portfolio" platform - through the gateway reverse proxy described in the backend's
 * `src/gateway/GATEWAY_README.md`. This is deliberately a separate, much simpler client from
 * `lib/api/client.ts` (the BackOS control-plane API client), for an important reason:
 *
 * A generated backend has its OWN, independent authentication system (the "Auth & User" service)
 * - it does not accept or understand BackOS session tokens, which are signed with a completely
 * different secret. What this client sends instead is the platform's INTERNAL session (see
 * `generated-auth.ts`): the person signs in to that backend with their BackOS username + current
 * authenticator code, and the resulting token is attached to every request. Internal accounts are
 * the only ones allowed to:
 *   - create / edit / delete data of a protected table,
 *   - upload videos,
 *   - see UNPUBLISHED records of a schedulable table (`?includeUnpublished=true`),
 *   - use the Scheduler's `/tasks` routes.
 * Without that session, a protected route answers 401, surfaced here as `GeneratedSignInRequiredError`
 * so the UI can offer the sign-in form instead of a confusing generic failure.
 */

export class GeneratedBackendUnreachableError extends Error {
  constructor() {
    super(
      "This platform's backend isn't reachable right now. Make sure it has been generated and started from the Runtime tab.",
    );
    this.name = "GeneratedBackendUnreachableError";
  }
}

/** 401: the route needs a signed-in internal account, and there is none (or its session ended). */
export class GeneratedSignInRequiredError extends Error {
  constructor() {
    super(
      "Sign in to this platform's backend with your BackOS username and the current code from your authenticator app to continue.",
    );
    this.name = "GeneratedSignInRequiredError";
  }
}

/** 403: signed in, but this account is not allowed to do that (e.g. an external account writing data). */
export class GeneratedEntityProtectedError extends Error {
  constructor(message?: string) {
    super(message || "Your account isn't allowed to do this on this platform's backend (internal accounts only).");
    this.name = "GeneratedEntityProtectedError";
  }
}

export class GeneratedRecordValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeneratedRecordValidationError";
  }
}

export class GeneratedUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeneratedUploadError";
  }
}

/** Builds a gateway URL for a FIXED route of the generated backend (not a dynamic entity table) - e.g. `/auth/internal/accounts`. */
export function buildGatewayUrl(platformSlug: string, path: string, query?: Record<string, string>): string {
  const search = query ? new URLSearchParams(query).toString() : "";
  const url = `${siteConfig.generatedGatewayUrl}/${platformSlug}${path}`;
  return search ? `${url}?${search}` : url;
}

function buildUrl(platformSlug: string, tableName: string, recordId?: string, query?: Record<string, string>): string {
  // The public gateway path is `/generated/<slug>/<resource>` and nothing else: the gateway
  // middleware itself prepends the generated backend's INTERNAL prefix (`generated-api`), so the
  // public path must never contain a prefix segment of its own (see
  // `generated-backend-proxy.middleware.ts` on the backend).
  const base = `${siteConfig.generatedGatewayUrl}/${platformSlug}/${tableName}`;
  const url = recordId ? `${base}/${recordId}` : base;
  const search = query ? new URLSearchParams(query).toString() : "";
  return search ? `${url}?${search}` : url;
}

function messageFromBody(body: { message?: string | string[] } | undefined): string | undefined {
  return Array.isArray(body?.message) ? body?.message.join(" ") : body?.message;
}

/**
 * Low-level authenticated request to a generated backend (silent token refresh on a stale 401,
 * consistent error mapping). Exported so other admin-style clients for FIXED routes of the
 * generated backend - not a dynamic entity table - can reuse the exact same session handling
 * instead of duplicating it (see `generated-admin.ts`).
 */
export async function request<T>(platformSlug: string, url: string, init: RequestInit): Promise<T> {
  const attempt = async (): Promise<Response> => {
    const session = getStoredSession(platformSlug);
    const headers: HeadersInit = { "Content-Type": "application/json", ...init.headers };
    if (session) (headers as Record<string, string>).Authorization = `Bearer ${session.accessToken}`;
    try {
      return await fetch(url, { ...init, headers });
    } catch {
      throw new GeneratedBackendUnreachableError();
    }
  };

  let res = await attempt();

  // A 401 with a stored session most likely means the short-lived access token (15 minutes by
  // default) has simply expired, not that access was actually denied. Silently refresh once and
  // retry before giving up, so a routine token expiry never surfaces as an error to someone who
  // already signed in.
  if (res.status === 401 && getStoredSession(platformSlug)) {
    const refreshed = await refreshSession(platformSlug);
    if (refreshed) res = await attempt();
  }

  // 404 here is deliberately ambiguous between "platform not routable right now" (stopped,
  // still generating, ...) and "no such record" - the gateway itself returns a generic 404 for
  // both an unknown/non-running platform slug and any downstream 404, by design. The records
  // page disambiguates using the platform's own status/runtime information.
  if (res.status === 404) throw new GeneratedBackendUnreachableError();

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json().catch(() => undefined) : undefined;

  if (res.status === 401) throw new GeneratedSignInRequiredError();
  if (res.status === 403) throw new GeneratedEntityProtectedError(messageFromBody(body));

  if (!res.ok) {
    throw new GeneratedRecordValidationError(
      messageFromBody(body) || "This entry couldn't be saved. Check the highlighted fields.",
    );
  }

  return body as T;
}

export interface ListOptions {
  /**
   * For a SCHEDULABLE table (one with an availability window): also return records that are not
   * published right now - scheduled for later, or already expired. The backend only honours this
   * for an INTERNAL account, so it is only sent when a session exists; without one the flag is
   * silently dropped and the published records alone come back (the caller can tell from its own
   * session state - see the records page's notice).
   */
  includeUnpublished?: boolean;
}

function unpublishedQuery(platformSlug: string, options?: ListOptions): Record<string, string> | undefined {
  return options?.includeUnpublished && getStoredSession(platformSlug) ? { includeUnpublished: "true" } : undefined;
}

/** Generic CRUD client for a single entity/table of a generated platform. */
export const generatedRecordsApi = {
  list: <T = Record<string, unknown>>(platformSlug: string, tableName: string, options?: ListOptions) =>
    request<T[]>(platformSlug, buildUrl(platformSlug, tableName, undefined, unpublishedQuery(platformSlug, options)), {
      method: "GET",
    }),

  /**
   * NOTE for schedulable tables: an unpublished record answers 404 (indistinguishable from a
   * missing one) unless `includeUnpublished` is set and an internal session exists.
   */
  getById: <T = Record<string, unknown>>(
    platformSlug: string,
    tableName: string,
    recordId: string,
    options?: ListOptions,
  ) =>
    request<T>(platformSlug, buildUrl(platformSlug, tableName, recordId, unpublishedQuery(platformSlug, options)), {
      method: "GET",
    }),

  create: <T = Record<string, unknown>>(platformSlug: string, tableName: string, data: Record<string, unknown>) =>
    request<T>(platformSlug, buildUrl(platformSlug, tableName), { method: "POST", body: JSON.stringify(data) }),

  update: <T = Record<string, unknown>>(
    platformSlug: string,
    tableName: string,
    recordId: string,
    data: Record<string, unknown>,
  ) =>
    request<T>(platformSlug, buildUrl(platformSlug, tableName, recordId), {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  remove: (platformSlug: string, tableName: string, recordId: string) =>
    request<{ message?: string }>(platformSlug, buildUrl(platformSlug, tableName, recordId), { method: "DELETE" }),
};

// ----------------------------------------------------------------------------------------------
// Uploads
// ----------------------------------------------------------------------------------------------

/** Images and documents: 5 MB. Matches the generated backend (`uploads.multer-config.ts`). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Videos: 100 MB. Matches the generated backend. (A reverse proxy in front may set a lower limit.) */
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const DOCUMENT_TYPES = ["application/pdf"];

/** MIME types an upload control for this field type lets through (also used for `<input accept>`). */
export function acceptedMimeTypes(fieldType: FieldType = "FILE"): string[] {
  switch (fieldType) {
    case "IMAGE":
      return IMAGE_TYPES;
    case "VIDEO":
      return VIDEO_TYPES;
    case "MEDIA":
      return [...IMAGE_TYPES, ...VIDEO_TYPES];
    default:
      return [...IMAGE_TYPES, ...DOCUMENT_TYPES];
  }
}

const UNSUPPORTED_TYPE_MESSAGE: Partial<Record<FieldType, string>> = {
  IMAGE: "Only JPEG, PNG, GIF or WEBP images are supported.",
  VIDEO: "Only MP4, WEBM or MOV videos are supported.",
  MEDIA: "Only images (JPEG, PNG, GIF, WEBP) or videos (MP4, WEBM, MOV) are supported.",
};

/**
 * Client-side type/size checks: a UX nicety only (fast feedback, no wasted upload of a big video) -
 * the generated backend enforces the same allowlist and size caps itself regardless.
 */
export function validateUploadFile(file: File, fieldType: FieldType = "FILE"): void {
  if (!acceptedMimeTypes(fieldType).includes(file.type)) {
    throw new GeneratedUploadError(
      UNSUPPORTED_TYPE_MESSAGE[fieldType] ?? "Only JPEG, PNG, GIF, WEBP images or PDF files are supported.",
    );
  }
  const isVideo = VIDEO_TYPES.includes(file.type);
  if (file.size > (isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
    throw new GeneratedUploadError(`This file is larger than the ${isVideo ? 100 : 5} MB limit.`);
  }
}

/**
 * Uploads ONE file to a generated platform's own `UploadsController` (through the gateway) and
 * returns the fully-qualified, publicly-reachable URL to store on an `IMAGE` / `VIDEO` / `MEDIA` /
 * `FILE` field. To fill an ARRAY field with several files, call this once per file and store the
 * URLs together (the backend takes one file per request).
 *
 * Uploading requires an INTERNAL session on the generated backend (see `generated-auth.ts`): the
 * check is made up front, before the file is sent, so a large video is never uploaded just to be
 * refused. Any error message the backend gives (storage full, too many uploads, ...) is passed through.
 */
export async function uploadToGeneratedBackend(
  platformSlug: string,
  file: File,
  fieldType: FieldType = "FILE",
  options: {
    /**
     * Whether an internal session is required to upload (default: yes). Pass `false` for a platform
     * WITHOUT the Auth & User service, whose uploads are not gated by any sign-in.
     */
    requireSession?: boolean;
  } = {},
): Promise<string> {
  validateUploadFile(file, fieldType);
  if ((options.requireSession ?? true) && !getStoredSession(platformSlug)) throw new GeneratedSignInRequiredError();

  const formData = new FormData();
  formData.append("file", file);

  const attempt = async (): Promise<Response> => {
    const session = getStoredSession(platformSlug);
    try {
      return await fetch(`${siteConfig.generatedGatewayUrl}/${platformSlug}/uploads`, {
        method: "POST",
        headers: session ? { Authorization: `Bearer ${session.accessToken}` } : {},
        body: formData,
      });
    } catch {
      throw new GeneratedBackendUnreachableError();
    }
  };

  let res = await attempt();
  if (res.status === 401 && getStoredSession(platformSlug)) {
    const refreshed = await refreshSession(platformSlug);
    if (refreshed) res = await attempt();
  }

  if (res.status === 404) throw new GeneratedBackendUnreachableError();
  const body = await res.json().catch(() => undefined);

  if (res.status === 401) throw new GeneratedSignInRequiredError();
  if (res.status === 403) throw new GeneratedEntityProtectedError(messageFromBody(body));
  if (!res.ok) {
    // 400 unsupported / corrupt file, 413 too large, 429 too many uploads, 507 storage full...
    throw new GeneratedUploadError(messageFromBody(body) || "This file couldn't be uploaded. Please try again.");
  }

  // The backend returns a relative path (e.g. "/uploads/<uuid>.png") - it doesn't know its own
  // public gateway URL, so the absolute URL is built here from the same base used for every
  // other call to this platform's backend.
  return `${siteConfig.generatedGatewayUrl}/${platformSlug}${body.url}`;
}
