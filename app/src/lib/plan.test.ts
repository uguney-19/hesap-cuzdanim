import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowance, detectPayday, payPeriod, paydayDue, savingOptions } from './plan.ts';
import { goalProgress, monthsUntil, splitSaving, type Goal } from './goals.ts';
import type { LedgerTx } from './ledger.ts';
import type { RecurringRule } from './recurring.ts';

let n = 0;
const tx = (p: Partial<LedgerTx>): LedgerTx => ({
  id: `t${++n}`,
  accountId: 'banka',
  toAccountId: null,
  kind: 'gider',
  amountKurus: 0,
  category: 'market',
  date: '2026-12-01',
  createdAt: '2026-12-01T10:00:00Z',
  installments: 1,
  ...p,
});
const rule = (p: Partial<RecurringRule>): RecurringRule => ({
  id: `r${++n}`,
  accountId: 'banka',
  kind: 'gider',
  amountKurus: 0,
  category: 'kira',
  note: null,
  day: 1,
  startDate: '2026-01-01',
  lastDate: null,
  ...p,
});

test('maaş günü: ayar, düzenli maaş, geçmiş', () => {
  assert.deepEqual(detectPayday(10, [], [], '2026-12-18'), { day: 10, source: 'ayar' });
  const rules = [rule({ kind: 'gelir', category: 'maas', amountKurus: 68_500_00, day: 15 }), rule({ kind: 'gelir', category: 'kira-geliri', amountKurus: 90_000_00, day: 3 })];
  assert.deepEqual(detectPayday(0, rules, [], '2026-12-18'), { day: 15, source: 'tekrar' });
  const txs = ['2026-09-07', '2026-10-07', '2026-11-06', '2026-12-07'].map((date) => tx({ kind: 'gelir', category: 'maas', date, amountKurus: 1 }));
  assert.deepEqual(detectPayday(0, [], txs, '2026-12-18'), { day: 7, source: 'gecmis' });
  assert.deepEqual(detectPayday(0, [], [], '2026-12-18'), { day: null, source: 'yok' });
});

test('dönem: maaş gününden bir sonrakine, kısa ay ve erken maaş', () => {
  assert.deepEqual(payPeriod(15, '2026-12-18'), { start: '2026-12-15', end: '2027-01-14', next: '2027-01-15', payday: 15 });
  assert.deepEqual(payPeriod(15, '2026-12-10'), { start: '2026-11-15', end: '2026-12-14', next: '2026-12-15', payday: 15 });
  assert.deepEqual(payPeriod(31, '2027-02-28'), { start: '2027-02-28', end: '2027-03-30', next: '2027-03-31', payday: 31 });
  assert.deepEqual(payPeriod(null, '2026-12-18'), { start: '2026-12-01', end: '2026-12-31', next: '2027-01-01', payday: null });
  // Maaş cuma 12'sinde yattı: dönem 12'sinde başlar.
  const early = [tx({ kind: 'gelir', category: 'maas', date: '2026-12-12', amountKurus: 1 })];
  assert.equal(payPeriod(15, '2026-12-13', early).start, '2026-12-12');
  assert.equal(payPeriod(15, '2026-12-13', early).next, '2027-01-15');
  assert.equal(payPeriod(15, '2026-12-20', early).start, '2026-12-12');
  // Bir hafta önce yatan maaş erken sayılmaz.
  assert.equal(payPeriod(15, '2026-12-13', [tx({ kind: 'gelir', category: 'maas', date: '2026-12-08' })]).start, '2026-11-15');
});

test('harcama hakkı: gelir, sabitler, taksit, birikim ve günlük hak', () => {
  const today = '2026-12-18';
  const period = payPeriod(15, today);
  const rules = [
    rule({ kind: 'gelir', category: 'maas', amountKurus: 68_500_00, day: 15, lastDate: '2026-12-15' }),
    rule({ category: 'kira', amountKurus: 22_000_00, day: 5, lastDate: '2026-12-05' }),
    rule({ category: 'abonelik', amountKurus: 229_99, day: 3, lastDate: '2026-12-03', note: 'Netflix' }),
    rule({ category: 'abonelik', amountKurus: 59_99, day: 21, lastDate: '2026-11-21', note: 'Spotify' }),
  ];
  const txs = [
    tx({ kind: 'gelir', category: 'maas', amountKurus: 68_500_00, date: '2026-12-15' }),
    // Önceki dönem: kira (dönem dışı) ve 12 taksitli telefon (bu döneme 1 taksit düşer: 20 Aralık).
    tx({ category: 'kira', amountKurus: 22_000_00, date: '2026-12-05' }),
    tx({ accountId: 'kart', category: 'elektronik', amountKurus: 54_999_00, installments: 12, date: '2026-09-20' }),
    // Bu dönem: market 1.500 (16'sı), kafe 300 (bugün), 3 taksitli 3.000 (bu döneme 1.000).
    tx({ category: 'market', amountKurus: 1_500_00, date: '2026-12-16' }),
    tx({ category: 'kafe', amountKurus: 300_00, date: today }),
    tx({ accountId: 'kart', category: 'giyim', amountKurus: 3_000_00, installments: 3, date: '2026-12-17' }),
    // Transfer sayılmaz.
    tx({ kind: 'transfer', toAccountId: 'kart', category: 'transfer', amountKurus: 10_000_00, date: '2026-12-16' }),
  ];
  const a = allowance({ txs, rules, period, today, plan: { start: '2026-12-15', savingKurus: 10_000_00, savedAt: today } })!;
  assert.equal(a.incomeKurus, 68_500_00);
  assert.equal(a.incomeEstimated, false);
  // Sabit: kira 5 Ocak, Netflix 3 Ocak, Spotify 21 Aralık, telefon taksiti 20 Aralık.
  assert.deepEqual(a.fixed.map((f) => [f.date, f.kurus]), [['2026-12-20', 4583_25], ['2026-12-21', 59_99], ['2027-01-03', 229_99], ['2027-01-05', 22_000_00]]);
  assert.equal(a.fixed[0].kind, 'taksit');
  assert.equal(a.spentKurus, 1_500_00 + 300_00 + 1_000_00);
  assert.equal(a.spentTodayKurus, 300_00);
  assert.equal(a.savingKurus, 10_000_00);
  const left = 68_500_00 - (4583_25 + 59_99 + 229_99 + 22_000_00) - 10_000_00 - 2_800_00;
  assert.equal(a.leftKurus, left);
  assert.equal(a.daysLeft, 28); // 18 Ara – 14 Oca
  assert.equal(a.dailyKurus, Math.floor((left + 300_00) / 28));
  assert.equal(a.todayLeftKurus, a.dailyKurus - 300_00);
  assert.equal(paydayDue(a, today), false); // plan kaydedildi
  const b = allowance({ txs, rules, period, today, plan: null })!;
  assert.equal(b.planned, false);
  assert.equal(paydayDue(b, today), true);
  assert.equal(paydayDue(b, '2026-12-21'), false);
});

test('harcama hakkı: düzenli işlemden oluşan gider iki kez sayılmaz, gelmemiş maaş beklenir', () => {
  const today = '2026-12-10';
  const period = payPeriod(15, today);
  const rules = [
    rule({ kind: 'gelir', category: 'maas', amountKurus: 50_000_00, day: 15, lastDate: '2026-11-15' }),
    rule({ category: 'kira', amountKurus: 20_000_00, day: 5, lastDate: '2026-12-05' }),
  ];
  const txs = [
    tx({ kind: 'gelir', category: 'maas', amountKurus: 50_000_00, date: '2026-11-15' }),
    tx({ category: 'kira', amountKurus: 20_000_00, date: '2026-12-05' }),
    tx({ category: 'market', amountKurus: 5_000_00, date: '2026-12-01' }),
  ];
  const a = allowance({ txs, rules, period, today, plan: null })!;
  assert.equal(a.incomeKurus, 50_000_00);
  assert.equal(a.fixedKurus, 20_000_00);
  assert.equal(a.fixed[0].done, true);
  assert.equal(a.spentKurus, 5_000_00);
  assert.equal(a.daysLeft, 5);
  // Maaş henüz yatmamış bir dönemde gelir, düzenli maaştan beklenir.
  const d = allowance({ txs: [], rules: [rules[0]], period: { start: '2026-12-15', end: '2027-01-14', next: '2027-01-15', payday: 15 }, today: '2026-12-14', plan: null })!;
  assert.equal(d.expectedKurus, 50_000_00);
});

test('harcama hakkı: gelir yoksa son üç ayın ortalaması, o da yoksa null', () => {
  const today = '2026-12-18';
  const period = payPeriod(null, today);
  const txs = [tx({ kind: 'gelir', category: 'diger', amountKurus: 30_000_00, date: '2026-10-10' }), tx({ kind: 'gelir', category: 'diger', amountKurus: 40_000_00, date: '2026-11-10' })];
  const a = allowance({ txs, rules: [], period, today, plan: null })!;
  assert.equal(a.incomeEstimated, true);
  assert.equal(a.incomeKurus, 35_000_00);
  assert.equal(a.daysLeft, 14);
  assert.equal(allowance({ txs: [], rules: [], period, today, plan: null }), null);
});

test('birikim önerileri 100 ₺’ye yuvarlanır', () => {
  assert.deepEqual(savingOptions(68_500_00, 0).map((o) => o.kurus), [0, 6_900_00, 13_700_00]);
  assert.equal(savingOptions(68_500_00, 4_150_00)[3].kurus, 4_200_00);
});

const goal = (p: Partial<Goal>): Goal => ({ id: `g${++n}`, name: 'Tatil', icon: 'tatil', targetKurus: 60_000_00, dueDate: null, accountId: null, doneAt: null, createdAt: '2026-12-01', ...p });

test('hedefler: kalan ay, aylık tutar, dağıtım', () => {
  assert.equal(monthsUntil('2026-12-18', '2027-03-15'), 3);
  assert.equal(monthsUntil('2026-12-18', '2027-12-18'), 12);
  assert.equal(monthsUntil('2026-12-18', '2026-12-01'), 0);
  const g1 = goal({ dueDate: '2027-06-18' });
  const p1 = goalProgress(g1, 15_000_00, '2026-12-18');
  assert.equal(p1.remainingKurus, 45_000_00);
  assert.equal(p1.monthsLeft, 6);
  assert.equal(p1.monthlyKurus, 7_500_00);
  assert.equal(p1.ratio, 0.25);
  const late = goalProgress(goal({ dueDate: '2026-11-01' }), 0, '2026-12-18');
  assert.equal(late.overdue, true);
  assert.equal(late.monthlyKurus, null);
  assert.equal(goalProgress(g1, 70_000_00, '2026-12-18').reached, true);
  const g2 = goal({ targetKurus: 10_000_00 });
  const items = [{ goal: g1, progress: p1 }, { goal: g2, progress: goalProgress(g2, 0, '2026-12-18') }];
  // 10.000: önce 7.500 tarihli hedefe, artan 2.500 ikisine eşit.
  assert.deepEqual(splitSaving(10_000_00, items), { [g1.id]: 7_500_00 + 1_250_00, [g2.id]: 1_250_00 });
  // Yetmezse tarihli hedef orantılı alır.
  assert.deepEqual(splitSaving(5_000_00, items), { [g1.id]: 5_000_00 });
  assert.deepEqual(splitSaving(0, items), {});
});
