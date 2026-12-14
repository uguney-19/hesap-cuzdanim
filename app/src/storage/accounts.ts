import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

export type AccountType = 'banka' | 'kart' | 'nakit' | 'altin';

export type Account = {
  id: string;
  type: AccountType;
  name: string;
  /** Banka, nakit, altın: güncel değer. Kart: limit (net duruma katılmaz). TL cinsinden. */
  amount: number;
};

type Row = { id: string; type: AccountType; name: string; amount_kurus: number };

/** Tutarlar kuruş olarak tam sayı saklanır: kayan nokta yuvarlama hatası olmasın. */
const toKurus = (tl: number) => Math.round(tl * 100);

export async function listAccounts(db: SQLiteDatabase): Promise<Account[]> {
  const rows = await db.getAllAsync<Row>('SELECT id, type, name, amount_kurus FROM accounts ORDER BY created_at');
  return rows.map((r) => ({ id: r.id, type: r.type, name: r.name, amount: r.amount_kurus / 100 }));
}

export async function insertAccount(db: SQLiteDatabase, a: Omit<Account, 'id'>): Promise<Account> {
  const id = Crypto.randomUUID();
  await db.runAsync('INSERT INTO accounts (id, type, name, amount_kurus) VALUES (?, ?, ?, ?)', id, a.type, a.name, toKurus(a.amount));
  return { ...a, id };
}

export function netWorth(accounts: Account[]): number {
  return accounts.filter((a) => a.type !== 'kart').reduce((s, a) => s + toKurus(a.amount), 0) / 100;
}
