import type { SQLiteDatabase } from 'expo-sqlite';

/** Ayarlar şifreli veritabanında, anahtar-değer olarak (v8). Hepsi açık/kapalı. */
export type Settings = {
  hideAmounts: boolean;
  notifyPayments: boolean;
  notifyStatement: boolean;
  notifyBudget: boolean;
  notifyDaily: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  hideAmounts: false,
  notifyPayments: true,
  notifyStatement: true,
  notifyBudget: true,
  notifyDaily: true,
};

export async function loadSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS };
  for (const k of Object.keys(out) as (keyof Settings)[]) if (k in map) out[k] = map[k] === '1';
  return out;
}

export async function saveSetting(db: SQLiteDatabase, key: keyof Settings, value: boolean): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value ? '1' : '0',
  );
}

/** Açık/kapalı olmayan küçük kayıtlar (son yedek zamanı gibi); aynı tabloda. */
export type MetaKey = 'lastBackupAt';

export async function loadMeta(db: SQLiteDatabase, key: MetaKey): Promise<string | null> {
  return (await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value ?? null;
}

export async function saveMeta(db: SQLiteDatabase, key: MetaKey, value: string): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}
