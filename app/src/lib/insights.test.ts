import assert from 'node:assert/strict';
import { test } from 'node:test';

import { reviewYearFor, worthHistory, yearReview, type ReviewTx } from './insights.ts';
import type { LedgerAccount } from './ledger.ts';

const accounts: LedgerAccount[] = [
  { id: 'b', type: 'banka', openingKurus: 1000_00 },
  { id: 'k', type: 'kart', openingKurus: 50_000_00 },
];

let seq = 0;
const tx = (p: Partial<ReviewTx> & Pick<ReviewTx, 'date' | 'amountKurus'>): ReviewTx => ({
  id: String(seq++),
  accountId: 'b',
  toAccountId: null,
  kind: 'gider',
  category: 'market',
  createdAt: p.date + 'T10:00:00',
  installments: 1,
  ...p,
});

test('worthHistory: her ay sonundaki net durum, gelecek tarihli kayıt sayılmaz', () => {
  const txs = [
    tx({ date: '2026-10-05', amountKurus: 5000_00, kind: 'gelir', category: 'maas' }),
    tx({ date: '2026-11-10', amountKurus: 200_00 }),
    tx({ date: '2026-12-20', amountKurus: 300_00 }),
  ];
  const h = worthHistory(accounts, txs, '2026-12', 4, '2026-12-18');
  assert.deepEqual(
    h.map((p) => [p.month, p.kurus]),
    [
      ['2026-09', 1000_00],
      ['2026-10', 6000_00],
      ['2026-11', 5800_00],
      ['2026-12', 5800_00],
    ],
  );
});

test('yearReview: toplamlar, birikim oranı, en çok kategori, aylar', () => {
  const txs = [
    tx({ date: '2026-01-15', amountKurus: 10_000_00, kind: 'gelir', category: 'maas' }),
    tx({ date: '2026-02-15', amountKurus: 10_000_00, kind: 'gelir', category: 'maas' }),
    tx({ date: '2026-01-20', amountKurus: 1000_00, note: 'Migros' }),
    tx({ date: '2026-01-25', amountKurus: 500_00, note: 'MIGROS ' }),
    tx({ date: '2026-02-03', amountKurus: 700_00, note: 'migros' }),
    tx({ date: '2026-02-04', amountKurus: 4000_00, category: 'kira', note: 'Ev kirası' }),
    tx({ date: '2025-12-30', amountKurus: 999_00 }),
  ];
  const r = yearReview(accounts, txs, 2026, '2026-03-10');
  assert.equal(r.txCount, 6);
  assert.equal(r.incomeKurus, 20_000_00);
  assert.equal(r.spentKurus, 6200_00);
  assert.equal(r.savedKurus, 13_800_00);
  assert.equal(r.savingRate, 69);
  assert.equal(r.topCategories[0].category, 'kira');
  assert.equal(r.topCategories[1].category, 'market');
  assert.equal(r.priciestMonth, '2026-02');
  assert.equal(r.thriftiestMonth, '2026-01');
  assert.deepEqual(r.favoritePlace, { name: 'Migros', count: 3, kurus: 2200_00 });
  assert.equal(r.biggest?.kurus, 4000_00);
  assert.equal(r.months.length, 12);
  // 20 Ocak (ilk kayıt 15 Ocak) → 10 Mart: 55 gün, 4 gider günü.
  assert.equal(r.noSpendDays, 55 - 4);
  assert.equal(r.worthStartKurus, 1000_00 - 999_00);
  assert.equal(r.worthEndKurus, 1_00 + 20_000_00 - 6200_00);
});

test('yearReview: taksitli harcama yalnızca yıl içine düşen payıyla', () => {
  const txs = [tx({ date: '2026-11-01', amountKurus: 12_000_00, accountId: 'k', installments: 12 })];
  const r = yearReview(accounts, txs, 2026, '2026-12-31');
  // Kesim günü olmayan kartta taksitler aydan aya: Kasım ve Aralık payı.
  assert.equal(r.spentKurus, 2000_00);
  assert.equal(r.savingRate, null);
});

test('reviewYearFor: Aralık ve Ocak, en az 30 kayıt', () => {
  const many = Array.from({ length: 30 }, (_, i) => tx({ date: `2026-0${1 + (i % 9)}-10`, amountKurus: 100 }));
  assert.equal(reviewYearFor('2026-12-18', many), 2026);
  assert.equal(reviewYearFor('2027-01-05', many), 2026);
  assert.equal(reviewYearFor('2026-11-30', many), null);
  assert.equal(reviewYearFor('2026-12-18', many.slice(0, 29)), null);
});
