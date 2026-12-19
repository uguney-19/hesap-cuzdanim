import type { SQLiteDatabase } from 'expo-sqlite';

/** Ayarlar şifreli veritabanında, anahtar-değer olarak (v8). Açık/kapalı ya da sayı. */
export type Settings = {
  hideAmounts: boolean;
  notifyPayments: boolean;
  notifyStatement: boolean;
  notifyBudget: boolean;
  notifyDaily: boolean;
  /** Arka planda bu kadar dakika kalınca kilitlenir; 0 = hemen. */
  autoLockMin: number;
  /** Ana sayfadaki net durumdan kart borcu düşülsün mü (kapalıysa "Eldeki para"). */
  netIncludesCards: boolean;
  /** Ekran görüntüsü ve ekran kaydı engellensin; son uygulamalar listesinde de içerik görünmez (Android FLAG_SECURE). */
  blockScreenshots: boolean;
  /** Maaş günü (1-31); 0 = otomatik (düzenli maaştan ya da geçmiş maaşlardan bulunur). */
  payday: number;
  /** Maaş günü sabahı "planını yap" hatırlatması. */
  notifyPayday: boolean;
};

export const AUTO_LOCK_OPTIONS = [0, 1, 5, 15] as const;

export const DEFAULT_SETTINGS: Settings = {
  hideAmounts: false,
  notifyPayments: true,
  notifyStatement: true,
  notifyBudget: true,
  notifyDaily: true,
  autoLockMin: 5,
  netIncludesCards: true,
  blockScreenshots: false,
  payday: 0,
  notifyPayday: true,
};

export async function loadSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS };
  const o = out as Record<keyof Settings, boolean | number>;
  for (const k of Object.keys(out) as (keyof Settings)[]) {
    if (!(k in map)) continue;
    if (typeof DEFAULT_SETTINGS[k] === 'number') {
      const n = Number(map[k]);
      if (Number.isFinite(n) && n >= 0) o[k] = n;
    } else o[k] = map[k] === '1';
  }
  return out;
}

export async function saveSetting<K extends keyof Settings>(db: SQLiteDatabase, key: K, value: Settings[K]): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    typeof value === 'number' ? String(value) : value ? '1' : '0',
  );
}

/** Açık/kapalı olmayan küçük kayıtlar (son yedek zamanı gibi); aynı tabloda. */
/**
 * `prices`: altın/döviz/fon fiyat önbelleği (JSON, bkz. assets.ts PriceCache).
 * `priceMonths`: ay ay son görülen fiyatlar ("Paranın gerçek değeri" için, bkz. real-value.ts PriceMonths).
 * `periodPlan`: maaş günü ekranında kaydedilen dönem planı (JSON, bkz. plan.ts PeriodPlan).
 */
export type MetaKey = 'lastBackupAt' | 'backupSnoozeUntil' | 'prices' | 'priceMonths' | 'periodPlan';

export async function loadMeta(db: SQLiteDatabase, key: MetaKey): Promise<string | null> {
  return (await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key))?.value ?? null;
}

export async function saveMeta(db: SQLiteDatabase, key: MetaKey, value: string): Promise<void> {
  await db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
}
