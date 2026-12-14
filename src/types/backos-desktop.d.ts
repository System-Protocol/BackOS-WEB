export {};

/** Result of `backosDesktop.session.refresh()` (see `desktop/lib/session-service.js`). */
export type DesktopRefreshResult =
  | { status: "ok"; accessToken: string }
  | { status: "none" } // no session saved
  | { status: "invalid" } // the server refused the saved session: it was deleted
  | { status: "unavailable" }; // server unreachable: the saved session is kept for a retry

declare global {
  interface Window {
    /**
     * Only defined inside the BACKOS Control desktop app (see `desktop/preload.js`).
     * - `apiUrl` is the BackOS API address the app picked at runtime.
     * - `session` keeps the long-lived refresh token inside the app's main process, encrypted by the
     *   operating system. The page NEVER sees that token: it can only ask to save, renew or end it.
     */
    backosDesktop?: {
      apiUrl: string;
      session: {
        store: (refreshToken: string) => Promise<{ ok: boolean; persisted?: boolean }>;
        refresh: () => Promise<DesktopRefreshResult>;
        logout: (accessToken: string) => Promise<{ ok: boolean }>;
        clear: () => Promise<{ ok: boolean }>;
      };
    };
  }
}
