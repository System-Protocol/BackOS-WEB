import { usersApi, platformsApi, platformPlanningApi } from "@/lib/api";
import type { UserPlatformLink } from "@/lib/api/users";
import { getErrorMessage } from "@/lib/hooks/useApiData";
import type { PlatformMember } from "@/types";

/**
 * Everything on ONE platform that can stop an account from being permanently deleted. Mirrors the
 * pre-checks in the backend's `UsersService.hardDeleteUser()`:
 *
 *  1. the user still owns the platform                     -> "transfer ownership"
 *  2. the user is the responsible of the platform planning -> "reassign responsibility"
 *  3. the user created planning items there                -> "reassigned or removed"
 *
 * The backend only answers with the first check that fails, so the whole picture is rebuilt here
 * from endpoints the admin already has access to, letting everything be fixed in one pass.
 */
export interface PlatformBlockerInfo {
  platform: UserPlatformLink["platform"];
  owns: boolean;
  /** The user is this platform planning's responsible. `null` = could not be checked. */
  responsibleForPlanning: boolean | null;
  /** Number of planning items the user created on this platform. `null` = could not be checked. */
  createdItems: number | null;
  /** Members who could take over. Never includes the user being deleted. */
  candidates: PlatformMember[];
  /** Set when part of the scan of this platform failed (usually a missing permission). */
  scanError?: string;
}

export interface DeletionScan {
  platforms: PlatformBlockerInfo[];
}

function byName(a: PlatformMember, b: PlatformMember): number {
  return `${a.user.firstName} ${a.user.lastName}`.localeCompare(`${b.user.firstName} ${b.user.lastName}`);
}

/** Looks at every platform the user owns or belongs to and reports what would block a deletion. */
export async function scanDeletionBlockers(userId: string): Promise<DeletionScan> {
  const links = await usersApi.getPlatforms(userId);

  const platforms = await Promise.all(
    links.map(async (link): Promise<PlatformBlockerInfo> => {
      const { id } = link.platform;
      const [members, responsible, entries] = await Promise.allSettled([
        platformsApi.listMembers(id),
        platformPlanningApi.getResponsible(id),
        platformPlanningApi.list(id),
      ]);

      const failure = [members, responsible, entries].find(
        (result): result is PromiseRejectedResult => result.status === "rejected",
      );

      return {
        platform: link.platform,
        owns: link.role === "OWNER",
        responsibleForPlanning:
          responsible.status === "fulfilled" ? responsible.value.responsibleId === userId : null,
        createdItems:
          entries.status === "fulfilled" ? entries.value.filter((entry) => entry.creatorId === userId).length : null,
        candidates: members.status === "fulfilled" ? members.value.filter((m) => m.userId !== userId).sort(byName) : [],
        scanError: failure ? getErrorMessage(failure.reason) : undefined,
      };
    }),
  );

  return { platforms };
}
