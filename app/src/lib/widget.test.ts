import assert from 'node:assert/strict';
import test from 'node:test';

import type { LedgerTx } from './ledger.ts';
import type { RecurringRule } from './recurring.ts';
import { widgetData } from './widget.ts';

const tx = (id: string, accountId: string, kind: LedgerTx['kind'], amountKurus: number, date: string, category = 'market', installments = 1): LedgerTx =>
  ({ id, accountId, toAccountId: null, kind, amountKurus, category, date, createdAt: date + 'T10:00:00Z', installments });

const accounts = [
  { id: 'b', name: 'Maaş', type: 'banka' as const, openingKurus: 10_000_00, statementDay: null, dueDay: null },
  { id: 'k', name: 'Bonus Kart', type: 'kart' as const, openingKurus: 50_000_00, statementDay: 28, dueDay: 7 },
];
const rent: RecurringRule = { id: 'r', accountId: 'b', kind: 'gider', amountKurus: 22_000_00, category: 'kira', note: 'Ev kirası', day: 5, startDate: '2026-01-05', lastDate: '2026-12-05' };
const salary: RecurringRule = { ...rent, id: 's', kind: 'gelir', note: 'Maaş', day: 15 };
const txs = [
  tx('1', 'b', 'gelir', 60_000_00, '2026-12-15', 'maas'),
  tx('2', 'b', 'gider', 1_500_00, '2026-12-10'),
  tx('3', 'k', 'gider', 9_000_00, '2026-12-12', 'teknoloji', 3),
  tx('4', 'k', 'gider', 800_00, '2026-11-20'),
];
const base = { accounts, txs, recurring: [rent, salary], budgets: [{ category: 'teknoloji', limitKurus: 5_000_00 }], label: (r: RecurringRule) => r.note ?? r.category, today: '2026-12-18' };

test('widget data: month totals, budget, upcoming payments in date order', () => {
  const d = widgetData({ ...base, hidden: false, locked: false });
  assert.equal(d.state, 'hazir');
  if (d.state !== 'hazir') return;
  assert.equal(d.month, '2026-12');
  assert.equal(d.monthName, 'Aralık');
  assert.equal(d.spentKurus, 10_500_00); // işlem tarihindeki tam tutar
  assert.equal(d.incomeKurus, 60_000_00);
  assert.deepEqual(d.budget, { limitKurus: 5_000_00, spentKurus: 3_000_00 }); // taksitin bu ayki payı
  // Kasım ekstresi (800) 7 Aralık'ta ödendi sayılmaz ama tarihi geçti: açık dönemin borcu 7 Ocak'ta.
  assert.deepEqual(
    d.payments.map((p) => [p.date, p.title]),
    [['2027-01-05', 'Ev kirası'], ['2027-01-07', 'Bonus Kart']],
  );
  assert.ok(d.payments.every((p) => p.amountKurus > 0));
});

test('widget data: hidden amounts are never written', () => {
  const d = widgetData({ ...base, hidden: true, locked: false });
  if (d.state !== 'hazir') return assert.fail();
  assert.equal(d.spentKurus, null);
  assert.equal(d.incomeKurus, null);
  assert.equal(d.budget, null);
  assert.ok(d.payments.length > 0 && d.payments.every((p) => p.amountKurus === 0));
  assert.ok(!JSON.stringify(d).includes('1050000'));
});

test('widget data: locked behind Premium carries nothing', () => {
  assert.deepEqual(widgetData({ ...base, hidden: false, locked: true }), { v: 1, state: 'premium' });
});
