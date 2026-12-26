import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const KEYS = {
  token: 'qershen.token',
  user: 'qershen.user',
  outbox: 'qershen.outbox',
  lastSync: 'qershen.lastSync',
  biometric: 'qershen.biometric',       // '1' when fingerprint unlock is on
  biometricAsked: 'qershen.biometricAsked', // offered once after login
} as const;

async function getJSON<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** The API token lives in the OS keystore (encrypted), not in plain AsyncStorage. */
async function getToken(): Promise<string | null> {
  const secure = await SecureStore.getItemAsync(KEYS.token);
  if (secure) return secure;
  // One-time move from older builds that kept it in AsyncStorage.
  const legacy = await AsyncStorage.getItem(KEYS.token);
  if (legacy) {
    await SecureStore.setItemAsync(KEYS.token, legacy);
    await AsyncStorage.removeItem(KEYS.token);
  }
  return legacy;
}

export const storage = {
  KEYS,
  getToken,
  setToken: (t: string) => SecureStore.setItemAsync(KEYS.token, t),
  getJSON,
  setJSON: (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)),
  getFlag: async (key: string) => (await AsyncStorage.getItem(key)) === '1',
  setFlag: (key: string, on: boolean) => (on ? AsyncStorage.setItem(key, '1') : AsyncStorage.removeItem(key)),
  clearSession: async () => {
    await SecureStore.deleteItemAsync(KEYS.token);
    await AsyncStorage.multiRemove([KEYS.token, KEYS.user, KEYS.outbox, KEYS.lastSync, KEYS.biometric, KEYS.biometricAsked]);
  },
};
