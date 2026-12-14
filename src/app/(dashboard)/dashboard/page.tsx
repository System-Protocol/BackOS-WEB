"use client";

import { useMemo } from "react";
import Link from "next/link";
import { platformsApi, clientsApi, projectsApi, usersApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { useAuth } from "@/lib/auth/AuthContext";
import { PERMISSIONS } from "@/lib/permissions";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { StatusBreakdown, countByStatus } from "@/components/dashboard/StatusBreakdown";
import { RankedList } from "@/components/dashboard/RankedList";
import { FleetBoard, platformHealth } from "@/components/dashboard/FleetBoard";
import { formatRelativeToNow } from "@/lib/utils/format";
import type { PlatformStatus, ClientStatus, ProjectStatus, UserStatus, Platform, Client, Project } from "@/types";

const PLATFORM_STATUS_ORDER: PlatformStatus[] = ["ACTIVE", "GENERATING", "DRAFT", "ERROR", "ARCHIVED"];
const PLATFORM_STATUS_COLORS: Record<PlatformStatus, string> = {
  DRAFT: "#64748b",
  GENERATING: "#f59e0b",
  ACTIVE: "#22c55e",
  ERROR: "#ef4444",
  ARCHIVED: "#334155",
};

const PROJECT_STATUS_ORDER: ProjectStatus[] = ["IN_PROGRESS", "PLANNED", "ON_HOLD", "COMPLETED", "CANCELLED"];
const PROJECT_STATUS_COLORS: Record<ProjectStatus, string> = {
  PLANNED: "#64748b",
  IN_PROGRESS: "#6366f1",
  ON_HOLD: "#f59e0b",
  COMPLETED: "#22c55e",
  CANCELLED: "#ef4444",
};

const CLIENT_STATUS_ORDER: ClientStatus[] = ["ACTIVE", "ONBOARDING", "PROSPECT", "SUSPENDED", "TERMINATED", "ARCHIVED"];
const CLIENT_STATUS_COLORS: Record<ClientStatus, string> = {
  PROSPECT: "#64748b",
  ONBOARDING: "#f59e0b",
  ACTIVE: "#22c55e",
  SUSPENDED: "#eab308",
  TERMINATED: "#ef4444",
  ARCHIVED: "#334155",
};

const USER_STATUS_ORDER: UserStatus[] = ["ACTIVE", "ACTIVATING", "INVITED", "SUSPENDED", "DISABLED"];
const USER_STATUS_COLORS: Record<UserStatus, string> = {
  INVITED: "#64748b",
  ACTIVATING: "#f59e0b",
  ACTIVE: "#22c55e",
  SUSPENDED: "#eab308",
  DISABLED: "#ef4444",
};

type ActivityKind = "Platform" | "Project" | "Client";
type ActivityItem = { key: string; kind: ActivityKind; label: string; at: string; href: string };

const KIND_DOT: Record<ActivityKind, string> = {
  Platform: "bg-accent",
  Project: "bg-success",
  Client: "bg-warning",
};

/** Full class names (Tailwind can't see dynamically built ones): desktop column count by number of blocks. */
const LG_COLUMNS: Record<number, string> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user, hasPermission } = useAuth();

  // What this person is entitled to. Platforms and projects are already narrowed to their own by
  // the backend (everything they own, belong to or manage); clients and users are only readable
  // with a global permission, so they are neither requested nor shown without it.
  const canCreatePlatform = hasPermission(PERMISSIONS.PLATFORM_CREATE);
  const canReadClients = hasPermission(PERMISSIONS.CLIENT_READ);
  const canReadUsers = hasPermission(PERMISSIONS.USERS_READ);

  const { data: platforms, isLoading: loadingPlatforms } = useApiData(() => platformsApi.list(), []);
  const { data: clientsPage, isLoading: loadingClients } = useApiData(
    () => (canReadClients ? clientsApi.list({ limit: 500 }) : Promise.resolve(null)),
    [canReadClients],
  );
  const { data: projects, isLoading: loadingProjects } = useApiData(() => projectsApi.list(), []);
  const { data: users, isLoading: loadingUsers } = useApiData(
    () => (canReadUsers ? usersApi.list() : Promise.resolve(null)),
    [canReadUsers],
  );

  const isLoading = loadingPlatforms || loadingClients || loadingProjects || loadingUsers;
  const clients = useMemo(() => clientsPage?.items ?? [], [clientsPage]);
  const allPlatforms = useMemo(() => platforms ?? [], [platforms]);
  const allProjects = useMemo(() => projects ?? [], [projects]);
  const allUsers = useMemo(() => users ?? [], [users]);

  const platformNameById = useMemo(() => new Map(allPlatforms.map((p) => [p.id, p.name])), [allPlatforms]);

  const projectCountByPlatform = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of allProjects) if (p.platformId) m.set(p.platformId, (m.get(p.platformId) ?? 0) + 1);
    return m;
  }, [allProjects]);

  const clientCountByPlatform = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of clients) if (c.platformId) m.set(c.platformId, (m.get(c.platformId) ?? 0) + 1);
    return m;
  }, [clients]);

  const projectsByPlatform = useMemo(
    () =>
      Array.from(projectCountByPlatform.entries())
        .map(([platformId, count]) => ({
          key: platformId,
          label: platformNameById.get(platformId) ?? "Unknown platform",
          count,
          href: `/projects?platformId=${platformId}`,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
    [projectCountByPlatform, platformNameById],
  );

  const projectsByClient = useMemo(() => {
    if (!canReadClients || !clients.length) return [];
    const clientById = new Map(clients.map((c) => [c.id, c]));
    const counts = new Map<string, number>();
    for (const p of allProjects) if (p.clientId) counts.set(p.clientId, (counts.get(p.clientId) ?? 0) + 1);
    return Array.from(counts.entries())
      .map(([clientId, count]) => {
        const c = clientById.get(clientId);
        const label = c ? c.companyName || `${c.firstName} ${c.lastName}` : "Unknown client";
        return { key: clientId, label, count, href: `/projects?clientId=${clientId}` };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [allProjects, clients, canReadClients]);

  // Built from data the page already loads (no dedicated audit endpoint): the newest platforms,
  // projects and clients, merged by creation date.
  const recentActivity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [
      ...allPlatforms.map((p: Platform) => ({
        key: `platform-${p.id}`,
        kind: "Platform" as const,
        label: p.name,
        at: p.createdAt,
        href: `/platforms/${p.id}`,
      })),
      ...allProjects.map((p: Project) => ({
        key: `project-${p.id}`,
        kind: "Project" as const,
        label: p.name,
        at: p.createdAt,
        href: `/projects/${p.id}`,
      })),
      ...(canReadClients ? clients : []).map((c: Client) => ({
        key: `client-${c.id}`,
        kind: "Client" as const,
        label: c.companyName || `${c.firstName} ${c.lastName}`,
        at: c.createdAt,
        href: `/clients/${c.id}`,
      })),
    ];
    return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 7);
  }, [allPlatforms, allProjects, clients, canReadClients]);

  const health = useMemo(() => allPlatforms.filter((p) => p.status !== "ARCHIVED").map((p) => ({ p, ...platformHealth(p) })), [allPlatforms]);
  const failing = health.filter((h) => h.health === "failing");
  const running = health.filter((h) => h.health === "running").length;
  const activeProjects = allProjects.filter((p) => p.status === "IN_PROGRESS").length;
  const activeClients = clients.filter((c) => c.status === "ACTIVE").length;
  const activeUsers = allUsers.filter((u) => u.status === "ACTIVE").length;

  const summary =
    health.length === 0
      ? canCreatePlatform
        ? "No platform yet. Create the first one to get started."
        : "You are not part of any platform yet."
      : failing.length > 0
        ? `${failing.length} ${failing.length === 1 ? "platform needs" : "platforms need"} your attention. ${running} of ${health.length} running.`
        : `${running} of ${health.length} ${health.length === 1 ? "platform is" : "platforms are"} running. Nothing needs your attention.`;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl leading-tight text-text-primary">
            {greeting()}, {user?.firstName ?? ""}
          </h1>
          <p className="mt-1.5 text-base text-text-secondary">{isLoading ? "Loading your workspace…" : summary}</p>
        </div>
        {canCreatePlatform && (
          <Link href="/platforms/new">
            <Button>New platform</Button>
          </Link>
        )}
      </header>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} />
        </div>
      ) : (
        <>
          {failing.length > 0 && (
            <section aria-label="Needs attention" className="rounded-xl border border-danger/40 bg-danger-muted/30 p-4">
              <ul className="flex flex-col gap-1">
                {failing.map(({ p, note }) => (
                  <li key={p.id}>
                    <Link
                      href={`/platforms/${p.id}`}
                      className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-danger-muted/50"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="h-2 w-2 rounded-full bg-danger" />
                        <span className="text-base text-text-primary">{p.name}</span>
                      </span>
                      <span className="text-red-300">{note}. Open</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Card
            className={`grid grid-cols-2 divide-x divide-y divide-border-subtle overflow-hidden rounded-xl lg:divide-y-0 ${LG_COLUMNS[2 + Number(canReadClients) + Number(canReadUsers)]}`}
          >
            <Figure label="Platforms" value={allPlatforms.length} note={`${running} running`} href="/platforms" />
            <Figure label="Projects" value={allProjects.length} note={`${activeProjects} in progress`} href="/projects" />
            {canReadClients && (
              <Figure label="Clients" value={clients.length} note={`${activeClients} active`} href="/clients" />
            )}
            {canReadUsers && <Figure label="Users" value={allUsers.length} note={`${activeUsers} active`} href="/users" />}
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <Card className="rounded-xl p-5 lg:col-span-3">
              <SectionHead title="Your platforms" href="/platforms" linkLabel="See all" />
              {health.length === 0 ? (
                <EmptyState
                  title="No platform yet"
                  description={
                    canCreatePlatform
                      ? "A platform is a generated backend. Create one and it will show up here."
                      : "The platforms you own or are a member of will show up here."
                  }
                  action={
                    canCreatePlatform ? (
                      <Link href="/platforms/new">
                        <Button size="sm">New platform</Button>
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                <FleetBoard
                  platforms={allPlatforms}
                  projectCounts={projectCountByPlatform}
                  clientCounts={canReadClients ? clientCountByPlatform : undefined}
                />
              )}
            </Card>

            <Card className="rounded-xl p-5 lg:col-span-2">
              <SectionHead title="Latest additions" />
              {recentActivity.length === 0 ? (
                <p className="text-sm text-text-muted">Nothing has been added yet.</p>
              ) : (
                <ul className="-mx-2 flex flex-col">
                  {recentActivity.map((item) => (
                    <li key={item.key}>
                      <Link
                        href={item.href}
                        className="flex items-center gap-3 rounded-md px-2 py-2.5 hover:bg-surface-hover"
                      >
                        <span className={`h-2 w-2 shrink-0 rounded-full ${KIND_DOT[item.kind]}`} aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-base text-text-primary">{item.label}</span>
                          <span className="block text-xs text-text-muted">
                            {item.kind} added {formatRelativeToNow(item.at)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <Card className="rounded-xl p-5">
            <SectionHead title="Where things stand" />
            <div
              className={`grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 ${LG_COLUMNS[2 + Number(canReadClients) + Number(canReadUsers)]}`}
            >
              <StatusBreakdown
                title="Platforms"
                href="/platforms"
                total={allPlatforms.length}
                counts={countByStatus(allPlatforms, (p) => p.status)}
                order={PLATFORM_STATUS_ORDER}
                colors={PLATFORM_STATUS_COLORS}
              />
              <StatusBreakdown
                title="Projects"
                href="/projects"
                total={allProjects.length}
                counts={countByStatus(allProjects, (p) => p.status)}
                order={PROJECT_STATUS_ORDER}
                colors={PROJECT_STATUS_COLORS}
              />
              {canReadClients && (
                <StatusBreakdown
                  title="Clients"
                  href="/clients"
                  total={clients.length}
                  counts={countByStatus(clients, (c) => c.status)}
                  order={CLIENT_STATUS_ORDER}
                  colors={CLIENT_STATUS_COLORS}
                />
              )}
              {canReadUsers && (
                <StatusBreakdown
                  title="Users"
                  href="/users"
                  total={allUsers.length}
                  counts={countByStatus(allUsers, (u) => u.status)}
                  order={USER_STATUS_ORDER}
                  colors={USER_STATUS_COLORS}
                />
              )}
            </div>
          </Card>

          <Card className="rounded-xl p-5">
            <SectionHead title="Workload" />
            <div className={`grid grid-cols-1 gap-x-10 gap-y-8 ${canReadClients ? "lg:grid-cols-2" : ""}`}>
              <RankedList title="Projects per platform" items={projectsByPlatform} emptyLabel="No project is linked to a platform yet." />
              {canReadClients && (
                <RankedList title="Projects per client" items={projectsByClient} emptyLabel="No project is linked to a client yet." />
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function SectionHead({ title, href, linkLabel }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-xl text-text-primary">{title}</h2>
      {href && (
        <Link href={href} className="text-sm text-text-muted transition-colors hover:text-accent-hover">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

function Figure({ label, value, note, href }: { label: string; value: number; note: string; href: string }) {
  return (
    <Link href={href} className="group flex flex-col gap-1 px-5 py-4 transition-colors hover:bg-surface-hover">
      <span className="text-sm text-text-secondary group-hover:text-text-primary">{label}</span>
      <span className="font-display text-4xl leading-none tabular-nums text-text-primary">{value}</span>
      <span className="text-xs text-text-muted">{note}</span>
    </Link>
  );
}
