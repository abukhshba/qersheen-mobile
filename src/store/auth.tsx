import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { setUnauthorizedHandler } from '../api/client';
import { authApi } from '../api/endpoints';
import type { AuthPayload, User } from '../api/types';
import { queryClient, queryPersister } from '../hooks/queryClient';
import { storage } from './storage';
import { outbox } from './outbox';

interface AuthState {
  ready: boolean;
  user: User | null;
  signIn: (payload: AuthPayload) => Promise<void>;
  signOut: (opts?: { remote?: boolean }) => Promise<void>;
  /** Replace the signed-in user after a profile edit (kept on disk for offline start). */
  updateUser: (user: User) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const signOut = useCallback(async ({ remote = true }: { remote?: boolean } = {}) => {
    if (remote) await authApi.logout().catch(() => undefined);
    await storage.clearSession();
    await outbox.clear();
    queryClient.clear();
    await queryPersister.removeClient();
    setUser(null);
  }, []);

  const signIn = useCallback(async (payload: AuthPayload) => {
    await storage.setToken(payload.token);
    await storage.setJSON(storage.KEYS.user, payload.user);
    queryClient.setQueryData(['subscription'], payload.subscription);
    setUser(payload.user);
  }, []);

  const updateUser = useCallback(async (next: User) => {
    await storage.setJSON(storage.KEYS.user, next);
    setUser(next);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut({ remote: false });
    });

    (async () => {
      // Restore the session from disk so the app opens instantly — and offline.
      const [token, cached] = await Promise.all([storage.getToken(), storage.getJSON<User>(storage.KEYS.user)]);
      if (token && cached) setUser(cached);
      setReady(true);

      if (token) {
        authApi.me()
          .then(({ user: fresh, subscription }) => {
            setUser(fresh);
            storage.setJSON(storage.KEYS.user, fresh);
            queryClient.setQueryData(['subscription'], subscription);
          })
          .catch(() => undefined); // offline: keep cached session; 401 is handled globally
      }
    })();
  }, [signOut]);

  const value = useMemo(() => ({ ready, user, signIn, signOut, updateUser }), [ready, user, signIn, signOut, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
