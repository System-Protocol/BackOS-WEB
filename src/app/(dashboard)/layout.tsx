"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { FeaturesProvider } from "@/lib/features/FeaturesContext";
import { UnreadCountProvider } from "@/lib/messaging/UnreadCountContext";
import { TopBar } from "@/components/layout/TopBar";
import { Dock } from "@/components/layout/Dock";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { Spinner } from "@/components/ui/Spinner";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/login");
  }, [isAuthenticated, isLoading, router]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Spinner size={28} />
      </div>
    );
  }

  return (
    <FeaturesProvider>
      <UnreadCountProvider>
        <div className="min-h-screen bg-background">
          <TopBar onOpenCommandPalette={() => setPaletteOpen(true)} />
          <main className="mx-auto max-w-6xl px-8 pb-32 pt-8">{children}</main>
          <Dock />
          <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
        </div>
      </UnreadCountProvider>
    </FeaturesProvider>
  );
}
