import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TROY_OUNCE_GRAMS, type RawPrices } from './assets.ts';
import type { LedgerAccount, LedgerTx } from './ledger.ts';
import { CPI_MONTHLY_PCT, CPI_UNTIL, HISTORY_START, MONTH_END, PRICES_UNTIL } from './market-history.ts';
import {
  PRICE_MONTHS_KEEP,
  cashErosion,
  cpiAt,
  inflationBetween,
  latestAnnualCpi,
  priceHistory,
  readPriceMonths,
  realValue,
  recordPriceMonth,
  spendVsPrices,
} from './real-value.ts';

const near = (a: number, b: number, eps: number, msg?: string) => assert.ok(Math.abs(a - b) <= eps, `${msg ?? ''} ${a} ≉ ${b}`);

let seq = 0;
const tx = (p: Partial<LedgerTx> & Pick<LedgerTx, 'date' | 'amountKurus'>): LedgerTx => ({
  id: String(seq++),
  accountId: 'b',
  toAccountId: null,
  kind: 'gider',
  category: 'market',
  createdAt: p.date + 'T10:00:00',
  installments: 1,
  ...p,
});

const TODAY = '2026-12-18';
const live: RawPrices = { at: '2026-12-18T10:00:00Z', fxDate: TODAY, fx: { USD: 51.2318, EUR: 60.1044 }, xauUsd: 3657.56, xagUsd: 41.2 };
const gram = (xau: number, usd: number) => (xau * usd) / TROY_OUNCE_GRAMS;

test('market-history: tablolar tam ve aynı uzunlukta', () => {
  const months = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5)) - Number(a.slice(5)) + 1;
  assert.equal(HISTORY_START, '2018-01');
  assert.equal(CPI_MONTHLY_PCT.length, months(HISTORY_START, CPI_UNTIL));
  for (const k of Object.keys(MONTH_END) as (keyof typeof MONTH_END)[]) {
    assert.equal(MONTH_END[k].length, months(HISTORY_START, PRICES_UNTIL), k);
    assert.ok(MONTH_END[k].every((v) => v > 0), k);
  }
  // TCMB: Ocak 2024 sonu dolar alış 30,2952; Kasım 2026 aylık TÜFE %1,11.
  assert.equal(MONTH_END.USD[72], 30.2952);
  assert.equal(CPI_MONTHLY_PCT[CPI_MONTHLY_PCT.length - 1], 1.11);
});

test('TÜFE: yıllık değişim TÜİK’in açıkladığıyla tutar, ay içi yayılır, açıklanmamış ay tahmini', () => {
  // Kasım 2026 yıllık %30,08; Aralık 2024 yıllık %44,38; 2022 yıllık %64,27.
  near(latestAnnualCpi().rate, 0.3008, 0.0035);
  assert.equal(latestAnnualCpi().month, '2026-11');
  near(inflationBetween('2023-12-31', '2024-12-31').rate, 0.4438, 0.0035);
  near(inflationBetween('2021-12-31', '2022-12-31').rate, 0.6427, 0.0035);
  // Ayın ortası: o ayın değişiminin yaklaşık yarısı.
  const mid = inflationBetween('2026-10-31', '2026-11-15').rate;
  near(mid, Math.pow(1.0111, 15 / 30) - 1, 1e-9);
  assert.equal(cpiAt('2026-11-30').est, false);
  assert.equal(cpiAt(TODAY).est, true);
  assert.equal(cpiAt('2010-05-01').index, 100);
});

test('fiyat geçmişi: ay sonu tablosu, aradaki günler, bugünkü fiyat', () => {
  const h = priceHistory({}, live, TODAY);
  near(h.usdAt('2024-01-31') as number, 30.2952, 1e-9);
  const nov = gram(3620, 50.7195);
  near(h.gramAt('2026-11-30') as number, nov, 1e-6);
  near(h.gramAt(TODAY) as number, gram(3657.56, 51.2318), 1e-6);
  const between = h.gramAt('2026-12-09') as number;
  assert.ok(between > nov && between < gram(3657.56, 51.2318));
  assert.equal(h.liveMissing, false);
  // Bugünkü fiyat yoksa son bilinen değer, tahmini.
  const off = priceHistory({}, null, TODAY);
  near(off.gramAt(TODAY) as number, nov, 1e-6);
  assert.equal(off.liveMissing, true);
  // Fonun geçmişi yalnızca izden: öncesi bilinmez (haritada yok, hesap TL defteriyle sayılır).
  const withFund = priceHistory({ '2026-11': { date: '2026-11-28', fx: {}, xauUsd: null, xagUsd: null, funds: { AFT: 0.8 } } }, { ...live, funds: { AFT: { title: 'x', price: 0.84, date: TODAY, prevPrice: null, prevDate: null } } }, TODAY);
  assert.equal(withFund.mapAt('2026-10-31')['fon:AFT'], undefined);
  near(withFund.mapAt('2026-11-28')['fon:AFT'], 0.8, 1e-9);
  near(withFund.mapAt(TODAY)['fon:AFT'], 0.84, 1e-9);
});

test('aylık fiyat izi: ay ay güncellenir, eskiler düşer, bozuk kayıt boş', () => {
  let m = {};
  for (let i = 0; i < PRICE_MONTHS_KEEP + 4; i++) {
    const month = `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
    m = recordPriceMonth(m, { ...live, fx: { USD: 30 + i } }, `${month}-10`);
  }
  const keys = Object.keys(m).sort();
  assert.equal(keys.length, PRICE_MONTHS_KEEP);
  assert.equal(keys[0], '2024-05');
  const again = recordPriceMonth(m, { ...live, fx: { EUR: 70 }, xauUsd: null }, '2027-03-25');
  assert.deepEqual(again['2027-03'].fx, { USD: 68, EUR: 70 });
  assert.equal(again['2027-03'].xauUsd, 3657.56);
  assert.equal(again['2027-03'].date, '2027-03-25');
  assert.deepEqual(readPriceMonths('bozuk'), {});
  assert.deepEqual(readPriceMonths(JSON.stringify(again)), again);
});

test('gerçek değer: faizsiz TL’de bekleyen para enflasyon kadar erir', () => {
  const accounts: LedgerAccount[] = [{ id: 'b', type: 'banka', openingKurus: 100_000_00 }];
  const txs = [tx({ date: '2025-06-10', amountKurus: 10_000_00, kind: 'gelir', category: 'maas' })];
  const r = realValue(accounts, txs, TODAY, priceHistory({}, live, TODAY));
  assert.deepEqual(r.map((p) => p.key), ['yil', '12ay', 'hep']);
  const y = r[0];
  assert.equal(y.startDate, '2025-12-31');
  assert.equal(y.startKurus, 110_000_00);
  assert.equal(y.nowKurus, 110_000_00);
  assert.equal(y.savedKurus, 0);
  assert.equal(y.marketKurus, 0);
  const infl = inflationBetween('2025-12-31', TODAY).rate;
  near(y.inflation, infl, 1e-12);
  near(y.targetKurus, 110_000_00 * (1 + infl), 1);
  assert.equal(y.realKurus, -y.erosionKurus);
  assert.ok(y.realKurus < -25_000_00 && y.realKurus > -40_000_00, String(y.realKurus));
  assert.equal(y.estimated, true);
  // Aynı para gram altında / dolarda.
  const h = priceHistory({}, live, TODAY);
  const s = Object.fromEntries((y.scenarios ?? []).map((x) => [x.key, x.kurus]));
  near(s.altin, 110_000_00 * ((h.gramAt(TODAY) as number) / (h.gramAt('2025-12-31') as number)), 1);
  near(s.dolar, 110_000_00 * (51.2318 / (h.usdAt('2025-12-31') as number)), 1);
  assert.equal(s.tl, 110_000_00);
  assert.equal(r[1].startDate, '2025-12-18');
  assert.equal(r[2].startDate, '2025-06-09');
});

test('gerçek değer: altın hesabı başlangıç fiyatıyla değerlenir, kazancı piyasa kazancı sayılır', () => {
  const accounts: LedgerAccount[] = [
    { id: 'b', type: 'banka', openingKurus: 0 },
    { id: 'g', type: 'altin', openingKurus: 50_000_00, asset: 'gram', openingUnitsMilli: 10_000 },
  ];
  const txs = [tx({ date: '2025-01-05', amountKurus: 1_00, kind: 'gelir' })];
  const h = priceHistory({}, live, TODAY);
  const y = realValue(accounts, txs, TODAY, h)[0];
  const g0 = h.gramAt('2025-12-31') as number;
  const g1 = h.gramAt(TODAY) as number;
  near(y.startKurus, Math.round(10 * g0 * 100) + 1_00, 1);
  near(y.nowKurus, Math.round(10 * g1 * 100) + 1_00, 1);
  near(y.marketKurus, y.nowKurus - y.startKurus, 0);
  assert.equal(y.erosionKurus + y.realKurus, y.marketKurus);
});

test('gerçek değer: dönemde eklenen para ayın ortasından büyütülür; kısa geçmişte tek dönem', () => {
  const accounts: LedgerAccount[] = [{ id: 'b', type: 'banka', openingKurus: 0 }];
  const txs = ['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'].map((date) => tx({ date, amountKurus: 30_000_00, kind: 'gelir', category: 'maas' }));
  txs.push(tx({ date: '2026-12-30', amountKurus: 99_000_00, kind: 'gelir' })); // ileri tarihli: sayılmaz
  const r = realValue(accounts, txs, TODAY, priceHistory({}, live, TODAY));
  assert.deepEqual(r.map((p) => p.key), ['hep']);
  const p = r[0];
  assert.equal(p.startDate, '2026-08-31');
  assert.equal(p.startKurus, 0);
  assert.equal(p.savedKurus, 120_000_00);
  assert.equal(p.nowKurus, 120_000_00);
  // Eylül ortasından bugüne enflasyon, Ekim ortasından… Aralık ayı (bugüne kadar) için de yarısı.
  const expect = ['2026-09-15', '2026-10-16', '2026-11-15', '2026-12-09'].reduce((s, d) => s + 30_000_00 * (cpiAt(TODAY).index / cpiAt(d).index), 0);
  near(p.targetKurus, expect, 1);
  assert.ok(p.realKurus < 0);
  assert.ok(p.scenarios);
  // 28 günden kısa geçmiş: hiç dönem yok.
  assert.deepEqual(realValue(accounts, [tx({ date: '2026-12-01', amountKurus: 1_00, kind: 'gelir' })], TODAY, priceHistory({}, live, TODAY)), []);
});

test('gerçek değer: borçlu başlangıçta karşılaştırma yok, kart harcaması anında sayılır', () => {
  const accounts: LedgerAccount[] = [
    { id: 'b', type: 'banka', openingKurus: 1_000_00 },
    { id: 'k', type: 'kart', openingKurus: 100_000_00 },
  ];
  const txs = [tx({ date: '2025-11-02', accountId: 'k', amountKurus: 20_000_00 })];
  const y = realValue(accounts, txs, TODAY, priceHistory({}, live, TODAY))[0];
  assert.equal(y.startKurus, -19_000_00);
  assert.equal(y.scenarios, null);
});

test('nakdin erimesi: banka ve nakitteki artı bakiye, son yıllık enflasyonla', () => {
  const accounts: LedgerAccount[] = [
    { id: 'b', type: 'banka', openingKurus: 80_000_00 },
    { id: 'n', type: 'nakit', openingKurus: 20_000_00 },
    { id: 'e', type: 'banka', openingKurus: -5_000_00 },
    { id: 'k', type: 'kart', openingKurus: 50_000_00 },
    { id: 'g', type: 'altin', openingKurus: 50_000_00, asset: 'gram', openingUnitsMilli: 10_000 },
  ];
  const c = cashErosion(accounts, [tx({ date: '2026-12-01', accountId: 'k', amountKurus: 9_000_00 })], TODAY);
  assert.ok(c);
  assert.equal(c.cashKurus, 100_000_00);
  const r = latestAnnualCpi().rate;
  near(c.yearlyKurus, 100_000_00 * (1 - 1 / (1 + r)), 1);
  near(c.monthlyKurus, 100_000_00 * (1 - Math.pow(1 + r, -1 / 12)), 1);
  assert.ok(c.monthlyKurus > 2_000_00 && c.monthlyKurus < 2_300_00, String(c.monthlyKurus));
  assert.equal(cashErosion([{ id: 'k', type: 'kart', openingKurus: 1 }], [], TODAY), null);
});

test('harcama ve gelir: son üç tam ay, geçen yılın aynı aylarıyla ve fiyat artışıyla', () => {
  const txs: LedgerTx[] = [];
  for (const m of ['2025-09', '2025-10', '2025-11']) {
    txs.push(tx({ date: `${m}-05`, amountKurus: 10_000_00 }));
    txs.push(tx({ date: `${m}-06`, amountKurus: 2_000_00, category: 'ulasim' }));
    txs.push(tx({ date: `${m}-01`, amountKurus: 40_000_00, kind: 'gelir', category: 'maas' }));
  }
  for (const m of ['2026-09', '2026-10', '2026-11']) {
    txs.push(tx({ date: `${m}-05`, amountKurus: 14_000_00 }));
    txs.push(tx({ date: `${m}-06`, amountKurus: 2_000_00, category: 'ulasim' }));
    txs.push(tx({ date: `${m}-01`, amountKurus: 48_000_00, kind: 'gelir', category: 'maas' }));
  }
  txs.push(tx({ date: '2026-12-02', amountKurus: 99_000_00 })); // içinde bulunulan ay sayılmaz
  const s = spendVsPrices(txs, TODAY);
  assert.ok(s);
  assert.deepEqual(s.months, ['2026-09', '2026-10', '2026-11']);
  assert.deepEqual(s.prevMonths, ['2025-09', '2025-10', '2025-11']);
  near(s.spend.change, 48 / 36 - 1, 1e-12);
  assert.ok(s.income);
  near(s.income.change, 0.2, 1e-12);
  near(s.income.real, 1.2 / (1 + s.cpi) - 1, 1e-12);
  near(s.cpi, 0.305, 0.02);
  assert.equal(s.cpiEstimated, false);
  assert.deepEqual(s.categories.map((c) => [c.category, Math.round(c.change * 100)]), [['market', 40], ['ulasim', 0]]);
  // Bir yıl öncesine uzanmayan geçmiş: yok.
  assert.equal(spendVsPrices(txs.filter((t) => t.date >= '2025-10-01'), TODAY), null);
});
