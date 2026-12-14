import type { SQLiteDatabase } from 'expo-sqlite';

import type { Budget } from '@/lib/budget';

export type { Budget } from '@/lib/budget';

export async function listBudgets(db: SQLiteDatabase): Promise<Budget[]> {
  const rows = await db.getAllAsync<{ category: string; limit_kurus: number }>('SELECT category, limit_kurus FROM budgets');
  return rows.map((r) => ({ category: r.category, limitKurus: r.limit_kurus }));
}

/** Bütçenin tamamını tek işlemde değiştirir: listede olmayan kategorinin bütçesi kalkar. */
export async function replaceBudgets(db: SQLiteDatabase, budgets: Budget[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM budgets');
    for (const b of budgets) {
      if (b.limitKurus > 0) await db.runAsync('INSERT INTO budgets (category, limit_kurus) VALUES (?, ?)', b.category, b.limitKurus);
    }
  });
}
