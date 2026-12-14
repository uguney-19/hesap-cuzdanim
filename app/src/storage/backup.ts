import type { SQLiteDatabase } from 'expo-sqlite';

import { BACKUP_TABLES, type BackupPayload, type BackupTable, type Row } from '@/lib/backup';

export async function schemaVersion(db: SQLiteDatabase): Promise<number> {
  return (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
}

/** Bütün tabloların satırları (sütun adları veritabanındaki gibi). PIN ve veritabanı anahtarı dahil değil. */
export async function dumpDb(db: SQLiteDatabase): Promise<BackupPayload> {
  const tables = {} as Record<BackupTable, Row[]>;
  for (const t of BACKUP_TABLES) tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);
  return { app: 'akce', schema: await schemaVersion(db), createdAt: new Date().toISOString(), tables };
}

/**
 * Bu cihazdaki verileri yedektekiyle değiştirir. Tek işlemde: bir satır bile yazılamazsa (kısıt, bozuk veri)
 * hiçbir şey değişmez. Yalnızca tabloda olan sütunlar yazılır; eski şemalı yedekte olmayan sütunlar varsayılanını alır.
 */
export async function restoreDb(db: SQLiteDatabase, p: BackupPayload): Promise<void> {
  const columns: Record<string, Set<string>> = {};
  for (const t of BACKUP_TABLES) {
    const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`);
    columns[t] = new Set(info.map((c) => c.name));
  }
  // Bu sırada başka yazma yok (ekran geri yükleme bitene kadar bekler); web'de de çalışan sürüm.
  await db.withTransactionAsync(async () => {
    for (const t of [...BACKUP_TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of BACKUP_TABLES) {
      for (const row of p.tables[t]) {
        const keys = Object.keys(row).filter((k) => columns[t].has(k));
        if (keys.length === 0) continue;
        const values = keys.map((k) => {
          const v = row[k];
          return typeof v === 'number' || typeof v === 'string' || v === null ? v : String(v);
        });
        await db.runAsync(`INSERT INTO ${t} (${keys.map((k) => `"${k}"`).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, values);
      }
    }
  });
}
