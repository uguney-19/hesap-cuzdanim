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
