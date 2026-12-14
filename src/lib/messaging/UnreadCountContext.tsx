"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { messagesApi } from "@/lib/api";
import { useAuth } from "@/lib/auth/AuthContext";

const POLL_INTERVAL_MS = 15_000;

interface UnreadCountContextValue {
  unreadCount: number;
  refresh: () => void;
}

const UnreadCountContext = createContext<UnreadCountContextValue>({ unreadCount: 0, refresh: () => {} });

export function UnreadCountProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchCount = async () => {
    try {
      const res = await messagesApi.getUnreadCount();
      setUnreadCount(res.count);
    } catch {
      // silent — not critical if a poll fails
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnreadCount(0);
      return;
    }
    void fetchCount();
    intervalRef.current = setInterval(fetchCount, POLL_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isAuthenticated]);

  return (
    <UnreadCountContext.Provider value={{ unreadCount, refresh: fetchCount }}>
      {children}
    </UnreadCountContext.Provider>
  );
}

export function useUnreadCount() {
  return useContext(UnreadCountContext);
}
