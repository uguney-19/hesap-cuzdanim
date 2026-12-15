import assert from 'node:assert/strict';
import test from 'node:test';

import { csvAmount, csvText, transactionsCsv } from './csv.ts';
import type { LedgerTx } from './ledger.ts';
import { EMPTY_FILTER, filterActive, filterTransactions, fold, listTotals } from './search.ts';

type T = LedgerTx & { note: string | null };
const tx = (id: string, kind: LedgerTx['kind'], amountKurus: number, date: string, category: string, note: string | null = null, accountId = 'b', toAccountId: string | null = null): T => ({
  id,
  accountId,
  toAccountId,
  kind,
  amountKurus,
  category,
  date,
  createdAt: date + 'T10:00:00Z',
  installments: 1,
  note,
});
const labels: Record<string, string> = { market: 'Market', kira: 'Kira', 'k-1': 'Kedi maması', maas: 'Maaş', transfer: 'Transfer' };
const names: Record<string, string> = { b: 'Vadesiz', k: 'Bonus Kartım', n: 'Cüzdan' };
const ctx = { categoryLabel: (c: string) => labels[c] ?? c, accountName: (a: string | null) => (a ? names[a] : ''), today: '2026-12-15' };
const txs: T[] = [
  tx('1', 'gider', 1_250_50, '2026-12-10', 'market', 'Haftalık süt, ekmek'),
  tx('2', 'gider', 25_000_00, '2026-12-01', 'kira'),
  tx('3', 'gider', 450_00, '2026-11-20', 'k-1', null, 'k'),
  tx('4', 'gelir', 60_000_00, '2026-11-15', 'maas'),
  tx('5', 'transfer', 5_000_00, '2026-10-05', 'transfer', 'Kart borcu', 'b', 'k'),
  tx('6', 'gider', 250_00, '2025-12-20', 'market', '=HYPERLINK("x")'),
];
const ids = (r: T[]) => r.map((t) => t.id).join(',');

test('fold makes Turkish search forgiving', () => {
  assert.equal(fold('  SÜT İade Işık Çağrı '), 'sut iade isik cagri');
});

test('text search: notes, category labels (custom too), account names, amounts', () => {
  const f = (text: string, extra = {}) => ids(filterTransactions(txs, { ...EMPTY_FILTER, text, ...extra }, ctx));
  assert.equal(f('sut'), '1');
  assert.equal(f('kedi'), '3');
  assert.equal(f('bonus'), '3,5'); // kartla harcama ve karta transfer
  assert.equal(f('market'), '1,6');
  assert.equal(f('market haftalik'), '1');
  assert.equal(f('1.250,50'), '1');
  assert.equal(f('1250'), '1');
  assert.equal(f('250'), '6'); // tam kısmı 250 olan
  assert.equal(f('25000'), '2');
  assert.equal(f('yok böyle'), '');
});

test('filters: kind, account, category, period', () => {
  const f = (extra: object) => ids(filterTransactions(txs, { ...EMPTY_FILTER, ...extra }, ctx));
  assert.equal(f({ kind: 'gelir' }), '4');
  assert.equal(f({ accountId: 'k' }), '3,5');
  assert.equal(f({ category: 'market' }), '1,6');
  assert.equal(f({ period: 'ay' }), '1,2');
  assert.equal(f({ period: '3ay' }), '1,2,3,4,5');
  assert.equal(f({ period: 'yil', category: 'market' }), '1');
  assert.equal(filterActive(EMPTY_FILTER), false);
  assert.equal(filterActive({ ...EMPTY_FILTER, text: ' ' }), false);
  assert.equal(filterActive({ ...EMPTY_FILTER, kind: 'gider' }), true);
  assert.equal(filterActive({ ...EMPTY_FILTER, period: 'yil' }), true);
  assert.deepEqual(listTotals(txs), { gelir: 60_000_00, gider: 26_950_50, net: 33_049_50 });
});

test('csv: BOM, semicolons, Turkish numbers and dates, quoting, formula guard', () => {
  assert.equal(csvAmount(-1_250_50), '-1250,50');
  assert.equal(csvAmount(5), '0,05');
  assert.equal(csvText('a;b'), '"a;b"');
  assert.equal(csvText('dedi ki "x"'), '"dedi ki ""x"""');
  assert.equal(csvText('=1+1'), "'=1+1");
  const out = transactionsCsv([txs[0], txs[4], txs[5], { ...txs[2], installments: 3, paidInstallments: 1 }], ctx);
  assert.ok(out.startsWith('﻿Tarih;Tür;Kategori;Hesap;Karşı hesap;Tutar (TL);Taksit;Ödenmiş taksit;Not\r\n'));
  const lines = out.slice(1).trimEnd().split('\r\n');
  assert.deepEqual(lines.slice(1), [
    `20.12.2025;Gider;Market;Vadesiz;;-250,00;;;"'=HYPERLINK(""x"")"`,
    '05.10.2026;Transfer;Transfer;Vadesiz;Bonus Kartım;5000,00;;;Kart borcu',
    '20.11.2026;Gider;Kedi maması;Bonus Kartım;;-450,00;3;1;',
    '10.12.2026;Gider;Market;Vadesiz;;-1250,50;;;Haftalık süt, ekmek',
  ]);
});
