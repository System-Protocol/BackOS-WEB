import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site.config";

/**
 * Next.js's `app/manifest.ts` file convention: automatically served at `/manifest.webmanifest`
 * and automatically linked from every page's `<head>` - no manual `<link rel="manifest">` tag
 * needed. This is what makes the browser's "Install app" prompt available at all (Chrome/Edge/
 * most Chromium browsers on Windows, macOS and Linux), which is how this app gets an icon on
 * the desktop that opens in its own window - see `docs/DEPLOIEMENT.md` for the end-to-end setup
 * once this is deployed.
 *
 * `display: "standalone"` is what removes the browser's address bar/tabs from the installed
 * window, so it looks and feels like a native desktop app rather than "a browser tab with an
 * icon".
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.shortName,
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#0a0b0f",
    theme_color: "#0a0b0f",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
