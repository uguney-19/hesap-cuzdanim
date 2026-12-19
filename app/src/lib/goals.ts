/**
 * Birikim hedefleri. Hedefe para iki yoldan gider: elle eklenen/çıkarılan tutarlar (hareketler) ya da
 * bağlanan bir hesabın bakiyesi (ör. "Ev peşinatı" → altın hesabı; altının değeri değiştikçe ilerleme de değişir).
 */
import { addMonths, daysBetween } from './card.ts';

export const GOAL_NAME_MAX = 40;
/** Ücretsiz sürümde aynı anda açık hedef sayısı. */
export const FREE_GOALS = 2;

export type Goal = {
  id: string;
  name: string;
  icon: string;
  targetKurus: number;
  /** Hedef tarih (yoksa aylık tutar hesaplanmaz). */
  dueDate: string | null;
  /** Bağlı hesap: ilerleme bu hesabın bakiyesidir, hareketler kullanılmaz. */
  accountId: string | null;
  doneAt: string | null;
  createdAt: string;
};

export type GoalMove = { id: string; goalId: string; amountKurus: number; date: string; createdAt: string };

export type GoalProgress = {
  savedKurus: number;
  remainingKurus: number;
  /** 0..1 */
  ratio: number;
  reached: boolean;
  /** Hedef tarihe kadar kalan ay (bu ay dahil, en az 1); tarih yoksa ya da geçtiyse null. */
  monthsLeft: number | null;
  /** Hedefe yetişmek için ayda ayrılması gereken. */
  monthlyKurus: number | null;
  overdue: boolean;
};

/** Bugünden `due`ye kaç ay (kısmi ay tam sayılır): 18 Ara → 15 Mar = 3. */
export function monthsUntil(today: string, due: string): number {
  if (due <= today) return 0;
  let n = 0;
  while (addMonths(today, n) < due && n < 1200) n++;
  return n;
}

export function goalSaved(goal: Goal, moves: GoalMove[], accountKurus?: number | null): number {
  if (goal.accountId && accountKurus != null) return Math.max(0, accountKurus);
  return moves.reduce((s, m) => (m.goalId === goal.id ? s + m.amountKurus : s), 0);
}

export function goalProgress(goal: Goal, savedKurus: number, today: string): GoalProgress {
  const remaining = Math.max(0, goal.targetKurus - savedKurus);
  const reached = remaining === 0;
  const months = goal.dueDate && !reached ? monthsUntil(today, goal.dueDate) : null;
  const monthsLeft = months && months > 0 ? months : null;
  return {
    savedKurus,
    remainingKurus: remaining,
    ratio: goal.targetKurus > 0 ? Math.min(1, Math.max(0, savedKurus / goal.targetKurus)) : 0,
    reached,
    monthsLeft,
    monthlyKurus: monthsLeft ? Math.ceil(remaining / monthsLeft) : null,
    overdue: !!goal.dueDate && !reached && goal.dueDate < today,
  };
}

/** Bu ay hedeflerin istediği toplam (tarihli, açık, elle beslenen hedefler; bağlı hesaplar da sayılır). */
export function goalsMonthlyNeed(items: { goal: Goal; progress: GoalProgress }[]): number {
  return items.reduce((s, { goal, progress }) => (goal.doneAt ? s : s + (progress.monthlyKurus ?? 0)), 0);
}

/**
 * Birikimi hedeflere dağıtma önerisi: önce aylık ihtiyaca göre orantılı, artanı tarihsiz hedeflere eşit.
 * Bağlı hesaplı hedefler dağıtıma girmez (para hesaba aktarılarak birikir).
 */
export function splitSaving(totalKurus: number, items: { goal: Goal; progress: GoalProgress }[]): Record<string, number> {
  const open = items.filter((i) => !i.goal.doneAt && !i.goal.accountId && !i.progress.reached);
  const out: Record<string, number> = {};
  if (totalKurus <= 0 || !open.length) return out;
  const need = open.reduce((s, i) => s + (i.progress.monthlyKurus ?? 0), 0);
  let left = totalKurus;
  if (need > 0) {
    const scale = Math.min(1, totalKurus / need);
    for (const i of open) {
      const k = Math.min(i.progress.remainingKurus, Math.floor((i.progress.monthlyKurus ?? 0) * scale));
      if (k > 0) out[i.goal.id] = k;
      left -= k;
    }
  }
  // Artan: kalanı olan hedeflere sırayla, eşit pay.
  for (let guard = 0; left > 0 && guard < 5; guard++) {
    const room = open.filter((i) => i.progress.remainingKurus - (out[i.goal.id] ?? 0) > 0);
    if (!room.length) break;
    const share = Math.floor(left / room.length);
    for (const [n, i] of room.entries()) {
      const want = n === room.length - 1 ? left : share;
      const k = Math.min(want, i.progress.remainingKurus - (out[i.goal.id] ?? 0));
      if (k > 0) {
        out[i.goal.id] = (out[i.goal.id] ?? 0) + k;
        left -= k;
      }
    }
  }
  return out;
}

/** "3 ay", "1 yıl 2 ay" */
export function monthsText(n: number): string {
  const y = Math.floor(n / 12);
  const m = n % 12;
  return [y ? `${y} yıl` : '', m ? `${m} ay` : ''].filter(Boolean).join(' ') || '0 ay';
}

export const daysToDue = (today: string, due: string) => daysBetween(today, due);
