import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

import { secureDelete, secureGet, secureSet } from './secure';

const DB_NAME = 'akce.db';
const KEY_NAME = 'akce.dbKey';
export const DB_VERSION = 14;

export type OpenedDb = { db: SQLite.SQLiteDatabase; encrypted: boolean };

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** 256 bit rastgele anahtar; ilk açılışta üretilir, yalnızca güvenli kasada durur. */
async function getOrCreateKey(): Promise<string> {
  const existing = await secureGet(KEY_NAME);
  if (existing) return existing;
  const key = toHex(await Crypto.getRandomBytesAsync(32));
  await secureSet(KEY_NAME, key);
  return key;
}

/**
 * Veritabanını açar ve SQLCipher ile şifreler.
 * SQLCipher yalnızca uygulamanın kendi derlemesinde var (Expo Go'da yok). Orada `PRAGMA key`
 * hata vermeden hiçbir şey yapmaz ve veri şifresiz yazılır; bu yüzden önce `cipher_version` denetlenir.
 * Yayın derlemesinde SQLCipher yoksa veritabanı hiç açılmaz.
 */
export async function openDb(): Promise<OpenedDb> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  let encrypted = false;

  if (Platform.OS !== 'web') {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (cipher?.cipher_version) {
      const key = await getOrCreateKey();
      // Ham anahtar biçimi (x'..'): SQLCipher anahtar türetme adımını atlar.
      await db.execAsync(`PRAGMA key = "x'${key}'"`);
      encrypted = true;
    } else if (!__DEV__) {
      await db.closeAsync();
      throw new Error('SQLCipher bulunamadı: veriler şifresiz yazılmasın diye veritabanı açılmadı.');
    } else {
      console.warn('[Akçe] SQLCipher yok (Expo Go?). Geliştirme modunda veritabanı ŞİFRESİZ.');
    }
  }

  await migrate(db);
  // Hesabı olmayan işlem yazılamasın.
  await db.execAsync('PRAGMA foreign_keys = ON');
  return { db, encrypted };
}

/**
 * Bütün verileri siler: veritabanı dosyası (WAL dosyalarıyla) ve anahtarı. Geri alınamaz.
 * Anahtar da gittiği için eski dosyanın bir kopyası kalsa bile açılamaz.
 */
export async function wipeDb(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.closeAsync();
  await SQLite.deleteDatabaseAsync(DB_NAME);
  await secureDelete(KEY_NAME);
}

async function migrate(db: SQLite.SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DB_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('banka', 'kart', 'nakit', 'altin')),
        name TEXT NOT NULL,
        amount_kurus INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
    `);
    version = 1;
  }
  if (version === 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id),
        kind TEXT NOT NULL CHECK (kind IN ('gider', 'gelir')),
        amount_kurus INTEGER NOT NULL CHECK (amount_kurus > 0),
        category TEXT NOT NULL,
        note TEXT,
        date TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX IF NOT EXISTS transactions_date ON transactions (date);
    `);
    version = 2;
  }
  if (version === 2) {
    // v3: transfer. SQLite CHECK kısıtını değiştiremediği için tablo yeniden kurulur; tek işlemde, yarım kalmaz.
    await db.execAsync(`
      BEGIN;
      CREATE TABLE transactions_v3 (
        id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id),
        to_account_id TEXT REFERENCES accounts(id),
        kind TEXT NOT NULL CHECK (kind IN ('gider', 'gelir', 'transfer')),
        amount_kurus INTEGER NOT NULL CHECK (amount_kurus > 0),
        category TEXT NOT NULL,
        note TEXT,
        date TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        CHECK ((kind = 'transfer') = (to_account_id IS NOT NULL)),
        CHECK (to_account_id IS NULL OR to_account_id <> account_id)
      );
      INSERT INTO transactions_v3 (id, account_id, kind, amount_kurus, category, note, date, created_at)
        SELECT id, account_id, kind, amount_kurus, category, note, date, created_at FROM transactions;
      DROP TABLE transactions;
      ALTER TABLE transactions_v3 RENAME TO transactions;
      CREATE INDEX transactions_date ON transactions (date);
      CREATE INDEX transactions_account ON transactions (account_id);
      CREATE INDEX transactions_to_account ON transactions (to_account_id);
      PRAGMA user_version = 3;
      COMMIT;
    `);
    version = 3;
  }
  if (version === 3) {
    // v4: kredi kartında hesap kesim ve son ödeme günü (ayın günü, 1-31; boş olabilir).
    await db.execAsync(`
      BEGIN;
      ALTER TABLE accounts ADD COLUMN statement_day INTEGER CHECK (statement_day BETWEEN 1 AND 31);
      ALTER TABLE accounts ADD COLUMN due_day INTEGER CHECK (due_day BETWEEN 1 AND 31);
      PRAGMA user_version = 4;
      COMMIT;
    `);
    version = 4;
  }
  if (version === 4) {
    // v5: taksit sayısı (1 = peşin).
    await db.execAsync(`
      BEGIN;
      ALTER TABLE transactions ADD COLUMN installments INTEGER NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 36);
      PRAGMA user_version = 5;
      COMMIT;
    `);
    version = 5;
  }
  if (version === 5) {
    // v6: tekrarlayan işlemler (her ay aynı gün).
    await db.execAsync(`
      BEGIN;
      CREATE TABLE recurring (
        id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id),
        kind TEXT NOT NULL CHECK (kind IN ('gider', 'gelir')),
        amount_kurus INTEGER NOT NULL CHECK (amount_kurus > 0),
        category TEXT NOT NULL,
        note TEXT,
        day INTEGER NOT NULL CHECK (day BETWEEN 1 AND 31),
        start_date TEXT NOT NULL,
        last_date TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      PRAGMA user_version = 6;
      COMMIT;
    `);
    version = 6;
  }
  if (version === 6) {
    // v7: kategori bazlı aylık bütçe; her ay geçerli, kullanıcı değiştirene kadar.
    await db.execAsync(`
      BEGIN;
      CREATE TABLE budgets (
        category TEXT PRIMARY KEY NOT NULL,
        limit_kurus INTEGER NOT NULL CHECK (limit_kurus > 0)
      );
      PRAGMA user_version = 7;
      COMMIT;
    `);
    version = 7;
  }
  if (version === 7) {
    // v8: uygulama ayarları (tutarları gizle vb.); şifreli veritabanında durur.
    await db.execAsync(`
      BEGIN;
      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      PRAGMA user_version = 8;
      COMMIT;
    `);
    version = 8;
  }
  if (version === 8) {
    // v9: geçmiş tarihli kart harcamasında uygulama dışında ödenmiş ilk taksit sayısı.
    await db.execAsync(`
      BEGIN;
      ALTER TABLE transactions ADD COLUMN paid_installments INTEGER NOT NULL DEFAULT 0 CHECK (paid_installments BETWEEN 0 AND 36);
      PRAGMA user_version = 9;
      COMMIT;
    `);
    version = 9;
  }
  if (version === 9) {
    // v10: kullanıcı kategorileri. İşlemler kategoriye kimlikle bağlı (yabancı anahtar yok: hazır kategoriler tabloda değil).
    await db.execAsync(`
      BEGIN;
      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('gider', 'gelir')),
        label TEXT NOT NULL CHECK (length(label) BETWEEN 1 AND 40),
        icon TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      PRAGMA user_version = 10;
      COMMIT;
    `);
    version = 10;
  }
  if (version === 10) {
    // v11: karekoddan eklenen işlemde satıcının vergi numarası (aynı işyerinin notunu/kategorisini hatırlamak için)
    // ve belgenin tekil numarası (ETTN; aynı fatura iki kez eklenmesin).
    await db.execAsync(`
      BEGIN;
      ALTER TABLE transactions ADD COLUMN seller_id TEXT CHECK (seller_id IS NULL OR length(seller_id) BETWEEN 10 AND 11);
      ALTER TABLE transactions ADD COLUMN doc_id TEXT CHECK (doc_id IS NULL OR length(doc_id) BETWEEN 1 AND 80);
      PRAGMA user_version = 11;
      COMMIT;
    `);
    version = 11;
  }
  if (version === 11) {
    // v12: fişten eklenen işlemin küçültülmüş fiş görüntüsü (gri tonlu JPEG, base64). İşlem silinince silinir.
    await db.execAsync(`
      BEGIN;
      CREATE TABLE receipt_photos (
        tx_id TEXT PRIMARY KEY NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
        mime TEXT NOT NULL DEFAULT 'image/jpeg' CHECK (mime IN ('image/jpeg')),
        width INTEGER NOT NULL CHECK (width > 0),
        height INTEGER NOT NULL CHECK (height > 0),
        data TEXT NOT NULL CHECK (length(data) BETWEEN 1 AND 8000000),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      PRAGMA user_version = 12;
      COMMIT;
    `);
    version = 12;
  }
  if (version === 12) {
    // v13: altın/döviz takibi. Hesapta izlenen varlık ve açılış miktarı; işlemde el değiştiren miktar (× 1000).
    await db.execAsync(`
      BEGIN;
      ALTER TABLE accounts ADD COLUMN asset TEXT CHECK (asset IS NULL OR length(asset) BETWEEN 1 AND 16);
      ALTER TABLE accounts ADD COLUMN units_milli INTEGER CHECK (units_milli IS NULL OR units_milli >= 0);
      ALTER TABLE transactions ADD COLUMN units_milli INTEGER CHECK (units_milli IS NULL OR units_milli > 0);
      PRAGMA user_version = 13;
      COMMIT;
    `);
    version = 13;
  }
  if (version === 13) {
    // v14: birikim hedefleri. İlerleme ya elle eklenen tutarlardan (goal_moves) ya da bağlı hesabın bakiyesinden.
    await db.execAsync(`
      BEGIN;
      CREATE TABLE goals (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
        icon TEXT NOT NULL CHECK (length(icon) BETWEEN 1 AND 32),
        target_kurus INTEGER NOT NULL CHECK (target_kurus > 0),
        due_date TEXT CHECK (due_date IS NULL OR length(due_date) = 10),
        account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
        done_at TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE TABLE goal_moves (
        id TEXT PRIMARY KEY NOT NULL,
        goal_id TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
        amount_kurus INTEGER NOT NULL CHECK (amount_kurus <> 0),
        date TEXT NOT NULL CHECK (length(date) = 10),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE INDEX goal_moves_goal ON goal_moves(goal_id);
      PRAGMA user_version = 14;
      COMMIT;
    `);
    version = 14;
  }
  await db.execAsync(`PRAGMA user_version = ${version}`);
}
