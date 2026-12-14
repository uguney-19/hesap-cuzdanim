import assert from 'node:assert/strict';
import test from 'node:test';

import * as C from './card.ts';
import type { LedgerTx } from './ledger.ts';

const tx = (id: string, accountId: string, kind: LedgerTx['kind'], amountKurus: number, date: string, toAccountId: string | null = null): LedgerTx =>
  ({ id, accountId, toAccountId, kind, amountKurus, category: kind === 'transfer' ? 'transfer' : 'x', date, createdAt: date + 'T10:00:00Z' });

const card: C.CardInfo = { id: 'k', openingKurus: 50_000_00, statementDay: 28, dueDay: 7 };

test('dates clamp to month length and roll over years', () => {
  assert.equal(C.dateInMonth(2027, 2, 31), '2027-02-28');
  assert.equal(C.dateInMonth(2026, 13, 5), '2027-01-05');
  assert.equal(C.dateInMonth(2027, 0, 31), '2026-12-31');
  assert.equal(C.daysBetween('2026-12-14', '2027-01-07'), 24);
});

test('statement and due dates', () => {
  assert.equal(C.statementCovering(28, '2026-12-14'), '2026-12-28');
  assert.equal(C.statementCovering(28, '2026-12-28'), '2026-12-28'); // kesim günü o ekstreye girer
  assert.equal(C.statementCovering(28, '2026-12-29'), '2027-01-28');
  assert.equal(C.lastClosedStatement(28, '2026-12-14'), '2026-11-28');
  assert.equal(C.lastClosedStatement(28, '2026-12-28'), '2026-11-28');
  assert.equal(C.lastClosedStatement(28, '2026-12-29'), '2026-12-28');
  assert.equal(C.dueDateFor('2026-11-28', 7), '2026-12-07');
  assert.equal(C.dueDateFor('2026-12-05', 15), '2026-12-15');
  assert.equal(C.statementCovering(31, '2027-02-10'), '2027-02-28');
});

test('minimum payment tiers by limit', () => {
  assert.equal(C.minPaymentKurus(10_000_00, 50_000_00), 2_000_00);
  assert.equal(C.minPaymentKurus(10_000_00, 100_000_00), 2_000_00);
  assert.equal(C.minPaymentKurus(10_000_00, 150_000_00), 3_000_00);
  assert.equal(C.minPaymentKurus(10_000_00, 250_000_00), 4_000_00);
});

test('closed statement not yet due: remaining after partial payment', () => {
  const txs = [
    tx('1', 'k', 'gider', 3_000_00, '2026-11-20'), // in Nov 28 statement
    tx('2', 'k', 'gider', 500_00, '2026-12-01'), // next period
    tx('3', 'b', 'transfer', 1_000_00, '2026-12-03', 'k'), // partial payment
  ];
  const c = C.cardCycle(card, txs, '2026-12-05')!;
  assert.equal(c.lastStatement, '2026-11-28');
  assert.deepEqual(
    { ...c.upcoming },
    { statement: '2026-11-28', dueDate: '2026-12-07', amountKurus: 2_000_00, final: true, minKurus: 400_00 },
  );
  assert.equal(c.periodSpendKurus, 500_00);
});

test('statement paid or overdue: next statement is estimated', () => {
  const txs = [tx('1', 'k', 'gider', 3_000_00, '2026-11-20'), tx('2', 'b', 'transfer', 3_000_00, '2026-12-03', 'k'), tx('3', 'k', 'gider', 800_00, '2026-12-10')];
  const c = C.cardCycle(card, txs, '2026-12-14')!;
  assert.equal(c.upcoming.final, false);
  assert.equal(c.upcoming.statement, '2026-12-28');
  assert.equal(c.upcoming.dueDate, '2027-01-07');
  assert.equal(c.upcoming.amountKurus, 800_00);
  // no settings → no cycle
  assert.equal(C.cardCycle({ ...card, statementDay: null }, txs, '2026-12-14'), null);
});

test('best card today: longest interest-free period', () => {
  const cards: C.CardInfo[] = [
    { id: 'a', openingKurus: 1, statementDay: 15, dueDay: 25 }, // today 14 → statement 15 Dec, due 25 Dec: 11 days
    { id: 'b', openingKurus: 1, statementDay: 13, dueDay: 23 }, // statement 13 Jan, due 23 Jan: 40 days
    { id: 'c', openingKurus: 1, statementDay: null, dueDay: null },
  ];
  assert.deepEqual(C.bestCardToday(cards, '2026-12-14'), { id: 'b', dueDate: '2027-01-23', days: 40 });
  assert.equal(C.bestCardToday([cards[2]], '2026-12-14'), null);
});

test('card events for a month', () => {
  const txs = [tx('1', 'k', 'gider', 3_000_00, '2026-11-20')];
  const ev = C.cardEvents([card], txs, '2026-12', '2026-12-05');
  assert.deepEqual(ev.map((e) => [e.date, e.kind, e.amountKurus, e.final]), [
    ['2026-12-07', 'son-odeme', 3_000_00, true],
    ['2026-12-28', 'kesim', null, false],
  ]);
  const jan = C.cardEvents([card], txs, '2027-01', '2026-12-05');
  assert.deepEqual(jan.map((e) => [e.date, e.kind, e.amountKurus]), [
    ['2027-01-07', 'son-odeme', null],
    ['2027-01-28', 'kesim', null],
  ]);
});
