"use client";

import { useEffect } from "react";

/**
 * Registers `public/sw.js` on mount. Split into its own client component rather than done
 * directly in `layout.tsx` because `navigator.serviceWorker` only exists in the browser -
 * `layout.tsx` is a server component by default, and this needs `"use client"` isolated to just
 * this one effect rather than opting the entire layout into client-side rendering.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal: the app works identically without it, just without the installability
        // boost it provides on some browsers - see public/sw.js's header comment.
      });
    }
  }, []);

  return null;
}
