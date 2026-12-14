import { ApiError, StepUpRequiredError } from "./errors.ts";
import type { StepUpMethod } from "./errors.ts";

/** Returns the headers proving the re-authentication (`X-TOTP-Code` or `X-Step-Up-Token`). */
export type StepUpHandler = (method: StepUpMethod, previousError: string | null) => Promise<Record<string, string>>;

export const MAX_STEP_UP_ATTEMPTS = 3;

/** Which proof does the server want? Only a 401 carrying the dedicated `error` code counts. */
export function stepUpMethodOf(status: number, body: unknown): StepUpMethod | null {
  if (status !== 401) return null;
  const code = (body as { error?: unknown } | undefined)?.error;
  if (code === "StepUpRequired") return "totp";
  if (code === "StepUpPasskeyRequired") return "passkey";
  return null;
}

/**
 * Runs `exec`; if the server asks for a step-up, collects it through the handler and runs `exec` again
 * with the proof headers. A wrong or already-used code (401) is asked again, up to
 * MAX_STEP_UP_ATTEMPTS times in total, with the server's message shown in the dialog. Cancelling the
 * dialog makes the handler reject (`StepUpCancelledError`), which propagates untouched. Any other error
 * (403, 500, network...) is NOT retried.
 */
export async function runWithStepUp<T>(
  exec: (extraHeaders: Record<string, string>) => Promise<T>,
  getHandler: () => StepUpHandler | null,
): Promise<T> {
  try {
    return await exec({});
  } catch (error) {
    if (!(error instanceof StepUpRequiredError) || !getHandler()) throw error;

    let method = error.method;
    let lastError: Error = error;
    for (let attempt = 0; attempt < MAX_STEP_UP_ATTEMPTS; attempt++) {
      const handler = getHandler();
      if (!handler) break;
      const headers = await handler(method, attempt === 0 ? null : lastError.message);
      try {
        return await exec(headers);
      } catch (retryError) {
        if (retryError instanceof StepUpRequiredError) {
          method = retryError.method;
          lastError = retryError;
        } else if (retryError instanceof ApiError && retryError.statusCode === 401) {
          lastError = retryError;
        } else {
          throw retryError;
        }
      }
    }
    throw lastError;
  }
}
