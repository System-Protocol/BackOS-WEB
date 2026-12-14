import { cn } from "@/lib/utils/cn";

type BadgeTone = "neutral" | "accent" | "success" | "danger" | "warning";

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-raised text-text-secondary border-border-default",
  accent: "bg-accent-muted text-indigo-300 border-indigo-800",
  success: "bg-success-muted text-emerald-300 border-emerald-800",
  danger: "bg-danger-muted text-red-300 border-red-800",
  warning: "bg-warning-muted text-amber-300 border-amber-800",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const PLATFORM_STATUS_TONE: Record<string, BadgeTone> = {
  DRAFT: "neutral",
  GENERATING: "warning",
  ACTIVE: "success",
  ERROR: "danger",
  ARCHIVED: "neutral",
};
export function PlatformStatusBadge({ status }: { status: string }) {
  return <Badge tone={PLATFORM_STATUS_TONE[status] ?? "neutral"}>{status}</Badge>;
}

const GENERATION_STATUS_TONE: Record<string, BadgeTone> = {
  AWAITING_APPROVAL: "warning",
  PENDING: "neutral",
  RUNNING: "warning",
  SUCCESS: "success",
  FAILED: "danger",
};
export function GenerationStatusBadge({ status }: { status: string }) {
  return <Badge tone={GENERATION_STATUS_TONE[status] ?? "neutral"}>{status.replace(/_/g, " ")}</Badge>;
}

/** OWNER and the system ADMIN role have fixed tones; any custom platform role (free-form name) is "accent". */
const PLATFORM_ROLE_TONE: Record<string, BadgeTone> = {
  ADMIN: "warning",
  OWNER: "success",
};
export function PlatformRoleBadge({ role }: { role: string }) {
  return <Badge tone={PLATFORM_ROLE_TONE[role] ?? "accent"}>{role}</Badge>;
}

const USER_STATUS_TONE: Record<string, BadgeTone> = {
  INVITED: "neutral",
  ACTIVATING: "warning",
  ACTIVE: "success",
  SUSPENDED: "danger",
  DISABLED: "danger",
};
export function UserStatusBadge({ status }: { status: string }) {
  return <Badge tone={USER_STATUS_TONE[status] ?? "neutral"}>{status}</Badge>;
}

const RUNTIME_STATUS_TONE: Record<string, BadgeTone> = {
  STOPPED: "neutral",
  STARTING: "warning",
  RUNNING: "success",
  CRASHED: "danger",
};
export function RuntimeStatusBadge({ status }: { status: string }) {
  return <Badge tone={RUNTIME_STATUS_TONE[status] ?? "neutral"}>{status}</Badge>;
}
