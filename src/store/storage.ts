import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  token: 'qershen.token',
  user: 'qershen.user',
  outbox: 'qershen.outbox',
  lastSync: 'qershen.lastSync',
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

export const storage = {
  KEYS,
  getToken: () => AsyncStorage.getItem(KEYS.token),
  setToken: (t: string) => AsyncStorage.setItem(KEYS.token, t),
  getJSON,
  setJSON: (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)),
  clearSession: () => AsyncStorage.multiRemove([KEYS.token, KEYS.user, KEYS.outbox, KEYS.lastSync]),
};
