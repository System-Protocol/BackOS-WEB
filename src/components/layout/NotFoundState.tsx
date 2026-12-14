import Link from "next/link";

/**
 * Deliberately generic "not found" screen.
 *
 * IMPORTANT: this same component is used both for genuine 404s (a resource that truly does not
 * exist) AND for resources the current user lacks permission to know about (see
 * `RequirePermission`). That overlap is intentional, not an oversight - the whole point is that
 * a user without the minimum required permission should see EXACTLY the same thing as a user
 * hitting a URL for something that was never there. If this screen ever said something like
 * "you don't have permission to view this", it would leak the fact that the resource exists,
 * which defeats the purpose. Keep the copy neutral for both cases.
 */
export function NotFoundState() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="font-display text-6xl text-text-muted">404</p>
      <div>
        <p className="text-sm font-medium text-text-primary">This page doesn&apos;t exist.</p>
        <p className="mt-1 text-sm text-text-muted">Check the address, or head back to your dashboard.</p>
      </div>
      <Link
        href="/dashboard"
        className="mt-2 inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
