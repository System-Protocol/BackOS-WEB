"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site.config";
import { useIdleTimer } from "@/lib/idle/useIdleTimer";

export function WelcomeIdleScreen() {
  const idleTriggered = useIdleTimer(siteConfig.idle.timeoutMs);
  const [dismissedInitial, setDismissedInitial] = useState(false);

  const visible = !dismissedInitial || idleTriggered;

  useEffect(() => {
    if (!visible) return;
    const dismiss = () => setDismissedInitial(true);
    window.addEventListener("keydown", dismiss);
    window.addEventListener("click", dismiss);
    window.addEventListener("touchstart", dismiss);
    return () => {
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("click", dismiss);
      window.removeEventListener("touchstart", dismiss);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex cursor-pointer flex-col items-center justify-center bg-background transition-opacity duration-500"
      role="button"
      tabIndex={0}
      aria-label="Continue"
    >
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[120px]" />
      </div>

      <div className="relative flex flex-col items-center gap-6 px-6 text-center">
        {siteConfig.idle.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={siteConfig.idle.logoUrl} alt={siteConfig.name} className="h-16 w-16 object-contain" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-2xl font-bold text-white">
            {siteConfig.shortName.charAt(0)}
          </div>
        )}

        <h1 className="font-display text-5xl tracking-wide text-text-primary sm:text-6xl">
          {siteConfig.idle.title}
        </h1>
        <p className="text-sm text-text-muted animate-pulse">{siteConfig.idle.subtitle}</p>
      </div>
    </div>
  );
}
