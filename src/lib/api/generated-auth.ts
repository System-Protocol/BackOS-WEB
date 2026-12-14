import { siteConfig } from "@/config/site.config";

/**
 * Signs in to a GENERATED platform's own "Auth & User" service as an INTERNAL account - completely
 * separate from the BackOS session (see `generated-records.ts`'s header comment). The generated
 * backend has two kinds of accounts (see `auth-user.generator.ts` on the backend):
 *
 *   - INTERNAL : the BackOS people of the platform. They sign in with their BACKOS USERNAME and the
 *     6-digit code their authenticator app shows right now - the same code they use on BackOS. The
 *     generated backend never sees the secret behind it: it asks BackOS to check the code.
 *   - EXTERNAL : the platform's visitors / customers (e-mail + a code sent by e-mail). Those are the
 *     product's own end users and have no place in this administration panel.
 *
 * This panel is an administration tool, so it only ever uses the internal sign-in: internal
 * accounts are the only ones allowed to create / edit / delete data, upload videos, see unpublished
 * records and manage scheduled tasks on a generated backend.
 *
 * A session is scoped to one platform (each generated backend has its own accounts and JWT secret),
 * so it is stored under a key namespaced by `platformSlug`. `sessionStorage` (not `localStorage`)
 * because this is a credential for whoever is at this browser tab right now, not something that
 * should silently persist and auto-apply days later.
 */

export interface GeneratedSession {
  accessToken: string;
  refreshToken: string;
  /** The BackOS username this session was opened with. */
  username: string;
}

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  accountType: "internal" | "external";
}

function storageKey(platformSlug: string): string {
  return `generated-auth:${platformSlug}`;
}

/** Fired on `window` whenever a platform's session is opened, refreshed or dropped (see `useGeneratedSession`). */
export const GENERATED_SESSION_EVENT = "generated-session-changed";

function notifySessionChanged(platformSlug: string): void {
  window.dispatchEvent(new CustomEvent(GENERATED_SESSION_EVENT, { detail: platformSlug }));
}

/** Parses a raw stored value; anything that isn't a session of the CURRENT (username-based) kind is ignored. */
export function parseStoredSession(raw: string | null): GeneratedSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GeneratedSession>;
    // A session saved by the previous e-mail-based sign-in has no `username` and its tokens were
    // issued by an authentication scheme the backend no longer accepts - treat it as signed out.
    if (typeof parsed.accessToken === "string" && typeof parsed.refreshToken === "string" && typeof parsed.username === "string") {
      return parsed as GeneratedSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function getStoredSession(platformSlug: string): GeneratedSession | null {
  if (typeof window === "undefined") return null;
  try {
    return parseStoredSession(window.sessionStorage.getItem(storageKey(platformSlug)));
  } catch {
    return null;
  }
}

/** Raw stored value - a stable primitive, which is what `useSyncExternalStore` needs as a snapshot. */
export function getStoredSessionRaw(platformSlug: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(storageKey(platformSlug));
  } catch {
    return null;
  }
}

function storeSession(platformSlug: string, session: GeneratedSession): void {
  window.sessionStorage.setItem(storageKey(platformSlug), JSON.stringify(session));
  notifySessionChanged(platformSlug);
}

export function clearSession(platformSlug: string): void {
  window.sessionStorage.removeItem(storageKey(platformSlug));
  notifySessionChanged(platformSlug);
}

export class GeneratedAuthError extends Error {
  constructor(
    message: string,
    /** HTTP status of the answer, when there was one (undefined = the backend could not be reached). */
    public readonly status?: number,
  ) {
    super(message);
    this.name = "GeneratedAuthError";
  }
}

async function post<T>(platformSlug: string, path: string, body: unknown, accessToken?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${siteConfig.generatedGatewayUrl}/${platformSlug}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new GeneratedAuthError("This platform's backend isn't reachable right now.");
  }

  const isJson = res.headers.get("content-type")?.includes("application/json");
  const payload = isJson ? await res.json().catch(() => undefined) : undefined;

  if (!res.ok) {
    const rawMessage = Array.isArray(payload?.message) ? payload.message.join(" ") : payload?.message;
    throw new GeneratedAuthError(rawMessage || "That didn't work. Please try again.", res.status);
  }

  return payload as T;
}

/**
 * Signs in as an internal account: the BackOS username + the 6-digit code an authenticator app
 * shows RIGHT NOW (it changes every 30 seconds). Stores the session for this platform.
 *
 * The generated backend answers the same generic "Invalid credentials" whether the username is
 * unknown, the account is not part of this platform, or the code is wrong. Several wrong codes in a
 * row also lock the account for a while - the lock is BackOS's own and applies to signing in to
 * BackOS too.
 */
export async function signInInternal(platformSlug: string, username: string, code: string): Promise<GeneratedSession> {
  const tokens = await post<TokenResponse>(platformSlug, "/auth/internal/login", {
    username: username.trim(),
    code: code.replace(/\s+/g, ""),
  });
  if (tokens.accountType !== "internal") {
    throw new GeneratedAuthError("This sign-in did not return an internal account.");
  }
  const session: GeneratedSession = {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    username: username.trim(),
  };
  storeSession(platformSlug, session);
  return session;
}

// One refresh at a time per platform. Refresh tokens are single-use (each refresh rotates them), so
// when a page fires several requests at once and they all 401 together, only the first refresh can
// succeed - the others would present an already-used token and wrongly sign the user out.
const refreshesInFlight = new Map<string, Promise<GeneratedSession | null>>();

/**
 * Exchanges the stored refresh token for a fresh access token, updating the stored session. Used
 * transparently by `generated-records.ts` when a request 401s with a session present, so an expired
 * 15-minute access token doesn't force a full re-login (which needs a new authenticator code).
 *
 * The session is only dropped when the backend actually REFUSES the refresh (401: expired, revoked,
 * or the person was removed from the platform in BackOS). A network failure or a temporary 503
 * (the backend could not reach BackOS to re-check the person) keeps the session, so the next
 * request can simply try again.
 */
export function refreshSession(platformSlug: string): Promise<GeneratedSession | null> {
  const running = refreshesInFlight.get(platformSlug);
  if (running) return running;

  const attempt = (async (): Promise<GeneratedSession | null> => {
    const current = getStoredSession(platformSlug);
    if (!current) return null;
    try {
      const tokens = await post<TokenResponse>(platformSlug, "/auth/refresh", { refreshToken: current.refreshToken });
      const session: GeneratedSession = {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        username: current.username,
      };
      storeSession(platformSlug, session);
      return session;
    } catch (err) {
      if (err instanceof GeneratedAuthError && err.status === 401) clearSession(platformSlug);
      return null;
    } finally {
      refreshesInFlight.delete(platformSlug);
    }
  })();

  refreshesInFlight.set(platformSlug, attempt);
  return attempt;
}

/**
 * Signs out: revokes the refresh token on the backend (best effort - the local session is dropped
 * either way) and forgets the session.
 */
export async function signOutInternal(platformSlug: string): Promise<void> {
  const current = getStoredSession(platformSlug);
  clearSession(platformSlug);
  if (!current) return;
  try {
    await post(platformSlug, "/auth/logout", { refreshToken: current.refreshToken }, current.accessToken);
  } catch {
    // The access token may already have expired, or the backend may be down: nothing more to do.
  }
}
