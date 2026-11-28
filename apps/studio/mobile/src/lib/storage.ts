import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

/**
 * Secrets (the session token, the device id) go to the Keychain / Keystore. The web preview
 * has neither, so it falls back to the SQLite key-value store.
 */
export const secure = {
  async get(key: string): Promise<string | null> {
    if (Platform.OS === 'web') return Storage.getItemSync(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') return Storage.setItemSync(key, value);
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      Storage.removeItemSync(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};

/** Last-known server data for offline reading (Me, Library, Ledger), as JSON in expo-sqlite. */
export const cache = {
  get<T>(key: string): T | null {
    try {
      const v = Storage.getItemSync(`cache.${key}`);
      return v ? (JSON.parse(v) as T) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: unknown) {
    try {
      Storage.setItemSync(`cache.${key}`, JSON.stringify(value));
    } catch {
      // cache is best effort
    }
  },
  clear(keys: string[]) {
    for (const k of keys) Storage.removeItemSync(`cache.${k}`);
  },
};
