"use client";

import Link from "next/link";

/**
 * "Count of A grouped by B" - which platforms carry the most projects, which clients are busiest.
 * Each row is a link (when `href` is set) with a bar scaled to the largest value in the list.
 */
export function RankedList({
  title,
  items,
  emptyLabel,
}: {
  title: string;
  items: { key: string; label: string; count: number; href?: string }[];
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-base text-text-primary">{title}</h3>
      {items.length === 0 ? (
        <p className="text-sm text-text-muted">{emptyLabel}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const row = (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-text-secondary transition-colors group-hover:text-text-primary">
                    {item.label}
                  </span>
                  <span className="text-sm tabular-nums text-text-primary">{item.count}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-raised">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-500"
                    style={{ width: `${(item.count / max) * 100}%` }}
                  />
                </div>
              </>
            );
            return (
              <li key={item.key}>
                {item.href ? (
                  <Link href={item.href} className="group -mx-2 block rounded-md px-2 py-1.5 hover:bg-surface-hover">
                    {row}
                  </Link>
                ) : (
                  <div className="py-1.5">{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
