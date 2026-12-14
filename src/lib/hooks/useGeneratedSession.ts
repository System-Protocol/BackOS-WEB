"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  GENERATED_SESSION_EVENT,
  getStoredSessionRaw,
  parseStoredSession,
  type GeneratedSession,
} from "@/lib/api/generated-auth";

/**
 * The current internal session on a generated platform's backend (or null), kept in sync with
 * everything that opens, refreshes or drops it - the sign-in panel, a silent token refresh, a
 * refresh the backend refused (person removed from the platform) - so a page never keeps showing
 * "signed in" after the session is gone.
 */
export function useGeneratedSession(platformSlug: string): GeneratedSession | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const handler = (event: Event) => {
        if ((event as CustomEvent<string>).detail === platformSlug) onChange();
      };
      window.addEventListener(GENERATED_SESSION_EVENT, handler);
      return () => window.removeEventListener(GENERATED_SESSION_EVENT, handler);
    },
    [platformSlug],
  );

  // The snapshot is the raw stored string: a primitive, so React can compare it by value.
  const raw = useSyncExternalStore(
    subscribe,
    () => getStoredSessionRaw(platformSlug),
    () => null,
  );

  return useMemo(() => parseStoredSession(raw), [raw]);
}
