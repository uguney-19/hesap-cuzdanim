import { useMemo } from 'react';

import { categoryById } from '@/constants/categories';
import { goalProgress, goalSaved, goalsMonthlyNeed, type Goal, type GoalProgress } from '@/lib/goals';
import { balances, localDate } from '@/lib/ledger';
import { allowance, detectPayday, payPeriod, type Allowance, type PaydaySource, type PayPeriod } from '@/lib/plan';
import { useAppState } from '@/state/app-state';

export type GoalItem = { goal: Goal; progress: GoalProgress };

/** Maaş dönemi, günlük harcama hakkı ve hedeflerin ilerlemesi (ekranlar ortak kullanır). */
export function usePlan(today = localDate()): {
  payday: number | null;
  paydaySource: PaydaySource;
  period: PayPeriod;
  allowance: Allowance | null;
  goals: GoalItem[];
  goalsNeedKurus: number;
} {
  const { settings, recurring, transactions, periodPlan, goals, goalMoves, accounts, prices } = useAppState();
  return useMemo(() => {
    const pay = detectPayday(settings.payday, recurring, transactions, today);
    const period = payPeriod(pay.day, today, transactions);
    const a = allowance({ txs: transactions, rules: recurring, period, today, plan: periodPlan, label: (c) => categoryById(c).label });
    const linked = goals.some((g) => g.accountId);
    const bal = linked ? balances(accounts, transactions, prices) : {};
    const items = goals.map((goal) => {
      const acc = goal.accountId ? bal[goal.accountId] : undefined;
      return { goal, progress: goalProgress(goal, goalSaved(goal, goalMoves, acc ? acc.kurus : null), today) };
    });
    return {
      payday: pay.day,
      paydaySource: pay.source,
      period,
      allowance: a,
      goals: items,
      goalsNeedKurus: goalsMonthlyNeed(items),
    };
  }, [settings.payday, recurring, transactions, periodPlan, goals, goalMoves, accounts, prices, today]);
}
