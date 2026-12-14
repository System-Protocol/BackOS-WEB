import type { ApiErrorBody } from "@/types";

// Error classes of the API client. No framework or browser dependency, so they can be unit tested with
// the plain Node runner. Fields are declared explicitly (no constructor parameter properties) because
// Node's type-stripping mode does not support that syntax.

export class ApiError extends Error {
  readonly statusCode: number;
  readonly body?: ApiErrorBody;

  constructor(statusCode: number, message: string, body?: ApiErrorBody) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.body = body;
  }
}

export class SessionExpiredError extends Error {
  constructor() {
    super("Your session has expired. Please sign in again.");
    this.name = "SessionExpiredError";
  }
}

/**
 * Thrown when `fetch()` itself rejects - the browser could not even reach the server (offline,
 * DNS failure, connection refused, CORS misconfiguration, request timeout, ...). This is a
 * different failure mode from `ApiError`: there is no HTTP response body to humanize, so
 * without this wrapper the raw browser exception (often literally "TypeError: Failed to fetch")
 * would otherwise propagate straight into toasts and error banners - exactly the kind of
 * unreadable, non-human message this product explicitly wants to avoid everywhere.
 */
export class NetworkError extends Error {
  constructor() {
    super("Could not reach the server. Check your connection and try again.");
    this.name = "NetworkError";
  }
}

/** How the backend wants the caller to prove who it is again (see `@RequireStepUp()` on the backend). */
export type StepUpMethod = "totp" | "passkey";

/**
 * The backend answered 401 `StepUpRequired` (send an authenticator code) or `StepUpPasskeyRequired`
 * (confirm with a passkey). Handled centrally by `runWithStepUp()`: callers never see it when a handler
 * is registered (see `StepUpProvider`), the sensitive action simply pauses on a confirmation dialog.
 */
export class StepUpRequiredError extends Error {
  readonly method: StepUpMethod;

  constructor(method: StepUpMethod, message: string) {
    super(message);
    this.name = "StepUpRequiredError";
    this.method = method;
  }
}

/** The user closed the confirmation dialog without confirming. */
export class StepUpCancelledError extends Error {
  constructor() {
    super("Confirmation cancelled.");
    this.name = "StepUpCancelledError";
  }
}
