import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { LedgerTx, TxKind } from '@/lib/ledger';

export type Transaction = LedgerTx & { note: string | null };

type Row = { id: string; account_id: string; to_account_id: string | null; kind: TxKind; amount_kurus: number; category: string; note: string | null; date: string; created_at: string };

const fromRow = (r: Row): Transaction => ({
  id: r.id,
  accountId: r.account_id,
  toAccountId: r.to_account_id,
  kind: r.kind,
  amountKurus: r.amount_kurus,
  category: r.category,
  note: r.note,
  date: r.date,
  createdAt: r.created_at,
});

export async function listTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const rows = await db.getAllAsync<Row>('SELECT * FROM transactions ORDER BY date DESC, created_at DESC');
  return rows.map(fromRow);
}

export async function insertTransaction(
  db: SQLiteDatabase,
  t: Omit<Transaction, 'id' | 'createdAt'>,
): Promise<Transaction> {
  const id = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO transactions (id, account_id, to_account_id, kind, amount_kurus, category, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, t.accountId, t.toAccountId, t.kind, t.amountKurus, t.category, t.note, t.date, createdAt,
  );
  return { ...t, id, createdAt };
}

export async function updateTransaction(db: SQLiteDatabase, t: Transaction): Promise<void> {
  await db.runAsync(
    'UPDATE transactions SET account_id = ?, to_account_id = ?, kind = ?, amount_kurus = ?, category = ?, note = ?, date = ? WHERE id = ?',
    t.accountId, t.toAccountId, t.kind, t.amountKurus, t.category, t.note, t.date, t.id,
  );
}

export async function deleteTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}
