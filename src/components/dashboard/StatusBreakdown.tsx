"use client";

import Link from "next/link";

/**
 * A segmented bar + legend showing how a collection splits across a status enum. Same props as
 * before, so every existing call site keeps working. Segments are separated by a small gap and
 * the legend doubles as the key: dot, label, count and share.
 */
export function StatusBreakdown<S extends string>({
  title,
  counts,
  order,
  colors,
  labels,
  total,
  href,
}: {
  title: string;
  counts: Partial<Record<S, number>>;
  order: readonly S[];
  colors: Record<S, string>;
  labels?: Partial<Record<S, string>>;
  total: number;
  href?: string;
}) {
  const visible = order.filter((s) => (counts[s] ?? 0) > 0);
  const nameOf = (s: S) => labels?.[s] ?? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        {href ? (
          <Link href={href} className="text-base text-text-primary transition-colors hover:text-accent-hover">
            {title}
          </Link>
        ) : (
          <span className="text-base text-text-primary">{title}</span>
        )}
        <span className="text-sm tabular-nums text-text-muted">{total}</span>
      </div>

      {total === 0 ? (
        <p className="text-sm text-text-muted">Nothing here yet.</p>
      ) : (
        <>
          <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={title}>
            {visible.map((s) => (
              <div
                key={s}
                className="h-full first:rounded-l-full last:rounded-r-full"
                style={{ flexGrow: counts[s] ?? 0, flexBasis: 0, backgroundColor: colors[s] }}
                title={`${nameOf(s)}: ${counts[s]}`}
              />
            ))}
          </div>

          <ul className="flex flex-col gap-1.5">
            {visible.map((s) => {
              const count = counts[s] ?? 0;
              return (
                <li key={s} className="flex items-center gap-2.5 text-sm">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[s] }} />
                  <span className="flex-1 text-text-secondary">{nameOf(s)}</span>
                  <span className="tabular-nums text-text-primary">{count}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-text-muted">
                    {Math.round((count / total) * 100)}%
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

/** Tallies raw items into a `{status: count}` map, for feeding `StatusBreakdown`. */
export function countByStatus<T, S extends string>(items: T[], statusOf: (item: T) => S): Partial<Record<S, number>> {
  const counts: Partial<Record<S, number>> = {};
  for (const item of items) {
    const status = statusOf(item);
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return counts;
}
