import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { LedgerTx, TxKind } from '@/lib/ledger';

export type Transaction = LedgerTx & {
  note: string | null;
  /** Karekoddan eklenen işlemde satıcının VKN/TCKN'si. */
  sellerId?: string | null;
  /** Karekoddan eklenen işlemde belgenin ETTN'si (aynı fatura iki kez eklenmesin). */
  docId?: string | null;
  /** Fiş görüntüsü kayıtlı mı (görüntünün kendisi ayrı tabloda, gerektiğinde okunur). */
  hasPhoto?: boolean;
};

type Row = { id: string; account_id: string; to_account_id: string | null; kind: TxKind; amount_kurus: number; category: string; note: string | null; date: string; created_at: string; installments: number; paid_installments: number; seller_id: string | null; doc_id: string | null; units_milli?: number | null; has_photo?: number };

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
  installments: r.installments ?? 1,
  paidInstallments: r.paid_installments ?? 0,
  sellerId: r.seller_id ?? null,
  docId: r.doc_id ?? null,
  unitsMilli: r.units_milli ?? null,
  hasPhoto: !!r.has_photo,
});

export async function listTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const rows = await db.getAllAsync<Row>(`SELECT t.*, EXISTS (SELECT 1 FROM receipt_photos p WHERE p.tx_id = t.id) AS has_photo
     FROM transactions t ORDER BY t.date DESC, t.created_at DESC`);
  return rows.map(fromRow);
}

export async function insertTransaction(
  db: SQLiteDatabase,
  t: Omit<Transaction, 'id' | 'createdAt'>,
): Promise<Transaction> {
  const id = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO transactions (id, account_id, to_account_id, kind, amount_kurus, category, note, date, created_at, installments, paid_installments, seller_id, doc_id, units_milli) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, t.accountId, t.toAccountId, t.kind, t.amountKurus, t.category, t.note, t.date, createdAt, t.installments, t.paidInstallments ?? 0, t.sellerId ?? null, t.docId ?? null, t.unitsMilli || null,
  );
  return { ...t, id, createdAt };
}

export async function updateTransaction(db: SQLiteDatabase, t: Transaction): Promise<void> {
  await db.runAsync(
    'UPDATE transactions SET account_id = ?, to_account_id = ?, kind = ?, amount_kurus = ?, category = ?, note = ?, date = ?, installments = ?, paid_installments = ?, seller_id = ?, doc_id = ?, units_milli = ? WHERE id = ?',
    t.accountId, t.toAccountId, t.kind, t.amountKurus, t.category, t.note, t.date, t.installments, t.paidInstallments ?? 0, t.sellerId ?? null, t.docId ?? null, t.unitsMilli || null, t.id,
  );
}

export async function deleteTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}
