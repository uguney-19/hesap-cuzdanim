import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as L from './ledger.ts';

const acc = [
  { id: 'b', type: 'banka' as const, openingKurus: 100_000_00 },
  { id: 'k', type: 'kart' as const, openingKurus: 50_000_00 },
  { id: 'n', type: 'nakit' as const, openingKurus: 1_000_00 },
];
const tx = (id: string, accountId: string, kind: L.TxKind, amountKurus: number, category: string, date: string, createdAt = date + 'T10:00:00Z') =>
  ({ id, accountId, toAccountId: null as string | null, kind, amountKurus, category, date, createdAt, installments: 1 });
const tr = (id: string, from: string, to: string, amountKurus: number, date: string) =>
  ({ id, accountId: from, toAccountId: to as string | null, kind: 'transfer' as L.TxKind, amountKurus, category: 'transfer', date, createdAt: date + 'T11:00:00Z', installments: 1 });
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

test('transfers move money between accounts and are not income or expense', () => {
  const all = [...txs, tr('6', 'b', 'k', 10_000_00, '2026-12-12'), tr('7', 'k', 'n', 500_00, '2026-12-12')];
  const b = L.balances(acc, all);
  // bank: 159.500 - 10.000 card payment
  assert.equal(b.b.kurus, 149_500_00);
  // card debt: 13.450 - 10.000 payment + 500 cash advance
  assert.equal(b.k.kurus, 3_950_00);
  assert.equal(b.k.availableKurus, 46_050_00);
  // cash: 1.000 - 150 + 500
  assert.equal(b.n.kurus, 1_350_00);
  // net worth unchanged by transfers
  assert.equal(L.netWorthKurus(acc, all), L.netWorthKurus(acc, txs));
  assert.deepEqual(L.monthTotals(all, '2026-12'), L.monthTotals(txs, '2026-12'));
  // transfers never count as last-used entry account or recent category
  assert.equal(L.lastUsedAccountId(all, acc), 'k');
  assert.ok(!L.recentCategories(all, 'gider', [], 6).includes('transfer'));
});

test('signedFor: amount as seen from one account', () => {
  const pay = tr('6', 'b', 'k', 10_000_00, '2026-12-12');
  assert.equal(L.signedFor(pay, 'b'), -10_000_00);
  assert.equal(L.signedFor(pay, 'k'), 10_000_00);
  assert.equal(L.signedFor(pay, 'n'), 0);
  assert.equal(L.signedFor(txs[1], 'k'), -2_450_00);
  assert.equal(L.signedFor(txs[0], 'b'), 59_500_00);
  assert.equal(L.signedFor(txs[0], 'k'), 0);
  assert.ok(L.touchesAccount(pay, 'k') && !L.touchesAccount(pay, 'n'));
});

test('transfer defaults: last pair, else non-card to card', () => {
  assert.deepEqual(L.transferDefaults([], acc), { from: 'b', to: 'k' });
  assert.deepEqual(L.transferDefaults([], [acc[0], acc[2]]), { from: 'b', to: 'n' });
  assert.deepEqual(L.transferDefaults([], [acc[0]]), { from: 'b', to: null });
  assert.deepEqual(L.transferDefaults([], []), { from: null, to: null });
  assert.deepEqual(L.transferDefaults([tr('6', 'k', 'n', 1, '2026-12-01')], acc), { from: 'k', to: 'n' });
});

test('calendar helpers', () => {
  // December 2026 starts on a Tuesday
  const g = L.monthGrid('2026-12');
  assert.deepEqual(g[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(g.length, 5);
  assert.equal(g[4][3], '2026-12-31');
  assert.equal(g[4][4], null);
  // February 2027 starts on a Monday: exactly 4 rows
  assert.equal(L.monthGrid('2027-02').length, 4);
  assert.equal(L.shiftDay('2026-12-01', -1), '2026-11-30');
  assert.equal(L.shiftDay('2026-12-31', 1), '2027-01-01');
  assert.equal(L.longDate('2026-12-14'), '14 Aralık 2026');
});

test('kurus to keypad text round-trips', () => {
  for (const k of [125050, 120000, 5, 99, 100, 123456789]) {
    assert.equal(L.amountTextToKurus(L.kurusToAmountText(k)), k);
  }
  assert.equal(L.kurusToAmountText(125050), '1250,5');
  assert.equal(L.kurusToAmountText(120000), '1200');
  assert.equal(L.kurusToAmountText(5), '0,05');
});

test('month locative suffixes', () => {
  const got = Array.from({ length: 12 }, (_, i) => L.monthLocative(`2027-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(got, ["Ocak'ta", "Şubat'ta", "Mart'ta", "Nisan'da", "Mayıs'ta", "Haziran'da", "Temmuz'da", "Ağustos'ta", "Eylül'de", "Ekim'de", "Kasım'da", "Aralık'ta"]);
});
