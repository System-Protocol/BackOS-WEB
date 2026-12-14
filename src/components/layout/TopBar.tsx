"use client";

import { useState } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site.config";
import { useAuth } from "@/lib/auth/AuthContext";
import { Avatar } from "@/components/ui/Avatar";

export function TopBar({ onOpenCommandPalette }: { onOpenCommandPalette: () => void }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-border-subtle bg-background/80 px-6 backdrop-blur-md">
      <Link href="/dashboard" className="font-display text-lg tracking-wide text-text-primary">
        {siteConfig.name}
      </Link>

      <div className="flex items-center gap-3">
        <button
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 rounded-md border border-border-default bg-surface px-3 py-1.5 text-xs text-text-muted hover:border-border-default hover:text-text-secondary"
        >
          <span>Search</span>
          <kbd className="rounded border border-border-default bg-surface-raised px-1.5 py-0.5 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>

        <div className="relative">
          <button onClick={() => setMenuOpen((v) => !v)} className="block">
            {user && <Avatar firstName={user.firstName} lastName={user.lastName} size={32} />}
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-10 z-50 w-56 rounded-lg border border-border-default bg-surface-raised py-1.5 shadow-2xl">
                <div className="border-b border-border-subtle px-3.5 py-2.5">
                  <p className="truncate text-sm text-text-primary">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="truncate text-xs text-text-muted">{user?.workEmail}</p>
                </div>
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="block px-3.5 py-2 text-sm text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                >
                  Profile
                </Link>
                <a
                  href={siteConfig.links.apiDocs}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block px-3.5 py-2 text-sm text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                >
                  API docs ↗
                </a>
                <button
                  onClick={() => void logout()}
                  className="block w-full px-3.5 py-2 text-left text-sm text-red-400 hover:bg-danger-muted"
                >
                  Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
