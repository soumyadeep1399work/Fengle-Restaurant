import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ApiError, setUnauthorizedHandler } from '../api/client';
import { AuthUser, fetchSession, logoutRequest } from '../api/auth';
import { clearSession, getToken, loadStoredSession, saveSession } from '../api/token';
import { fetchRestaurantProfile } from '../api/menu';
import { Permission, StaffRole } from '../types';
import { forgetPushToken, getRegisteredPushToken, registerForPushNotifications } from '../utils/push';

interface AuthContextValue {
  isLoading: boolean;
  isLoggedIn: boolean;
  user: AuthUser | null;
  login: (token: string, user: AuthUser) => Promise<void>;
  logout: () => Promise<void>;
  /** Why the owner was sent back to the login screen (expired session, suspended account...), if it wasn't their own log out. */
  sessionNotice: string | null;
  dismissSessionNotice: () => void;
}

/**
 * The server's wording for a dead token ("Invalid or expired token") is technical, so say it plainly;
 * its other refusals (account suspended, account gone) are worth showing exactly as sent.
 */
function sessionEndedNotice(e: unknown): string {
  const text = e instanceof ApiError ? e.message : '';
  if (!text || /token/i.test(text)) return 'Your session has expired. Please log in again.';
  return text;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const userRef = useRef<AuthUser | null>(null);

  const applyUser = useCallback((u: AuthUser | null) => {
    userRef.current = u;
    setUser(u);
  }, []);

  // Boot: restore the saved token, then confirm it with the server. A 401
  // means the token is dead; if the server is simply unreachable we trust the
  // cached user so the app still opens.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stored = await loadStoredSession<AuthUser>();
        if (!stored) return;
        try {
          const { user: fresh } = await fetchSession(6000);
          // A token from another account type (e.g. left over from a different app) isn't ours.
          if (fresh.type !== 'restaurant') throw new ApiError(401, 'This isn’t a restaurant account. Please log in with your restaurant’s number.');
          // Keep what the server's session answer doesn't repeat (a staff member's role and permissions).
          const merged: AuthUser = { ...(stored.user ?? {}), ...fresh };
          await saveSession(stored.token, merged);
          if (!cancelled) {
            applyUser(merged);
            registerForPushNotifications();
          }
        } catch (e) {
          const tokenRejected = e instanceof ApiError && (e.status === 401 || e.status === 403);
          if (!tokenRejected && stored.user) {
            if (!cancelled) applyUser(stored.user);
          } else {
            await clearSession();
            if (!cancelled && tokenRejected) setSessionNotice(sessionEndedNotice(e));
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyUser]);

  // Any authenticated request that returns 401 mid-session ends the session.
  useEffect(() => {
    setUnauthorizedHandler((code) => {
      if (!userRef.current) return;
      forgetPushToken();
      clearSession();
      applyUser(null);
      setSessionNotice(
        code === 'account_disabled'
          ? 'Your access to this restaurant has been switched off. Please contact the restaurant owner.'
          : 'Your session has expired. Please log in again.'
      );
    });
    return () => setUnauthorizedHandler(null);
  }, [applyUser]);

  const login = useCallback(
    async (token: string, u: AuthUser) => {
      await saveSession(token, u);
      setSessionNotice(null);
      applyUser(u);
      registerForPushNotifications();
    },
    [applyUser]
  );

  // The person's role can change while they are signed in (the owner edits it): pick that up from the profile.
  const syncAccess = useCallback(async () => {
    const u = userRef.current;
    if (!u) return;
    try {
      const p = await fetchRestaurantProfile();
      if (!p || !p.permissions) return;
      if (p.role === u.role && JSON.stringify(p.permissions) === JSON.stringify(u.permissions)) return;
      const next: AuthUser = { ...u, role: p.role ?? u.role, permissions: p.permissions };
      applyUser(next);
      const token = getToken();
      if (token) await saveSession(token, next);
    } catch {
      /* keep what we have */
    }
  }, [applyUser]);

  useEffect(() => {
    if (!user) return;
    syncAccess();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncAccess();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!user, syncAccess]);

  const logout = useCallback(async () => {
    // JWTs are stateless, so this call is best-effort and must not delay logout.
    logoutRequest(getRegisteredPushToken()).catch(() => {});
    forgetPushToken();
    await clearSession();
    applyUser(null);
  }, [applyUser]);

  const dismissSessionNotice = useCallback(() => setSessionNotice(null), []);

  const value: AuthContextValue = { isLoading, isLoggedIn: !!user, user, login, logout, sessionNotice, dismissSessionNotice };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

/**
 * What the signed-in person may open. The owner can do everything; a backend that doesn't send permissions yet (older build)
 * is treated as the owner so nothing is hidden by mistake. The server refuses anything not allowed anyway.
 */
export function usePermissions() {
  const { user } = useAuth();
  const perms = user?.permissions;
  const role: StaffRole = user?.role ?? 'owner';
  return {
    role,
    isOwner: role === 'owner',
    can: (p: Permission) => !perms || perms.includes(p),
  };
}
