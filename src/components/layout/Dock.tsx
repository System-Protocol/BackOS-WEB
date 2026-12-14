"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { useUnreadCount } from "@/lib/messaging/UnreadCountContext";
import { useFeatures } from "@/lib/features/FeaturesContext";
import { visibleNavItems } from "@/lib/nav/nav-items";
import { cn } from "@/lib/utils/cn";

export function Dock() {
  const pathname = usePathname();
  const { hasAnyPermission } = useAuth();
  const { navItems: featureItems } = useFeatures();
  const { unreadCount } = useUnreadCount();
  const items = visibleNavItems(hasAnyPermission, featureItems);

  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-border-default bg-surface-raised/90 p-1.5 shadow-2xl backdrop-blur-md"
    >
      {items.map((item) => {
        const isActive = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.id}
            href={item.href}
            title={item.label}
            className={cn(
              "group relative flex h-11 w-11 items-center justify-center rounded-xl text-base transition-all",
              isActive ? "bg-accent text-white" : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
            )}
          >
            <span aria-hidden="true">{item.icon}</span>
            {item.id === "messages" && unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
            <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md border border-border-default bg-surface px-2 py-1 text-xs text-text-secondary opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
              {item.label}
            </span>
            {isActive && (
              <span className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
