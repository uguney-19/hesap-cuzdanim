import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { dueDates, type RecurringRule } from '@/lib/recurring';

export type { RecurringRule } from '@/lib/recurring';

type Row = {
  id: string;
  account_id: string;
  kind: RecurringRule['kind'];
  amount_kurus: number;
  category: string;
  note: string | null;
  day: number;
  start_date: string;
  last_date: string | null;
};

const fromRow = (r: Row): RecurringRule => ({
  id: r.id,
  accountId: r.account_id,
  kind: r.kind,
  amountKurus: r.amount_kurus,
  category: r.category,
  note: r.note,
  day: r.day,
  startDate: r.start_date,
  lastDate: r.last_date,
});

export async function listRecurring(db: SQLiteDatabase): Promise<RecurringRule[]> {
  return (await db.getAllAsync<Row>('SELECT * FROM recurring ORDER BY day, created_at')).map(fromRow);
}

export async function insertRecurring(db: SQLiteDatabase, r: Omit<RecurringRule, 'id'>): Promise<RecurringRule> {
  const id = Crypto.randomUUID();
  await db.runAsync(
    'INSERT INTO recurring (id, account_id, kind, amount_kurus, category, note, day, start_date, last_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, r.accountId, r.kind, r.amountKurus, r.category, r.note, r.day, r.startDate, r.lastDate,
  );
  return { ...r, id };
}

export async function updateRecurring(db: SQLiteDatabase, r: RecurringRule): Promise<void> {
  await db.runAsync(
    'UPDATE recurring SET account_id = ?, amount_kurus = ?, category = ?, note = ?, day = ?, last_date = ? WHERE id = ?',
    r.accountId, r.amountKurus, r.category, r.note, r.day, r.lastDate, r.id,
  );
}

export async function deleteRecurring(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM recurring WHERE id = ?', id);
}

/**
 * Vakti gelen tekrarları işleme dönüştürür. Her kural tek işlemde: işlemler yazılır ve `last_date` ilerler,
 * yarıda kesilirse ikisi de olmaz (aynı ay iki kez yazılmaz).
 */
export async function catchUpRecurring(db: SQLiteDatabase, today: string): Promise<number> {
  let created = 0;
  for (const r of await listRecurring(db)) {
    const dates = dueDates(r, today);
    if (dates.length === 0) continue;
    await db.withTransactionAsync(async () => {
      for (const date of dates) {
        await db.runAsync(
          'INSERT INTO transactions (id, account_id, to_account_id, kind, amount_kurus, category, note, date, created_at, installments) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 1)',
          Crypto.randomUUID(), r.accountId, r.kind, r.amountKurus, r.category, r.note, date, new Date().toISOString(),
        );
      }
      await db.runAsync('UPDATE recurring SET last_date = ? WHERE id = ?', dates[dates.length - 1], r.id);
    });
    created += dates.length;
  }
  return created;
}
