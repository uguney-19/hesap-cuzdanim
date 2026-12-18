import assert from 'node:assert/strict';
import test from 'node:test';

import * as C from './card.ts';
import { balances, paidKurus, type LedgerTx } from './ledger.ts';

const tx = (id: string, accountId: string, kind: LedgerTx['kind'], amountKurus: number, date: string, toAccountId: string | null = null): LedgerTx =>
  ({ id, accountId, toAccountId, kind, amountKurus, category: kind === 'transfer' ? 'transfer' : 'x', date, createdAt: date + 'T10:00:00Z', installments: 1 });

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

const inst = (id: string, accountId: string, amountKurus: number, date: string, n: number): LedgerTx => ({ ...tx(id, accountId, 'gider', amountKurus, date), installments: n });

test('installment postings split monthly, remainder on the first', () => {
  const ps = C.postings(inst('i', 'k', 12_500_00, '2027-01-31', 12));
  assert.equal(ps.length, 12);
  assert.equal(ps.reduce((s, p) => s + p.amountKurus, 0), 12_500_00);
  assert.equal(ps[0].amountKurus, 1_041_74);
  assert.equal(ps[1].amountKurus, 1_041_66);
  assert.deepEqual(ps.slice(0, 3).map((p) => p.date), ['2027-01-31', '2027-02-28', '2027-03-31']);
});

test('installments: statement holds one share, limit holds the whole', () => {
  const txs = [inst('i', 'k', 12_000_00, '2026-11-20', 12)];
  // Nov 28 statement only includes the first 1.000
  const c = C.cardCycle(card, txs, '2026-12-05')!;
  assert.equal(c.upcoming.amountKurus, 1_000_00);
  assert.equal(c.upcoming.minKurus, 200_00);
  // next statement (Dec 28) estimate: first + second share
  const c2 = C.cardCycle(card, [...txs, tx('p', 'b', 'transfer', 1_000_00, '2026-12-06', 'k')], '2026-12-14')!;
  assert.equal(c2.upcoming.statement, '2026-12-28');
  assert.equal(c2.upcoming.amountKurus, 1_000_00);
  assert.equal(C.futureInstallmentsKurus(card, txs, '2026-12-14'), 10_000_00);
});

test('installment load by payment month and active list', () => {
  const txs = [inst('i', 'k', 6_000_00, '2026-11-20', 6), inst('j', 'w', 3_000_00, '2026-12-12', 3), tx('x', 'k', 'gider', 999_00, '2026-12-01')];
  const cards: C.CardInfo[] = [card, { id: 'w', openingKurus: 1, statementDay: null, dueDay: null }];
  const load = C.installmentLoad(cards, txs, '2026-12-14', 12);
  assert.equal(load[0].month, '2026-12');
  // k: Nov 20 share is in Nov 28 statement, paid Dec 7 → December; w has no days → by posting month
  assert.deepEqual(load.slice(0, 7).map((m) => m.totalKurus), [2_000_00, 2_000_00, 2_000_00, 1_000_00, 1_000_00, 1_000_00, 0]);
  assert.deepEqual(load[1].byCard, { k: 1_000_00, w: 1_000_00 });
  const act = C.activeInstallments(cards, txs, '2026-12-14');
  assert.deepEqual(act.map((a) => [a.txId, a.posted, a.total, a.remainingKurus]), [['i', 1, 6, 5_000_00], ['j', 1, 3, 2_000_00]]);
});

test('back-dated purchase: installments past their due date count as paid', () => {
  const t: LedgerTx = { ...tx('g', 'k', 'gider', 12_000_00, '2026-06-10'), installments: 12 };
  // 06-10 → 28 Haz kesim → 7 Tem son ödeme … 11-10 → 7 Ara (geçti); 12-10 → 7 Oca 2027 (gelmedi).
  assert.equal(C.overdueInstallments(card, t.date, 12, '2026-12-14'), 6);
  assert.equal(C.overdueInstallments(card, t.date, 12, '2026-12-07'), 5); // son ödeme günü henüz geçmedi
  assert.equal(C.overdueInstallments(card, '2026-12-10', 1, '2026-12-14'), 0);

  const accounts = [{ id: 'k', type: 'kart' as const, openingKurus: card.openingKurus }];
  assert.equal(balances(accounts, [t]).k.kurus, 12_000_00); // eski davranış: hepsi borçta
  const paid = { ...t, paidInstallments: 6 };
  assert.equal(balances(accounts, [paid]).k.kurus, 6_000_00);
  assert.equal(balances(accounts, [paid]).k.availableKurus, 44_000_00);

  // Ekstre: geçmiş taksitler ödenmiş; sıradaki ödeme yalnız Aralık taksiti.
  const cyc = C.cardCycle(card, [paid], '2026-12-14')!;
  assert.deepEqual([cyc.upcoming.statement, cyc.upcoming.dueDate, cyc.upcoming.amountKurus], ['2026-12-28', '2027-01-07', 1_000_00]);
  assert.equal(C.cardCycle(card, [t], '2026-12-14')!.upcoming.amountKurus, 7_000_00);

  // Kesilmiş, son ödemesi gelmemiş ekstre: o ayın taksiti hâlâ ödenecek.
  const early = { ...t, paidInstallments: 5 };
  const c2 = C.cardCycle(card, [early], '2026-12-03')!;
  assert.deepEqual([c2.upcoming.statement, c2.upcoming.amountKurus, c2.upcoming.final], ['2026-11-28', 1_000_00, true]);

  // Taksit listesi ve gelecek yük değişmez.
  assert.equal(C.futureInstallmentsKurus(card, [paid], '2026-12-14'), 5_000_00);
});

test('paid share keeps the remainder on the first installment; cards without days use month end', () => {
  const t: LedgerTx = { ...tx('g', 'k', 'gider', 12_500_00, '2026-06-10'), installments: 12 };
  assert.equal(paidKurus({ ...t, paidInstallments: 1 }), 1_041_74);
  assert.equal(paidKurus({ ...t, paidInstallments: 12 }), 12_500_00);
  assert.equal(paidKurus({ ...t, paidInstallments: 99 }), 12_500_00);
  assert.equal(paidKurus({ ...t, kind: 'gelir', paidInstallments: 3 }), 0);
  const plain = { statementDay: null, dueDay: null };
  assert.equal(C.payDateFor(plain, '2026-11-15'), '2026-11-30');
  assert.equal(C.overdueInstallments(plain, '2026-10-15', 3, '2026-12-14'), 2);
  assert.equal(C.overdueInstallments(card, '2026-10-01', 1, '2026-12-14'), 1);
  // Banka hesabındaki giderde alan yok sayılır.
  const bank = [{ id: 'b', type: 'banka' as const, openingKurus: 1_000_00 }];
  assert.equal(balances(bank, [{ ...tx('x', 'b', 'gider', 100_00, '2026-10-01'), paidInstallments: 1 }]).b.kurus, 900_00);
});

test('installment split puts leftover kuruş on the first, like banks', () => {
  assert.deepEqual(C.installmentSplit(49_999_00, 9), { firstKurus: 5_555_48, restKurus: 5_555_44 });
  assert.deepEqual(C.installmentSplit(9_000_00, 9), { firstKurus: 1_000_00, restKurus: 1_000_00 });
  const ps = C.postings(inst('i', 'k', 49_999_00, '2026-12-18', 9));
  assert.equal(ps[0].amountKurus, 5_555_48);
  assert.ok(ps.slice(1).every((p) => p.amountKurus === 5_555_44));
  assert.equal(ps.reduce((s, p) => s + p.amountKurus, 0), 49_999_00);
});
