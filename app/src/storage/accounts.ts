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
  /** Yalnızca kart: hesap kesim ve son ödeme günü (ayın günü). */
  statementDay: number | null;
  dueDay: number | null;
  /** Yalnızca altın/döviz: izlenen varlık kodu (assets.ts) ve açılış miktarı × 1000. Boşsa TL ile tutulur. */
  asset?: string | null;
  openingUnitsMilli?: number | null;
};

type Row = { id: string; type: AccountType; name: string; amount_kurus: number; statement_day: number | null; due_day: number | null; asset: string | null; units_milli: number | null };

export async function listAccounts(db: SQLiteDatabase): Promise<Account[]> {
  const rows = await db.getAllAsync<Row>('SELECT id, type, name, amount_kurus, statement_day, due_day, asset, units_milli FROM accounts ORDER BY created_at');
  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    name: r.name,
    openingKurus: r.amount_kurus,
    statementDay: r.statement_day,
    dueDay: r.due_day,
    asset: r.asset ?? null,
    openingUnitsMilli: r.units_milli ?? null,
  }));
}

export async function insertAccount(db: SQLiteDatabase, a: Omit<Account, 'id'>): Promise<Account> {
  const id = Crypto.randomUUID();
  await db.runAsync(
    'INSERT INTO accounts (id, type, name, amount_kurus, statement_day, due_day, asset, units_milli) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, a.type, a.name, a.openingKurus, a.statementDay, a.dueDay, a.asset ?? null, a.asset ? (a.openingUnitsMilli ?? 0) : null,
  );
  return { ...a, id };
}

/** Varlık türü sonradan değişmez (işlemlerdeki miktarlar ona göre); açılış miktarı değişebilir. */
export type AccountEdit = Pick<Account, 'id' | 'name' | 'openingKurus' | 'statementDay' | 'dueDay' | 'openingUnitsMilli'>;

export async function updateAccount(db: SQLiteDatabase, a: AccountEdit): Promise<void> {
  await db.runAsync(
    'UPDATE accounts SET name = ?, amount_kurus = ?, statement_day = ?, due_day = ?, units_milli = CASE WHEN asset IS NULL THEN NULL ELSE ? END WHERE id = ?',
    a.name, a.openingKurus, a.statementDay, a.dueDay, a.openingUnitsMilli ?? 0, a.id,
  );
}

/** Hesabı ve ona dokunan bütün işlemleri (transferlerin iki ucu dahil) tek işlemde siler. */
export async function deleteAccount(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?', id, id);
    await db.runAsync('DELETE FROM recurring WHERE account_id = ?', id);
    await db.runAsync('UPDATE goals SET account_id = NULL WHERE account_id = ?', id);
    await db.runAsync('DELETE FROM accounts WHERE id = ?', id);
  });
}
