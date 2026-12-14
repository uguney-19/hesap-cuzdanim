import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as L from './ledger.ts';

const acc = [
  { id: 'b', type: 'banka' as const, openingKurus: 100_000_00 },
  { id: 'k', type: 'kart' as const, openingKurus: 50_000_00 },
  { id: 'n', type: 'nakit' as const, openingKurus: 1_000_00 },
];
const tx = (id: string, accountId: string, kind: L.TxKind, amountKurus: number, category: string, date: string, createdAt = date + 'T10:00:00Z') =>
  ({ id, accountId, kind, amountKurus, category, date, createdAt });
const txs = [
  tx('1', 'b', 'gelir', 59_500_00, 'maas', '2026-12-01'),
  tx('2', 'k', 'gider', 2_450_00, 'market', '2026-12-10'),
  tx('3', 'n', 'gider', 150_00, 'kafe', '2026-12-10', '2026-12-10T12:00:00Z'),
  tx('4', 'k', 'gider', 12_000_00, 'teknoloji', '2026-11-20'),
  tx('5', 'k', 'gelir', 1_000_00, 'iade', '2026-12-11'),
];

test('balances: bank and cash add flow, card tracks debt and available limit', () => {
  const b = L.balances(acc, txs);
  assert.equal(b.b.kurus, 159_500_00);
  assert.equal(b.n.kurus, 850_00);
  assert.equal(b.k.kurus, 13_450_00);
  assert.equal(b.k.availableKurus, 36_550_00);
});

test('net worth subtracts card debt', () => {
  assert.equal(L.netWorthKurus(acc, txs), 159_500_00 + 850_00 - 13_450_00);
  assert.equal(L.netWorthKurus(acc, []), 101_000_00);
});

test('month totals only count that month', () => {
  assert.deepEqual(L.monthTotals(txs, '2026-12'), { gelir: 60_500_00, gider: 2_600_00, net: 57_900_00 });
  assert.deepEqual(L.monthTotals(txs, '2026-11'), { gelir: 0, gider: 12_000_00, net: -12_000_00 });
});

test('recent categories: newest first, unique, padded with defaults', () => {
  assert.deepEqual(L.recentCategories(txs, 'gider', ['market', 'restoran', 'ulasim'], 4), ['kafe', 'market', 'teknoloji', 'restoran']);
  assert.deepEqual(L.recentCategories([], 'gelir', ['maas', 'ek'], 6), ['maas', 'ek']);
});

test('last used account', () => {
  assert.equal(L.lastUsedAccountId(txs, acc), 'k');
  assert.equal(L.lastUsedAccountId([], acc), 'b');
  assert.equal(L.lastUsedAccountId([], []), null);
  assert.equal(L.lastUsedAccountId(txs, acc, 'gider'), 'n');
  assert.equal(L.lastUsedAccountId(txs, acc, 'gelir'), 'k');
  // no history: income never defaults to a credit card
  assert.equal(L.lastUsedAccountId([], [acc[1], acc[2]], 'gelir'), 'n');
  assert.equal(L.lastUsedAccountId([], [acc[1]], 'gelir'), 'k');
  assert.equal(L.lastUsedAccountId([], [acc[1], acc[2]], 'gider'), 'k');
});

test('group by day, newest day and newest entry first', () => {
  const g = L.groupByDay(txs);
  assert.deepEqual(g.map((x) => x.date), ['2026-12-11', '2026-12-10', '2026-12-01', '2026-11-20']);
  assert.deepEqual(g[1].items.map((x) => x.id), ['3', '2']);
});

test('amount keypad', () => {
  let s = '';
  for (const k of ['0', '0', '1', '2', '5', '0', ',', '7', '5', '9', ',']) s = L.pressAmountKey(s, k);
  assert.equal(s, '1250,75');
  assert.equal(L.amountTextToKurus(s), 125075);
  assert.equal(L.displayAmountText(s), '1.250,75');
  assert.equal(L.pressAmountKey('', ','), '0,');
  assert.equal(L.amountTextToKurus('0,5'), 50);
  assert.equal(L.amountTextToKurus('12,'), 1200);
  assert.equal(L.pressAmountKey('123456789', '1'), '123456789');
  assert.equal(L.pressAmountKey('12,3', 'sil'), '12,');
  assert.equal(L.amountTextToKurus(''), 0);
});

test('dates and labels', () => {
  assert.equal(L.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(L.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(L.monthLabel('2026-12'), 'Aralık 2026');
  assert.equal(L.dayLabel('2026-12-14', '2026-12-14'), 'Bugün');
  assert.equal(L.dayLabel('2026-12-13', '2026-12-14'), 'Dün');
  assert.equal(L.dayLabel('2026-12-31', '2027-01-01'), 'Dün');
  assert.equal(L.dayLabel('2026-12-11', '2026-12-14'), '11 Aralık Cuma');
  assert.equal(L.localDate(new Date(2026, 0, 5)), '2026-01-05');
});
