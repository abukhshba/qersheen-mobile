import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import { setUnauthorizedHandler } from '../api/client';
import { authApi } from '../api/endpoints';
import type { AuthPayload, User } from '../api/types';
import { queryClient, queryPersister } from '../hooks/queryClient';
import { biometricAvailable, biometricLabel, confirmBiometric } from '../utils/biometric';
import { storage } from './storage';
import { outbox } from './outbox';

/** Back in the app after this long in the background → ask for the fingerprint again. */
const RELOCK_AFTER_MS = 60_000;

interface AuthState {
  ready: boolean;
  user: User | null;
  /** Signed in, but fingerprint unlock is on and hasn't been passed yet: show the lock screen. */
  locked: boolean;
  biometricOn: boolean;
  signIn: (payload: AuthPayload) => Promise<void>;
  signOut: (opts?: { remote?: boolean }) => Promise<void>;
  /** Replace the signed-in user after a profile edit (kept on disk for offline start). */
  updateUser: (user: User) => Promise<void>;
  /** Fingerprint prompt; unlocks on success. */
  unlock: () => Promise<boolean>;
  /** Fallback on the lock screen: checks the password with the server and unlocks. Throws ApiError. */
  unlockWithPassword: (password: string) => Promise<void>;
  /** Turn fingerprint unlock on (needs a successful scan) or off. Returns the new state. */
  setBiometric: (on: boolean) => Promise<boolean>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [locked, setLocked] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);
  const backgroundedAt = useRef<number | null>(null);

  const signOut = useCallback(async ({ remote = true }: { remote?: boolean } = {}) => {
    if (remote) await authApi.logout().catch(() => undefined);
    await storage.clearSession();
    await outbox.clear();
    queryClient.clear();
    await queryPersister.removeClient();
    setBiometricOn(false);
    setLocked(false);
    setUser(null);
  }, []);

  const setBiometric = useCallback(async (on: boolean) => {
    if (on) {
      if (!(await biometricAvailable())) {
        Alert.alert('البصمة مش متاحة', 'سجّل بصمة في إعدادات الموبايل الأول، وبعدين فعّلها من هنا.');
        return false;
      }
      if (!(await confirmBiometric('أكّد بصمتك عشان تفعّل الدخول بالبصمة'))) return false;
    }
    await storage.setFlag(storage.KEYS.biometric, on);
    setBiometricOn(on);
    return on;
  }, []);

  /** Asked once, right after a password login, if the phone has an enrolled fingerprint. */
  const offerBiometric = useCallback(async () => {
    if (await storage.getFlag(storage.KEYS.biometricAsked)) return;
    if (!(await biometricAvailable())) return;
    await storage.setFlag(storage.KEYS.biometricAsked, true);
    const label = await biometricLabel();
    Alert.alert(`تدخل بـ${label}؟`, `المرة الجاية تفتح قرشين بـ${label} من غير ما تكتب كلمة السر.`, [
      { text: 'مش دلوقتي', style: 'cancel' },
      { text: 'فعّل', onPress: () => void setBiometric(true) },
    ]);
  }, [setBiometric]);

  const signIn = useCallback(async (payload: AuthPayload) => {
    await storage.setToken(payload.token);
    await storage.setJSON(storage.KEYS.user, payload.user);
    queryClient.setQueryData(['subscription'], payload.subscription);
    setLocked(false);
    setUser(payload.user);
    void offerBiometric();
  }, [offerBiometric]);

  const updateUser = useCallback(async (next: User) => {
    await storage.setJSON(storage.KEYS.user, next);
    setUser(next);
  }, []);

  const unlock = useCallback(async () => {
    const ok = await confirmBiometric('افتح قرشين');
    if (ok) setLocked(false);
    return ok;
  }, []);

  const unlockWithPassword = useCallback(async (password: string) => {
    if (!user) return;
    const payload = await authApi.login({ login: user.email, password });
    await storage.setToken(payload.token);
    setLocked(false);
  }, [user]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut({ remote: false });
    });

    (async () => {
      // Restore the session from disk so the app opens instantly — and offline.
      const [token, cached, bio] = await Promise.all([
        storage.getToken(), storage.getJSON<User>(storage.KEYS.user), storage.getFlag(storage.KEYS.biometric),
      ]);
      if (token && cached) {
        setUser(cached);
        setBiometricOn(bio);
        setLocked(bio);
      }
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

  // Re-lock when the app comes back after a while in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') backgroundedAt.current = Date.now();
      if (state === 'active' && backgroundedAt.current !== null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (biometricOn && user && away >= RELOCK_AFTER_MS) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [biometricOn, user]);

  const value = useMemo(
    () => ({ ready, user, locked, biometricOn, signIn, signOut, updateUser, unlock, unlockWithPassword, setBiometric }),
    [ready, user, locked, biometricOn, signIn, signOut, updateUser, unlock, unlockWithPassword, setBiometric],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
