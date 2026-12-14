import type { AuthTokens } from "@/types";

const ACCESS_TOKEN_KEY = "bpg_access_token";
const REFRESH_TOKEN_KEY = "bpg_refresh_token";

/**
 * Where the session tokens live.
 *
 * DESKTOP APP (`window.backosDesktop.session` exists)
 *   - access token (15 min): in memory only, never written anywhere;
 *   - refresh token (7 days): kept by the app's main process, encrypted by Windows. This page never
 *     receives it, so a script injected into the page (XSS) cannot steal a week-long session.
 *
 * BROWSER / DOCKER BUILD (no bridge)
 *   - both tokens stay in localStorage, as before. A browser offers nothing safer without the server
 *     issuing HttpOnly cookies, so this build keeps its historical, weaker behaviour.
 *
 * Either way, a "recovery session" access token (see `setSessionOnlyAccessToken`) is memory-only.
 */
let memoryAccessToken: string | null = null;

function desktopSession() {
  return typeof window === "undefined" ? undefined : window.backosDesktop?.session;
}

export const tokenStorage = {
  /** True inside the desktop app. */
  isDesktop(): boolean {
    return desktopSession() !== undefined;
  },

  /**
   * Call once before reading the session (see `AuthProvider`). Desktop: renews the saved session to
   * obtain a fresh access token. Also migrates tokens an earlier version left in localStorage into the
   * protected store, then erases them from localStorage.
   */
  async init(): Promise<void> {
    const session = desktopSession();
    if (!session || typeof window === "undefined") return;

    try {
      const legacyRefresh = window.localStorage.getItem(REFRESH_TOKEN_KEY);
      if (legacyRefresh) await session.store(legacyRefresh);
    } finally {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    }

    const result = await session.refresh();
    if (result.status === "ok") memoryAccessToken = result.accessToken;
  },

  getAccessToken(): string | null {
    if (memoryAccessToken) return memoryAccessToken;
    if (typeof window === "undefined" || desktopSession()) return null;
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  /** Browser build only. In the desktop app the refresh token is out of the page's reach (returns null). */
  getRefreshToken(): string | null {
    if (typeof window === "undefined" || desktopSession()) return null;
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  /** Stores the tokens received at sign-in or after a refresh. */
  async setTokens(tokens: AuthTokens): Promise<void> {
    if (typeof window === "undefined") return;
    const session = desktopSession();
    if (session) {
      memoryAccessToken = tokens.accessToken;
      await session.store(tokens.refreshToken);
      return;
    }
    window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  },

  /** New access token only (desktop refresh). The refresh token never leaves the main process. */
  setAccessToken(accessToken: string): void {
    memoryAccessToken = accessToken;
  },

  /** An access token that must never be persisted (recovery session). */
  setSessionOnlyAccessToken(accessToken: string): void {
    memoryAccessToken = accessToken;
  },

  /** Ends the session remotely when possible, then forgets everything locally. */
  async logout(serverLogout: (refreshToken: string) => Promise<unknown>): Promise<void> {
    const session = desktopSession();
    try {
      if (session) {
        await session.logout(memoryAccessToken ?? "");
      } else {
        const refresh = this.getRefreshToken();
        if (refresh) await serverLogout(refresh);
      }
    } catch {
      // proceed with the local logout even if the server call fails
    } finally {
      this.clear();
    }
  },

  clear(): void {
    memoryAccessToken = null;
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    void desktopSession()?.clear();
  },
};
