import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from './budget.ts';

const tx = (id: string, kind: 'gider' | 'gelir' | 'transfer', amountKurus: number, category: string, date: string, installments = 1) => ({
  id,
  accountId: 'k',
  toAccountId: kind === 'transfer' ? 'b' : null,
  kind,
  amountKurus,
  category,
  date,
  createdAt: date + 'T10:00:00Z',
  installments,
});

const txs = [
  tx('1', 'gider', 5_840_00, 'market', '2026-12-03'),
  tx('2', 'gider', 980_00, 'abonelik', '2026-12-05'),
  tx('3', 'gider', 2_150_00, 'restoran', '2026-12-09'),
  tx('4', 'gelir', 59_500_00, 'maas', '2026-12-01'),
  tx('5', 'transfer', 10_000_00, 'transfer', '2026-12-02'),
  // 12 taksitli telefon: her ay 3.100 ₺
  tx('6', 'gider', 37_200_00, 'teknoloji', '2026-11-15', 12),
  tx('7', 'gider', 6_000_00, 'market', '2026-11-10'),
  tx('8', 'gider', 5_000_00, 'market', '2026-10-10'),
  tx('9', 'gider', 1_200_00, 'restoran', '2026-10-20'),
];

test('spentByCategory: only expenses, installments by monthly share', () => {
  assert.deepEqual(B.spentByCategory(txs, '2026-12'), { market: 5_840_00, abonelik: 980_00, restoran: 2_150_00, teknoloji: 3_100_00 });
  assert.deepEqual(B.spentByCategory(txs, '2026-11'), { teknoloji: 3_100_00, market: 6_000_00 });
  assert.deepEqual(B.spentByCategory(txs, '2027-10'), { teknoloji: 3_100_00 });
  assert.deepEqual(B.spentByCategory(txs, '2027-11'), {});
});

test('stateOf: gentle warning at 80%, over only above the limit', () => {
  assert.equal(B.stateOf(79_99, 100_00), 'rahat');
  assert.equal(B.stateOf(80_00, 100_00), 'yaklasti');
  assert.equal(B.stateOf(100_00, 100_00), 'yaklasti');
  assert.equal(B.stateOf(100_01, 100_00), 'asti');
});

test('suggestBudgets: average over months that have spending, rounded up to 100 TL', () => {
  // Önceki 3 ay: Kasım, Ekim, Eylül. Eylül boş, ortalama 2 aya bölünür.
  const s = B.suggestBudgets(txs, '2026-12');
  assert.deepEqual(s, [
    { category: 'market', limitKurus: 5_500_00 },
    { category: 'teknoloji', limitKurus: 1_600_00 },
    { category: 'restoran', limitKurus: 600_00 },
  ]);
  assert.deepEqual(B.suggestBudgets(txs, '2026-09'), []);
});

test('summarize: totals, unbudgeted spending, per-day allowance this month', () => {
  const budgets = [
    { category: 'market', limitKurus: 7_000_00 },
    { category: 'abonelik', limitKurus: 1_000_00 },
    { category: 'restoran', limitKurus: 3_000_00 },
  ];
  const s = B.summarize(budgets, txs, '2026-12', '2026-12-14');
  assert.equal(s.limitKurus, 11_000_00);
  assert.equal(s.spentKurus, 8_970_00);
  assert.equal(s.unbudgetedKurus, 3_100_00);
  assert.deepEqual(s.rows.map((r) => [r.category, r.state]), [
    ['abonelik', 'yaklasti'],
    ['market', 'yaklasti'],
    ['restoran', 'rahat'],
  ]);
  assert.equal(s.daysLeft, 18);
  assert.equal(s.perDayKurus, Math.floor(2_030_00 / 18));
  const past = B.summarize(budgets, txs, '2026-11', '2026-12-14');
  assert.equal(past.daysLeft, null);
  assert.equal(past.perDayKurus, null);
});

test('budgetInsight: calm wording, over first, then near, then on track', () => {
  const label = (c: string) => ({ market: 'Market', abonelik: 'Abonelikler', restoran: 'Restoran' })[c] ?? c;
  const near = B.summarize([{ category: 'abonelik', limitKurus: 1_000_00 }, { category: 'restoran', limitKurus: 3_000_00 }], txs, '2026-12', '2026-12-14');
  assert.equal(B.budgetInsight(near, label), "Abonelikler bütçesinin %98'i kullanıldı; ay sonuna 20 ₺ kaldı.");
  const over = B.summarize([{ category: 'market', limitKurus: 5_000_00 }, { category: 'restoran', limitKurus: 3_000_00 }], txs, '2026-12', '2026-12-14');
  assert.equal(B.budgetInsight(over, label), 'Market planın 840 ₺ üstünde. Diğer kategorilerde 850 ₺ pay var; oradan dengeleyebilirsin.');
  const ok = B.summarize([{ category: 'restoran', limitKurus: 3_000_00 }], txs, '2026-12', '2026-12-14');
  assert.equal(B.budgetInsight(ok, label), 'Plan yolunda. Ay sonuna kadar günde 47,22 ₺ harcayabilirsin.');
});

test('formatKurus: Turkish format, decimals only when needed', () => {
  assert.equal(B.formatKurus(1_234_500_00), '1.234.500 ₺');
  assert.equal(B.formatKurus(47_22), '47,22 ₺');
  assert.equal(B.formatKurus(-840_00), '−840 ₺');
});

test('percentAccusative: suffix follows how the number is read', () => {
  const cases: [number, string][] = [[98, "%98'i"], [90, "%90'ı"], [83, "%83'ü"], [86, "%86'sı"], [100, "%100'ü"], [80, "%80'i"], [85, "%85'i"], [99, "%99'u"], [120, "%120'si"], [40, "%40'ı"], [0, "%0'ı"], [1000, "%1000'i"]];
  for (const [n, want] of cases) assert.equal(B.percentAccusative(n), want);
});
