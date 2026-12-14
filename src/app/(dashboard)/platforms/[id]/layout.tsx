"use client";

import { useMemo } from "react";
import { useParams, usePathname } from "next/navigation";
import { platformsApi } from "@/lib/api";
import { useApiData } from "@/lib/hooks/useApiData";
import { PlatformDetailProvider, usePlatformDetail } from "@/lib/platform/PlatformDetailContext";
import { platformTabForPath, visiblePlatformTabs, type PlatformTabAccess } from "@/lib/platform/platform-tabs";
import { useAuth } from "@/lib/auth/AuthContext";
import { PERMISSIONS } from "@/lib/permissions";
import { PLATFORM_PERMISSIONS } from "@/lib/platform-permissions";
import { NotFoundState } from "@/components/layout/NotFoundState";
import { PlatformStatusBadge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { BackButton } from "@/components/ui/BackButton";
import { Spinner } from "@/components/ui/Spinner";
import { Alert } from "@/components/ui/Alert";
import { CopyableCode } from "@/components/ui/CopyableCode";

function PlatformDetailShell({ children }: { children: React.ReactNode }) {
  const {
    platform,
    access,
    isOwner,
    isAdmin,
    hasPlatformPermission,
    canManageEntities,
    canManageFields,
    canManageMembers,
    canManageRoles,
    canManageServices,
    canManageRuntime,
    canTriggerGeneration,
    canReadGenerations,
  } = usePlatformDetail();
  const { hasPermission } = useAuth();
  const pathname = usePathname();
  const base = `/platforms/${platform.id}`;

  // Only the tabs this person is entitled to are listed - see `platform-tabs.ts` for the rules.
  const visibleTabs = useMemo(() => {
    const tabAccess: PlatformTabAccess = {
      isOwner,
      isAdmin,
      isMember: isOwner || access.role !== null,
      isGlobalReader: hasPermission(PERMISSIONS.PLATFORM_READ),
      hasDataAccess: [
        PLATFORM_PERMISSIONS.DATA_CREATE,
        PLATFORM_PERMISSIONS.DATA_READ,
        PLATFORM_PERMISSIONS.DATA_UPDATE,
        PLATFORM_PERMISSIONS.DATA_DELETE,
      ].some((key) => hasPlatformPermission(key)),
      canManageEntities,
      canManageFields,
      canManageMembers,
      canManageRoles,
      canManageServices,
      canManageRuntime,
      canTriggerGeneration,
      canReadGenerations,
    };
    return visiblePlatformTabs(tabAccess);
  }, [
    access.role,
    isOwner,
    isAdmin,
    hasPermission,
    hasPlatformPermission,
    canManageEntities,
    canManageFields,
    canManageMembers,
    canManageRoles,
    canManageServices,
    canManageRuntime,
    canTriggerGeneration,
    canReadGenerations,
  ]);

  const tabs = visibleTabs.map((tab) => ({
    label: tab.label,
    href: tab.segment ? `${base}/${tab.segment}` : base,
    exact: tab.segment === "",
  }));

  // Someone typing the URL of a tab they can't see gets the same "not found" screen as a page that
  // doesn't exist, so a hidden tab doesn't reveal itself.
  const currentTab = platformTabForPath(pathname, base);
  const isAllowed = currentTab === null || visibleTabs.some((tab) => tab.key === currentTab);

  return (
    <div>
      <BackButton href="/platforms" label="All platforms" className="-ml-1.5 mb-2" />
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl tracking-wide text-text-primary">{platform.name}</h1>
            <PlatformStatusBadge status={platform.status} />
          </div>
          <div className="mt-1 flex items-center gap-2">
            <CopyableCode value={platform.slug} />
            {platform.generatedPort && (
              <span className="text-xs text-text-muted">
                port <span className="font-mono text-text-secondary">{platform.generatedPort}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <Tabs items={tabs} />
      </div>

      {isAllowed ? children : <NotFoundState />}
    </div>
  );
}

export default function PlatformDetailLayout({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { data: platform, isLoading: platformLoading, error: platformError, refetch } = useApiData(
    () => platformsApi.getById(id),
    [id],
  );
  const { data: members, isLoading: membersLoading, refetch: refetchMembers } = useApiData(
    () => platformsApi.listMembers(id),
    [id],
  );
  const { data: access, isLoading: accessLoading, error: accessError } = useApiData(
    () => platformsApi.getMyAccess(id),
    [id],
  );

  if (platformLoading || membersLoading || accessLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (platformError || !platform) return <Alert variant="error">{platformError ?? "Platform not found."}</Alert>;
  if (accessError || !access) return <Alert variant="error">{accessError ?? "Could not load your access on this platform."}</Alert>;

  return (
    <PlatformDetailProvider
      platform={platform}
      members={members ?? []}
      access={access}
      refetch={refetch}
      refetchMembers={refetchMembers}
    >
      <PlatformDetailShell>{children}</PlatformDetailShell>
    </PlatformDetailProvider>
  );
}
