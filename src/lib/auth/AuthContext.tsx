"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi, usersApi } from "@/lib/api";
import { SessionExpiredError } from "@/lib/api/client";
import { tokenStorage } from "./token-storage";
import { decodeJwtPayload } from "@/lib/utils/jwt";
import type { AuthTokens, CurrentUserJwt, User } from "@/types";

interface AuthContextValue {
  user: User | null;
  jwt: CurrentUserJwt | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (key: string) => boolean;
  hasAnyPermission: (keys: string[]) => boolean;
  /** Call once tokens are obtained (login, MFA confirm, recovery) to hydrate the session. */
  completeSession: (tokens: AuthTokens) => Promise<void>;
  /**
   * Recovery code on an account that owns passkeys: opens a restricted session (no user profile, no
   * refresh token) that can only register a new passkey and revoke lost ones.
   */
  completeRecoverySession: (accessToken: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [jwt, setJwt] = useState<CurrentUserJwt | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadFromStoredToken = useCallback(async () => {
    // Desktop app: renews the saved session first (the refresh token never reaches this page).
    await tokenStorage.init().catch(() => undefined);
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    setJwt(decodeJwtPayload(token));
    try {
      const me = await usersApi.getMe();
      setUser(me);
    } catch (error) {
      if (error instanceof SessionExpiredError) {
        setUser(null);
        setJwt(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadFromStoredToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const completeSession = useCallback(async (tokens: AuthTokens) => {
    await tokenStorage.setTokens(tokens);
    setJwt(decodeJwtPayload(tokens.accessToken));
    const me = await usersApi.getMe();
    setUser(me);
  }, []);

  const completeRecoverySession = useCallback((accessToken: string) => {
    tokenStorage.setSessionOnlyAccessToken(accessToken);
    setJwt(decodeJwtPayload(accessToken));
  }, []);

  const logout = useCallback(async () => {
    // Ends the session on the server when possible (desktop: via the main process), then forgets it locally.
    await tokenStorage.logout((refreshToken) => authApi.logout(refreshToken));
    setUser(null);
    setJwt(null);
    router.push("/login");
  }, [router]);

  const refreshUser = useCallback(async () => {
    const me = await usersApi.getMe();
    setUser(me);
  }, []);

  const hasPermission = useCallback((key: string) => jwt?.permissions.includes(key) ?? false, [jwt]);
  const hasAnyPermission = useCallback(
    (keys: string[]) => keys.some((k) => jwt?.permissions.includes(k)),
    [jwt],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      jwt,
      isLoading,
      isAuthenticated: Boolean(user),
      hasPermission,
      hasAnyPermission,
      completeSession,
      completeRecoverySession,
      logout,
      refreshUser,
    }),
    [user, jwt, isLoading, hasPermission, hasAnyPermission, completeSession, completeRecoverySession, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>.");
  return ctx;
}
