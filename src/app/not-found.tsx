import Link from "next/link";
import { siteConfig } from "@/config/site.config";

/**
 * Next.js's `not-found.tsx` file convention: automatically rendered for any route that doesn't
 * match a page, anywhere in the app (including inside `(dashboard)` and the public routes like
 * `/testimonials/*`) - replaces the framework's unstyled default "404 - This page could not be
 * found." with something that matches the rest of the product.
 */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent text-lg font-bold text-white">
        {siteConfig.shortName.charAt(0)}
      </div>

      <div className="flex flex-col gap-2">
        <p className="font-display text-6xl tracking-wide text-text-primary">404</p>
        <h1 className="text-lg font-medium text-text-primary">This page doesn&apos;t exist</h1>
        <p className="max-w-sm text-sm text-text-muted">
          The link might be broken, or the page may have moved. Double-check the address, or head back to safety
          below.
        </p>
      </div>

      <Link
        href="/dashboard"
        className="inline-flex h-10 items-center justify-center rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
