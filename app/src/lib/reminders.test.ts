import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as N from './reminders.ts';

const tx = (id: string, kind: 'gider' | 'gelir' | 'transfer', amountKurus: number, category: string, date: string, accountId = 'k1') => ({
  id,
  accountId,
  toAccountId: kind === 'transfer' ? 'b' : null,
  kind,
  amountKurus,
  category,
  date,
  createdAt: date + 'T10:00:00Z',
  installments: 1,
});

// Kesim ayın 5'i, son ödeme 15'i. Bugün 10 Aralık: 5 Aralık ekstresi kesildi, son ödeme 15 Aralık.
const card = { id: 'k1', name: 'Bonus', openingKurus: 100_000_00, statementDay: 5, dueDay: 15 };
const txs = [tx('1', 'gider', 4_000_00, 'market', '2026-11-20'), tx('2', 'gider', 1_000_00, 'market', '2026-12-08')];
const base = { cards: [card], txs, prefs: N.DEFAULT_PREFS, hideAmounts: false, today: '2026-12-10', nowMinutes: 9 * 60 };

test('planReminders: payment 3 days before and on due day, with amounts', () => {
  const r = N.planReminders({ ...base, prefs: { ...N.DEFAULT_PREFS, daily: false, statement: false } });
  assert.deepEqual(
    r.map((x) => [x.date, x.hour, x.title]),
    [
      ['2026-12-12', 10, 'Kart ödemesi yaklaşıyor'],
      ['2026-12-15', 10, 'Bugün son ödeme günü'],
    ],
  );
  assert.equal(r[0].body, 'Bonus için son ödeme 3 gün sonra, 15 Aralık. Borç 4.000 ₺, asgari 800 ₺.');
});

test('planReminders: hidden amounts never appear in notification text', () => {
  const r = N.planReminders({ ...base, hideAmounts: true });
  for (const x of r) assert.ok(!/₺|\d\.\d{3}/.test(x.body), x.body);
  assert.equal(r.find((x) => x.id.startsWith('odeme-3'))!.body, 'Bonus için son ödeme 3 gün sonra, 15 Aralık.');
});

test('planReminders: paid statement drops payment reminders', () => {
  const paid = [...txs, tx('3', 'transfer', 4_000_00, 'transfer', '2026-12-09', 'banka')].map((t) => (t.id === '3' ? { ...t, toAccountId: 'k1' } : t));
  const r = N.planReminders({ ...base, txs: paid, prefs: { ...N.DEFAULT_PREFS, daily: false, statement: false } });
  // Açık dönem (1.000 ₺, 5 Ocak kesim → 15 Ocak) tahmini olarak hatırlatılır.
  assert.deepEqual(r.map((x) => x.date), ['2027-01-12', '2027-01-15']);
  assert.match(r[0].body, /Borç tahmini 1\.000 ₺/);
});

test('planReminders: statement day-before for next two statements, with period spend', () => {
  const r = N.planReminders({ ...base, prefs: { ...N.DEFAULT_PREFS, daily: false, payments: false } });
  // 4 Aralık geçti; 4 Ocak ve (bu ayın kesimi geçtiği için) yalnızca gelecekler.
  assert.deepEqual(r.map((x) => x.date), ['2027-01-04']);
  assert.equal(r[0].body, 'Bonus kartının hesap kesimi yarın. Bu dönemde şu ana kadar 1.000 ₺ harcandı.');
});

test('planReminders: daily reminder skips today if something was logged, and past hours', () => {
  const onlyDaily = { ...N.DEFAULT_PREFS, payments: false, statement: false };
  const r = N.planReminders({ ...base, prefs: onlyDaily });
  assert.equal(r[0].date, '2026-12-10');
  assert.equal(r.length, 14);
  const logged = N.planReminders({ ...base, prefs: onlyDaily, txs: [...txs, tx('9', 'gider', 100, 'market', '2026-12-10')] });
  assert.equal(logged[0].date, '2026-12-11');
  const late = N.planReminders({ ...base, prefs: onlyDaily, nowMinutes: 21 * 60 + 5 });
  assert.equal(late[0].date, '2026-12-11');
  assert.deepEqual(N.planReminders({ ...base, prefs: { payments: false, statement: false, daily: false, budget: true } }), []);
});

test('budgetAlerts: fires once when crossing 80% and when going over', () => {
  const label = () => 'Market';
  const budgets = [{ category: 'market', limitKurus: 5_000_00 }];
  const before = [tx('1', 'gider', 3_500_00, 'market', '2026-12-02')];
  const at85 = [...before, tx('2', 'gider', 750_00, 'market', '2026-12-03')];
  const a = N.budgetAlerts(budgets, before, at85, '2026-12', label, false);
  assert.equal(a.length, 1);
  assert.equal(a[0].body, "Market bütçesinin %85'i kullanıldı; ay sonuna 750 ₺ kaldı.");
  // Zaten %80'in üstündeyken yeni harcama: tekrar uyarma.
  const at90 = [...at85, tx('3', 'gider', 250_00, 'market', '2026-12-04')];
  assert.deepEqual(N.budgetAlerts(budgets, at85, at90, '2026-12', label, false), []);
  const over = [...at90, tx('4', 'gider', 1_000_00, 'market', '2026-12-05')];
  const b = N.budgetAlerts(budgets, at90, over, '2026-12', label, false);
  assert.equal(b[0].body, 'Market bu ay planın 500 ₺ üstüne çıktı. Diğer kategorilerden dengeleyebilirsin.');
  assert.equal(N.budgetAlerts(budgets, at90, over, '2026-12', label, true)[0].body, 'Market bu ay planın üstüne çıktı. Diğer kategorilerden dengeleyebilirsin.');
  // Doğrudan rahattan aşıma: yalnızca aşım uyarısı.
  assert.deepEqual(N.budgetAlerts(budgets, [], over, '2026-12', label, false).map((x) => x.state), ['asti']);
});

test('maaş günü hatırlatması: geçmiş saat planlanmaz, kapalıysa yok', () => {
  const base = { cards: [], txs: [], hideAmounts: true, today: '2026-12-15', paydays: ['2026-12-15', '2027-01-15'] };
  const on = N.planReminders({ ...base, prefs: { payments: false, statement: false, daily: false, budget: false, payday: true }, nowMinutes: 9 * 60 });
  assert.deepEqual(on.map((r) => r.id), ['maas-2026-12-15', 'maas-2027-01-15']);
  const late = N.planReminders({ ...base, prefs: { payments: false, statement: false, daily: false, budget: false, payday: true }, nowMinutes: 11 * 60 });
  assert.deepEqual(late.map((r) => r.id), ['maas-2027-01-15']);
  assert.equal(N.planReminders({ ...base, prefs: { payments: false, statement: false, daily: false, budget: false }, nowMinutes: 0 }).length, 0);
});
