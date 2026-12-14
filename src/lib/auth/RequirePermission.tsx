"use client";

import { useAuth } from "./AuthContext";
import { NotFoundState } from "@/components/layout/NotFoundState";

/**
 * Gates an entire page behind a permission check, rendering the same generic "not found"
 * screen a real 404 would show when the check fails - never a "forbidden"/"access denied"
 * message.
 *
 * WHY THIS MATTERS: the product requirement is that a user without the minimum required
 * permission should not just be blocked from *acting* on a resource - they should not be able
 * to tell it exists at all. A "you don't have permission" message still confirms the resource
 * is there; only an indistinguishable-from-404 response actually hides it. `<Dock>` already
 * hides navigation links the user can't use (see `visibleNavItems`), but that only stops
 * *discovery* through the UI - someone who already knows or guesses a URL (e.g. `/roles`) can
 * still navigate to it directly, so every permission-gated top-level route wraps its content in
 * this component too.
 *
 * This is a client-side UX affordance, not a security boundary - the actual authorization
 * decision is enforced by the backend on every request regardless of what the frontend shows.
 * A user who lacks a permission but somehow renders a page will simply get 403/404 responses
 * from the API for any data it tries to load, which resolves to the same "not found" screen.
 *
 * @example
 * ```tsx
 * export default function RolesPage() {
 *   return (
 *     <RequirePermission any={[PERMISSIONS.ROLES_READ]}>
 *       ...actual page content...
 *     </RequirePermission>
 *   );
 * }
 * ```
 */
export function RequirePermission({
  any,
  children,
}: {
  /** The user needs at least one of these permission keys to see `children`. */
  any: string[];
  children: React.ReactNode;
}) {
  const { hasAnyPermission } = useAuth();

  if (!hasAnyPermission(any)) {
    return <NotFoundState />;
  }

  return <>{children}</>;
}
