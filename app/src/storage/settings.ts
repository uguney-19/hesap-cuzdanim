import type { SQLiteDatabase } from 'expo-sqlite';

/** Ayarlar şifreli veritabanında, anahtar-değer olarak (v8). */
export type Settings = { hideAmounts: boolean };

export const DEFAULT_SETTINGS: Settings = { hideAmounts: false };

export async function loadSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { hideAmounts: map.hideAmounts === '1' };
}

export async function saveSetting<K extends keyof Settings>(db: SQLiteDatabase, key: K, value: Settings[K]): Promise<void> {
  const v = typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, v);
}
