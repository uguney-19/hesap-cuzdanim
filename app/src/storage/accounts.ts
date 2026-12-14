import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { AccountType } from '@/lib/ledger';

export type { AccountType } from '@/lib/ledger';

export type Account = {
  id: string;
  type: AccountType;
  name: string;
  /** Banka, nakit, altın: açılış bakiyesi. Kart: limit. Kuruş. */
  openingKurus: number;
};

type Row = { id: string; type: AccountType; name: string; amount_kurus: number };

export async function listAccounts(db: SQLiteDatabase): Promise<Account[]> {
  const rows = await db.getAllAsync<Row>('SELECT id, type, name, amount_kurus FROM accounts ORDER BY created_at');
  return rows.map((r) => ({ id: r.id, type: r.type, name: r.name, openingKurus: r.amount_kurus }));
}

export async function insertAccount(db: SQLiteDatabase, a: Omit<Account, 'id'>): Promise<Account> {
  const id = Crypto.randomUUID();
  await db.runAsync('INSERT INTO accounts (id, type, name, amount_kurus) VALUES (?, ?, ?, ?)', id, a.type, a.name, a.openingKurus);
  return { ...a, id };
}

export async function updateAccount(db: SQLiteDatabase, a: Pick<Account, 'id' | 'name' | 'openingKurus'>): Promise<void> {
  await db.runAsync('UPDATE accounts SET name = ?, amount_kurus = ? WHERE id = ?', a.name, a.openingKurus, a.id);
}

/** Hesabı ve ona dokunan bütün işlemleri (transferlerin iki ucu dahil) tek işlemde siler. */
export async function deleteAccount(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?', id, id);
    await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
  });
}
