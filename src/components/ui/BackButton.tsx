"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/**
 * A consistent "go back" affordance used at the top of nearly every non-root page.
 *
 * Prefers an explicit `href` (a known, stable parent page) over `router.back()` whenever one
 * is available, since browser history can be empty or point somewhere unexpected (e.g. the
 * user arrived via a bookmark or a shared link) - an explicit destination is more predictable
 * than "whatever the previous history entry happened to be".
 */
export function BackButton({
  href,
  label = "Back",
  className,
}: {
  /** Explicit destination. When omitted, falls back to browser history. */
  href?: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();

  const sharedClassName = cn(
    "group inline-flex h-8 items-center gap-1.5 rounded-md pr-2.5 pl-1.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary",
    className,
  );

  const arrow = (
    <span aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5">
      ←
    </span>
  );

  if (href) {
    return (
      <Link href={href} className={sharedClassName}>
        {arrow}
        {label}
      </Link>
    );
  }

  return (
    <button type="button" onClick={() => router.back()} className={sharedClassName}>
      {arrow}
      {label}
    </button>
  );
}
