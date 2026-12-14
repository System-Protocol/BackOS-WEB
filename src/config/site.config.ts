/**
 * Central frontend configuration.
 *
 * Everything that could reasonably change (product name, API URL, welcome
 * screen copy, timers...) lives here and only here. No other file should
 * hardcode a URL, a product name, or a timing value — import this instead.
 */

const DEFAULT_API_URL = "http://localhost:4803/api";

/**
 * Address of the BACKOS API (always ends with `/api`).
 *
 * - In the desktop app, the app itself picks the address that answers (see `desktop/`) and hands it
 *   to the page as `window.BACKOSDesktop.apiUrl`: no rebuild is needed when it changes.
 * - Otherwise (browser, Docker) it is the build-time `NEXT_PUBLIC_API_URL`. That value may hold
 *   several comma-separated addresses (the desktop installer's default list): the first one is used.
 *
 * Read on every access (not once at import) because the desktop app can switch addresses.
 */
function apiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const runtime = window.backosDesktop?.apiUrl;
    if (runtime) return runtime.replace(/\/+$/, "");
  }
  const baked = (process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).split(",")[0].trim();
  return baked.replace(/\/+$/, "");
}

/** The API address without its trailing `/api` (the server root). */
function serverRoot(): string {
  return apiBaseUrl().replace(/\/api$/, "");
}

export const siteConfig = {
  name: "BACKOS",
  shortName: "BACKOS",
  description: "Control panel for the BACKOS backend generator",

  get apiUrl(): string {
    return apiBaseUrl();
  },

  generationPollingIntervalMs: 3000,
  toastDurationMs: 4000,
  otpLength: 6,

  /** Idle screen: shown on first load, and again after this many ms of no interaction. */
  idle: {
    timeoutMs: 90_000,
    title: "BACKOS Control",
    subtitle: "Press any key or click anywhere to continue",
    /** Optional logo shown on the idle screen. Leave null to show only the wordmark. */
    logoUrl: null as string | null,
  },

  links: {
    get apiDocs(): string {
      return serverRoot() + "/api/docs";
    },
  },

  /**
   * Root of the generated-backend gateway (see backend `src/gateway/`). Requests for a
   * generated platform's own data - e.g. `GET /generated/<slug>/projects` - are proxied by the
   * main API process to that platform's internal, loopback-only backend. The gateway is
   * mounted at the application root (BEFORE the `/api` prefix), so it is derived by stripping
   * `/api` from `apiUrl` rather than reusing it directly. See `lib/api/generated-records.ts`.
   */
  get generatedGatewayUrl(): string {
    return serverRoot() + "/generated";
  },
} as const;

export type SiteConfig = typeof siteConfig;
