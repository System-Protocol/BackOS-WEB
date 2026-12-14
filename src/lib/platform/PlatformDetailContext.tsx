"use client";

import { createContext, useContext, useMemo } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { PERMISSIONS } from "@/lib/permissions";
import { PLATFORM_PERMISSIONS } from "@/lib/platform-permissions";
import type { Platform, PlatformAccess, PlatformMember } from "@/types";

interface PlatformDetailContextValue {
  platform: Platform;
  members: PlatformMember[];
  refetch: () => Promise<void>;
  refetchMembers: () => Promise<void>;
  /** The caller's own access on this platform, as computed by the backend (source of truth). */
  access: PlatformAccess;
  isOwner: boolean;
  /** True for the platform's system ADMIN role (not for the owner, not for custom roles). */
  isAdmin: boolean;
  /** Whether the caller holds this platform-scoped permission (owner and ADMIN hold all of them). */
  hasPlatformPermission: (key: string) => boolean;
  canManageStructure: boolean;
  canManageEntities: boolean;
  canManageFields: boolean;
  canManageMembers: boolean;
  /** Create / edit / delete the platform's custom roles. */
  canManageRoles: boolean;
  canManageServices: boolean;
  canManageRuntime: boolean;
  /** May file a generation - directly (owner) or as a request awaiting the owner's approval. */
  canTriggerGeneration: boolean;
  /** True when a generation the caller files must be approved by the owner before it runs. */
  needsGenerationApproval: boolean;
  /** Only the owner (or a BackOS-wide generator) approves / rejects generation requests. */
  canApproveGeneration: boolean;
  /** Generation history and logs: reserved to the owner and the platform's ADMIN. */
  canReadGenerations: boolean;
  canManagePlanning: boolean;
  /** Owner / ADMIN may export the personal data of a member of the platform (GDPR access right). */
  canExportMemberData: boolean;
}

const PlatformDetailContext = createContext<PlatformDetailContextValue | null>(null);

export function PlatformDetailProvider({
  platform,
  members,
  access,
  refetch,
  refetchMembers,
  children,
}: {
  platform: Platform;
  members: PlatformMember[];
  access: PlatformAccess;
  refetch: () => Promise<void>;
  refetchMembers: () => Promise<void>;
  children: React.ReactNode;
}) {
  const { hasPermission } = useAuth();

  const value = useMemo<PlatformDetailContextValue>(() => {
    const isOwner = access.isOwner;
    const isAdmin = access.isAdmin;
    const held = new Set(access.permissions);
    const has = (key: string) => held.has(key);

    // The BackOS-wide overrides below mirror the ones the backend keeps (see PlatformsService,
    // PlatformRolesService, GeneratorController): a global permission holder is never locked out
    // of a UI the server would let them use.
    const canManageEntities = has(PLATFORM_PERMISSIONS.ENTITY_MANAGE) || hasPermission(PERMISSIONS.ENTITY_UPDATE);
    const canManageFields = has(PLATFORM_PERMISSIONS.FIELD_MANAGE) || hasPermission(PERMISSIONS.FIELD_UPDATE);
    const globalGenerator = hasPermission(PERMISSIONS.GENERATOR_EXECUTE);

    return {
      platform,
      members,
      refetch,
      refetchMembers,
      access,
      isOwner,
      isAdmin,
      hasPlatformPermission: has,
      canManageStructure: canManageEntities || canManageFields,
      canManageEntities,
      canManageFields,
      canManageMembers: has(PLATFORM_PERMISSIONS.PLATFORM_MANAGE_MEMBERS) || hasPermission(PERMISSIONS.PLATFORM_MANAGE_MEMBERS),
      canManageRoles: has(PLATFORM_PERMISSIONS.PLATFORM_MANAGE_ROLES) || hasPermission(PERMISSIONS.PLATFORM_MANAGE_MEMBERS),
      canManageServices: has(PLATFORM_PERMISSIONS.PLATFORM_UPDATE) || hasPermission(PERMISSIONS.PLATFORM_UPDATE),
      canManageRuntime: has(PLATFORM_PERMISSIONS.RUNTIME_MANAGE) || hasPermission(PERMISSIONS.RUNTIME_MANAGE),
      canTriggerGeneration: has(PLATFORM_PERMISSIONS.GENERATOR_EXECUTE) || globalGenerator,
      needsGenerationApproval: !isOwner && !globalGenerator,
      canApproveGeneration: isOwner || globalGenerator,
      canReadGenerations: isOwner || isAdmin || hasPermission(PERMISSIONS.GENERATION_READ),
      canManagePlanning: has(PLATFORM_PERMISSIONS.PLANNING_MANAGE) || hasPermission(PERMISSIONS.PLANNING_MANAGE),
      canExportMemberData: isOwner || isAdmin,
    };
  }, [platform, members, access, hasPermission, refetch, refetchMembers]);

  return <PlatformDetailContext.Provider value={value}>{children}</PlatformDetailContext.Provider>;
}

export function usePlatformDetail(): PlatformDetailContextValue {
  const ctx = useContext(PlatformDetailContext);
  if (!ctx) throw new Error("usePlatformDetail must be used within <PlatformDetailProvider>.");
  return ctx;
}
