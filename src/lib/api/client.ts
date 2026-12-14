import { siteConfig } from "@/config/site.config";
import { tokenStorage } from "@/lib/auth/token-storage";
import { humanizeErrorMessage } from "@/lib/utils/error-humanizer";
import type { ApiErrorBody } from "@/types";
import { ApiError, NetworkError, SessionExpiredError, StepUpRequiredError } from "./errors";
import { runWithStepUp, stepUpMethodOf, type StepUpHandler } from "./step-up";

export * from "./errors";
export type { StepUpHandler } from "./step-up";

let stepUpHandler: StepUpHandler | null = null;

/** Registers the UI that collects the re-authentication. Returns an unregister function. */
export function registerStepUpHandler(handler: StepUpHandler): () => void {
  stepUpHandler = handler;
  return () => {
    if (stepUpHandler === handler) stepUpHandler = null;
  };
}

const withStepUp = <T,>(exec: (extraHeaders: Record<string, string>) => Promise<T>) =>
  runWithStepUp(exec, () => stepUpHandler);

function messageOf(body: unknown): string {
  const raw = (body as Partial<ApiErrorBody> | undefined)?.message;
  return humanizeErrorMessage(Array.isArray(raw) ? raw[0] : raw);
}

async function readJson(res: Response): Promise<unknown> {
  const isJson = res.headers.get("content-type")?.includes("application/json");
  return isJson ? await res.json().catch(() => undefined) : undefined;
}

/** Wraps a raw `fetch()` call so any network-level failure becomes a `NetworkError`, never a raw browser exception. */
async function safeFetch(input: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch {
    throw new NetworkError();
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function attemptRefresh(): Promise<boolean> {
  const desktop = typeof window === "undefined" ? undefined : window.backosDesktop?.session;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        // Desktop app: the main process renews the session with the refresh token it keeps; the page only
        // receives the new 15-minute access token.
        if (desktop) {
          const result = await desktop.refresh();
          if (result.status !== "ok") return false;
          tokenStorage.setAccessToken(result.accessToken);
          return true;
        }

        const refreshToken = tokenStorage.getRefreshToken();
        if (!refreshToken) return false;
        const res = await safeFetch(`${siteConfig.apiUrl}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) return false;
        const data = await res.json();
        await tokenStorage.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  skipAuth?: boolean;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(`${siteConfig.apiUrl}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function rawRequest<T>(
  path: string,
  options: RequestOptions,
  retried = false,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...extraHeaders };

  if (!options.skipAuth) {
    const token = tokenStorage.getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await safeFetch(buildUrl(path, options.query), {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return undefined as T;
  const body = await readJson(res);

  if (res.status === 401) {
    // A step-up request is NOT an expired session: never refresh/sign out for it.
    const method = stepUpMethodOf(res.status, body);
    if (method) throw new StepUpRequiredError(method, messageOf(body));

    if (!options.skipAuth && !retried) {
      const refreshed = await attemptRefresh();
      if (refreshed) return rawRequest<T>(path, options, true, extraHeaders);
      tokenStorage.clear();
      throw new SessionExpiredError();
    }
  }

  if (!res.ok) {
    const message = humanizeErrorMessage((body as ApiErrorBody | undefined)?.message);
    throw new ApiError(res.status, message, body as ApiErrorBody | undefined);
  }

  return body as T;
}

/** For multipart/form-data uploads. Never set Content-Type manually — the browser sets the boundary. */
async function uploadRequest<T>(path: string, formData: FormData): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStorage.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await safeFetch(buildUrl(path), { method: "POST", headers, body: formData });

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await res.json().catch(() => undefined) : undefined;

  if (!res.ok) {
    const message = humanizeErrorMessage((body as ApiErrorBody | undefined)?.message);
    throw new ApiError(res.status, message, body);
  }
  return body as T;
}

/** Downloads a file through the authenticated API and triggers a browser save. */
async function downloadFile(path: string, suggestedFileName?: string, extraHeaders: Record<string, string> = {}): Promise<void> {
  const headers: Record<string, string> = { ...extraHeaders };
  const token = tokenStorage.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await safeFetch(buildUrl(path), { headers });
  if (!res.ok) {
    const errBody = await readJson(res);
    const method = stepUpMethodOf(res.status, errBody);
    if (method) throw new StepUpRequiredError(method, messageOf(errBody));
    throw new ApiError(res.status, "Could not download this file.");
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = suggestedFileName ?? "download";
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Same as `downloadFile`, but issues a POST instead of a GET - some backend routes (e.g. the
 * `/backup/*` dump endpoints) stream the resulting file directly as the POST response body
 * rather than exposing a separate GET download URL. `suggestedFileName` is used as a fallback
 * only when the response carries no `Content-Disposition` filename (the backend's own dump
 * routes always do, via `buildContentDisposition()`, but this keeps the helper robust for any
 * future POST-download route that doesn't).
 */
async function downloadFilePost(
  path: string,
  body?: unknown,
  suggestedFileName?: string,
  extraHeaders: Record<string, string> = {},
): Promise<void> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...extraHeaders };
  const token = tokenStorage.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await safeFetch(buildUrl(path), {
    method: "POST",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    // Error responses from these routes are JSON (NestJS exception filter), not a file.
    const errBody = await readJson(res);
    const method = stepUpMethodOf(res.status, errBody);
    if (method) throw new StepUpRequiredError(method, messageOf(errBody));
    throw new ApiError(res.status, humanizeErrorMessage((errBody as ApiErrorBody | undefined)?.message), errBody as ApiErrorBody | undefined);
  }

  const disposition = res.headers.get("content-disposition");
  const fileNameFromHeader = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/)?.[1];

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileNameFromHeader ? decodeURIComponent(fileNameFromHeader) : (suggestedFileName ?? "download");
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Fetches a binary resource (e.g. a user's avatar) WITH the Bearer token, returning it as a Blob
 * the caller turns into an object URL. A plain `<img src="...">` can't do this itself - browsers
 * never attach a custom `Authorization` header to an image request, only to `fetch()`/`XHR`.
 * Returns `null` on a 404 (e.g. no avatar uploaded yet) instead of throwing, since that is an
 * entirely expected, common case for every caller of this function.
 */
async function fetchBlob(path: string): Promise<Blob | null> {
  const headers: Record<string, string> = {};
  const token = tokenStorage.getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await safeFetch(buildUrl(path), { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, "Could not load this file.");
  return res.blob();
}

export const apiClient = {
  get: <T>(path: string, query?: RequestOptions["query"]) =>
    withStepUp((extra) => rawRequest<T>(path, { method: "GET", query }, Object.keys(extra).length > 0, extra)),
  post: <T>(path: string, body?: unknown, options?: Partial<RequestOptions>) =>
    withStepUp((extra) => rawRequest<T>(path, { method: "POST", body, ...options }, Object.keys(extra).length > 0, extra)),
  patch: <T>(path: string, body?: unknown) =>
    withStepUp((extra) => rawRequest<T>(path, { method: "PATCH", body }, Object.keys(extra).length > 0, extra)),
  put: <T>(path: string, body?: unknown) =>
    withStepUp((extra) => rawRequest<T>(path, { method: "PUT", body }, Object.keys(extra).length > 0, extra)),
  delete: <T>(path: string, body?: unknown) =>
    withStepUp((extra) => rawRequest<T>(path, { method: "DELETE", body }, Object.keys(extra).length > 0, extra)),
  upload: uploadRequest,
  download: (path: string, suggestedFileName?: string) =>
    withStepUp((extra) => downloadFile(path, suggestedFileName, extra)),
  downloadPost: (path: string, body?: unknown, suggestedFileName?: string) =>
    withStepUp((extra) => downloadFilePost(path, body, suggestedFileName, extra)),
  fetchBlob,
};
