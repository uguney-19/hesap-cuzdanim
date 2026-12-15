import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Category } from '@/constants/categories';
import type { EntryKind } from '@/lib/ledger';

type Row = { id: string; kind: EntryKind; label: string; icon: string; archived: number };

const fromRow = (r: Row): Category => ({ id: r.id, kind: r.kind, label: r.label, icon: r.icon, custom: true, archived: r.archived === 1 });

export async function listCategories(db: SQLiteDatabase): Promise<Category[]> {
  return (await db.getAllAsync<Row>('SELECT * FROM categories ORDER BY created_at')).map(fromRow);
}

export async function insertCategory(db: SQLiteDatabase, c: { kind: EntryKind; label: string; icon: string }): Promise<Category> {
  const id = `k-${Crypto.randomUUID()}`;
  await db.runAsync('INSERT INTO categories (id, kind, label, icon) VALUES (?, ?, ?, ?)', id, c.kind, c.label, c.icon);
  return { id, kind: c.kind, label: c.label, icon: c.icon, custom: true, archived: false };
}

export async function updateCategory(db: SQLiteDatabase, c: Category): Promise<void> {
  await db.runAsync('UPDATE categories SET label = ?, icon = ?, archived = ? WHERE id = ?', c.label, c.icon, c.archived ? 1 : 0, c.id);
}

/** Kullanılıyorsa (işlem, düzenli işlem, bütçe) silinmez, gizlenir; dönüş: silindi mi. */
export async function deleteOrArchiveCategory(db: SQLiteDatabase, id: string): Promise<'deleted' | 'archived'> {
  const used = await db.getFirstAsync<{ n: number }>(
    `SELECT (SELECT count(*) FROM transactions WHERE category = ?) + (SELECT count(*) FROM recurring WHERE category = ?)
          + (SELECT count(*) FROM budgets WHERE category = ?) AS n`,
    id,
    id,
    id,
  );
  if ((used?.n ?? 0) > 0) {
    await db.runAsync('UPDATE categories SET archived = 1 WHERE id = ?', id);
    return 'archived';
  }
  await db.runAsync('DELETE FROM categories WHERE id = ?', id);
  return 'deleted';
}
