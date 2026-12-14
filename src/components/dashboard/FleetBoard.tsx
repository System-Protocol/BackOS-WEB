"use client";

import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import type { Platform } from "@/types";

export type FleetHealth = "running" | "busy" | "failing" | "idle";

/** One word of truth about a platform: is it serving, working, broken, or simply not running. */
export function platformHealth(p: Platform): { health: FleetHealth; note: string } {
  if (p.status === "ERROR") return { health: "failing", note: "Generation failed" };
  if (p.runtimeStatus === "CRASHED") return { health: "failing", note: "Runtime crashed" };
  if (p.status === "GENERATING") return { health: "busy", note: "Generating" };
  if (p.runtimeStatus === "STARTING") return { health: "busy", note: "Starting" };
  if (p.status === "ACTIVE" && p.runtimeStatus === "RUNNING") return { health: "running", note: "Running" };
  if (p.status === "ACTIVE") return { health: "idle", note: "Stopped" };
  if (p.status === "ARCHIVED") return { health: "idle", note: "Archived" };
  return { health: "idle", note: "Draft" };
}

const DOT: Record<FleetHealth, string> = {
  running: "bg-success",
  busy: "bg-warning",
  failing: "bg-danger",
  idle: "bg-text-muted",
};

/**
 * The platforms, laid out as a fleet: each tile says at a glance whether that backend is serving
 * traffic. Running platforms carry a slow pulse - the only ambient motion on the dashboard.
 */
export function FleetBoard({
  platforms,
  projectCounts,
  clientCounts,
}: {
  platforms: Platform[];
  projectCounts: Map<string, number>;
  /** Omit when the viewer may not read clients - the "clients" count is then left out. */
  clientCounts?: Map<string, number>;
}) {
  const rank: Record<FleetHealth, number> = { failing: 0, busy: 1, running: 2, idle: 3 };
  const tiles = platforms
    .filter((p) => p.status !== "ARCHIVED")
    .map((p) => ({ p, ...platformHealth(p) }))
    .sort((a, b) => rank[a.health] - rank[b.health] || (a.p.updatedAt < b.p.updatedAt ? 1 : -1))
    .slice(0, 6);

  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {tiles.map(({ p, health, note }) => (
        <li key={p.id}>
          <Link
            href={`/platforms/${p.id}`}
            className={cn(
              "group flex h-full flex-col gap-4 rounded-xl border bg-surface-raised/40 p-4 transition-colors hover:bg-surface-hover",
              health === "failing" ? "border-danger/50" : "border-border-subtle hover:border-border-default",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-lg leading-tight text-text-primary">{p.name}</p>
                <p className="mt-0.5 truncate font-mono text-xs text-text-muted">{p.slug}</p>
              </div>
              <span className="mt-1.5 flex shrink-0 items-center gap-2 text-sm text-text-secondary">
                <span className="relative flex h-2.5 w-2.5">
                  {health === "running" && (
                    <span className="fleet-pulse absolute inline-flex h-full w-full rounded-full bg-success" />
                  )}
                  <span className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", DOT[health])} />
                </span>
                {note}
              </span>
            </div>
            <p className="mt-auto flex gap-4 text-sm text-text-muted">
              <span>
                <span className="tabular-nums text-text-primary">{projectCounts.get(p.id) ?? 0}</span> projects
              </span>
              {clientCounts && (
                <span>
                  <span className="tabular-nums text-text-primary">{clientCounts.get(p.id) ?? 0}</span> clients
                </span>
              )}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
