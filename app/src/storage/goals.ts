import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Goal, GoalMove } from '@/lib/goals';

export type { Goal, GoalMove } from '@/lib/goals';

type GoalRow = {
  id: string;
  name: string;
  icon: string;
  target_kurus: number;
  due_date: string | null;
  account_id: string | null;
  done_at: string | null;
  created_at: string;
};
type MoveRow = { id: string; goal_id: string; amount_kurus: number; date: string; created_at: string };

const goalFrom = (r: GoalRow): Goal => ({
  id: r.id,
  name: r.name,
  icon: r.icon,
  targetKurus: r.target_kurus,
  dueDate: r.due_date,
  accountId: r.account_id,
  doneAt: r.done_at,
  createdAt: r.created_at,
});
const moveFrom = (r: MoveRow): GoalMove => ({ id: r.id, goalId: r.goal_id, amountKurus: r.amount_kurus, date: r.date, createdAt: r.created_at });

export async function listGoals(db: SQLiteDatabase): Promise<Goal[]> {
  return (await db.getAllAsync<GoalRow>('SELECT * FROM goals ORDER BY done_at IS NOT NULL, created_at')).map(goalFrom);
}

export async function listGoalMoves(db: SQLiteDatabase): Promise<GoalMove[]> {
  return (await db.getAllAsync<MoveRow>('SELECT * FROM goal_moves ORDER BY date DESC, created_at DESC')).map(moveFrom);
}

export type GoalInput = Pick<Goal, 'name' | 'icon' | 'targetKurus' | 'dueDate' | 'accountId'>;

export async function insertGoal(db: SQLiteDatabase, g: GoalInput): Promise<Goal> {
  const id = Crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO goals (id, name, icon, target_kurus, due_date, account_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    id, g.name, g.icon, g.targetKurus, g.dueDate, g.accountId, createdAt,
  );
  return { ...g, id, doneAt: null, createdAt };
}

export async function updateGoal(db: SQLiteDatabase, g: Goal): Promise<void> {
  await db.runAsync(
    'UPDATE goals SET name = ?, icon = ?, target_kurus = ?, due_date = ?, account_id = ?, done_at = ? WHERE id = ?',
    g.name, g.icon, g.targetKurus, g.dueDate, g.accountId, g.doneAt, g.id,
  );
}

export async function deleteGoal(db: SQLiteDatabase, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM goal_moves WHERE goal_id = ?', id);
    await db.runAsync('DELETE FROM goals WHERE id = ?', id);
  });
}

/** Birden çok hedefe tek işlemde para ekler/çıkarır (maaş günü dağıtımı). */
export async function insertGoalMoves(db: SQLiteDatabase, moves: { goalId: string; amountKurus: number; date: string }[]): Promise<GoalMove[]> {
  const out: GoalMove[] = [];
  await db.withTransactionAsync(async () => {
    for (const m of moves) {
      if (m.amountKurus === 0) continue;
      const id = Crypto.randomUUID();
      const createdAt = new Date().toISOString();
      await db.runAsync('INSERT INTO goal_moves (id, goal_id, amount_kurus, date, created_at) VALUES (?, ?, ?, ?, ?)', id, m.goalId, m.amountKurus, m.date, createdAt);
      out.push({ ...m, id, createdAt });
    }
  });
  return out;
}

export async function deleteGoalMove(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM goal_moves WHERE id = ?', id);
}
