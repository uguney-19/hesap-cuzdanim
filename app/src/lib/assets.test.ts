import assert from 'node:assert/strict';
import test from 'node:test';

import { changePct, formatUnits, holding, isStale, neededSources, parseSpot, parseTcmb, parseUnits, priceMap, readPriceCache, rollPrices, sinceLabel, TROY_OUNCE_GRAMS, type RawPrices } from './assets.ts';
import { balances, worth, type LedgerAccount, type LedgerTx } from './ledger.ts';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<Tarih_Date Tarih="18.12.2026" Date="12/18/2026"  Bulten_No="2026/240" >
  <Currency CrossOrder="0" Kod="USD" CurrencyCode="USD">
    <Unit>1</Unit><Isim>ABD DOLARI</Isim><ForexBuying>51.2318</ForexBuying><ForexSelling>51.3241</ForexSelling>
  </Currency>
  <Currency CrossOrder="9" Kod="JPY" CurrencyCode="JPY">
    <Unit>100</Unit><ForexBuying>33.1</ForexBuying>
  </Currency>
  <Currency CrossOrder="9" Kod="EUR" CurrencyCode="EUR">
    <Unit>1</Unit><ForexBuying>59.80</ForexBuying><ForexSelling>59.9</ForexSelling>
  </Currency>
</Tarih_Date>`;

test('TCMB XML: tarih ve döviz alış', () => {
  const r = parseTcmb(XML);
  assert.equal(r.date, '2026-12-18');
  assert.equal(r.fx.USD, 51.2318);
  assert.equal(r.fx.EUR, 59.8);
  assert.equal(r.fx.GBP, undefined);
  assert.deepEqual(parseTcmb('<html>hata</html>'), { date: null, fx: {} });
});

test('ons fiyatı yanıtı', () => {
  assert.equal(parseSpot({ currency: 'USD', price: 3657.56, symbol: 'XAU' }), 3657.56);
  assert.equal(parseSpot({ currency: 'EUR', price: 3000 }), null);
  assert.equal(parseSpot({ price: 'x' }), null);
  assert.equal(parseSpot(null), null);
});

const raw: RawPrices = { at: '2026-12-18T12:00:00Z', fxDate: '2026-12-18', fx: { USD: 50, EUR: 60 }, xauUsd: 3110.34768, xagUsd: null };

test('fiyat tablosu: gram altın = ons × dolar ÷ 31,10; sikke ayarla', () => {
  const p = priceMap(raw);
  assert.equal(Math.round(p.gram), 5000); // 3110,35 $ / 31,10 g × 50 ₺
  assert.equal(Math.round(p.ceyrek), Math.round(5000 * 1.754 * 0.916));
  assert.equal(Math.round(p['22ayar']), 4580);
  assert.equal(p.USD, 50);
  assert.equal(p.EUR, 60);
  assert.equal(p.gumus, undefined); // gümüş fiyatı gelmedi
  assert.equal(p.GBP, undefined);
  assert.ok(Math.abs(TROY_OUNCE_GRAMS - 31.1034768) < 1e-9);
});

test('yalnızca gereken kaynaklara gidilir', () => {
  assert.deepEqual(neededSources([]), { fx: false, gold: false, silver: false });
  assert.deepEqual(neededSources([null, 'bilinmeyen']), { fx: false, gold: false, silver: false });
  assert.deepEqual(neededSources(['USD']), { fx: true, gold: false, silver: false });
  assert.deepEqual(neededSources(['ceyrek', 'gumus']), { fx: true, gold: true, silver: true });
});

test('önbellek: 15 dakikada eskir; ertesi gün dünkü fiyat saklanır', () => {
  assert.equal(isStale(null, new Date()), true);
  assert.equal(isStale(raw, new Date('2026-12-18T12:10:00Z')), false);
  assert.equal(isStale(raw, new Date('2026-12-18T12:16:00Z')), true);

  const same = rollPrices({ raw, prev: null }, { ...raw, at: '2026-12-18T13:00:00Z', fx: { USD: 51 } });
  assert.equal(same.prev, null);
  assert.equal(same.raw?.fx.EUR, 60); // eksik kur eskisinden
  assert.equal(same.raw?.fx.USD, 51);

  const next = rollPrices(same, { ...raw, at: '2026-12-19T09:00:00Z', fx: { USD: 52 }, xauUsd: null });
  assert.equal(next.prev?.date, '2026-12-18');
  assert.equal(next.prev?.map.USD, 51);
  assert.equal(next.raw?.xauUsd, raw.xauUsd);
  assert.equal(changePct(priceMap(next.raw), next.prev, 'USD'), 2);
  assert.equal(changePct(priceMap(next.raw), null, 'USD'), null);

  assert.deepEqual(readPriceCache(JSON.stringify(next)), next);
  assert.deepEqual(readPriceCache('bozuk{'), { raw: null, prev: null });
  assert.equal(sinceLabel('2026-12-18', '2026-12-19'), 'dünden bu yana');
  assert.equal(sinceLabel('2026-12-15', '2026-12-19'), '15 Aralık’tan bu yana');
  assert.equal(sinceLabel('2026-09-03', '2026-09-19'), '3 Eylül’den bu yana');
});

test('miktar biçimi ve girişi', () => {
  assert.equal(formatUnits(12000, 'ceyrek'), '12 çeyrek');
  assert.equal(formatUnits(2500, 'gram'), '2,5 gr');
  assert.equal(formatUnits(1_200_000, 'USD'), '1.200 $');
  assert.equal(formatUnits(1_250_500, 'EUR'), '1.250,5 €');
  assert.equal(parseUnits('12,5'), 12500);
  assert.equal(parseUnits('1.200'), 1_200_000);
  assert.equal(parseUnits('2,1234'), null);
  assert.equal(parseUnits('3,5', 0), null);
  assert.equal(parseUnits('0'), null);
  assert.equal(parseUnits('abc'), null);
});

const tx = (id: string, p: Partial<LedgerTx>): LedgerTx => ({
  id, accountId: 'b', toAccountId: 'a', kind: 'transfer', amountKurus: 0, category: 'transfer', date: '2026-12-01', createdAt: `2026-12-01T10:0${id}:00Z`, installments: 1, ...p,
});

const bank: LedgerAccount = { id: 'b', type: 'banka', openingKurus: 100_000_00 };
const gold: LedgerAccount = { id: 'a', type: 'altin', openingKurus: 40_000_00, asset: 'ceyrek', openingUnitsMilli: 4000 };

test('ortalama maliyet: alış, satış, gerçekleşen ve gerçekleşmemiş kâr', () => {
  const txs = [
    // 4 çeyrek 40.000 ₺ ile açıldı (10.000/adet). 4 tane daha 48.000 ₺ (12.000/adet) → 8 adet, maliyet 88.000.
    tx('1', { amountKurus: 48_000_00, unitsMilli: 4000, date: '2026-12-02' }),
    // 2 tane 26.000 ₺'ye satıldı: ortalama maliyet 11.000 → 22.000; gerçekleşen +4.000.
    tx('2', { accountId: 'a', toAccountId: 'b', amountKurus: 26_000_00, unitsMilli: 2000, date: '2026-12-05' }),
    // Miktarsız işlem maliyete dokunmaz.
    tx('3', { accountId: 'a', toAccountId: 'b', amountKurus: 1_00, unitsMilli: null, date: '2026-12-06' }),
  ];
  const h = holding(gold, txs, 12_500);
  assert.equal(h.unitsMilli, 6000);
  assert.equal(h.costKurus, 66_000_00);
  assert.equal(h.realizedKurus, 4_000_00);
  assert.equal(h.valueKurus, 75_000_00);
  assert.equal(h.gainKurus, 9_000_00);
  assert.equal(h.gainPct, 13.6);

  const none = holding(gold, txs, null);
  assert.equal(none.valueKurus, null);
  assert.equal(none.gainPct, null);

  // Hepsi satılınca maliyet sıfırlanır.
  const all = holding(gold, [...txs, tx('4', { accountId: 'a', toAccountId: 'b', amountKurus: 70_000_00, unitsMilli: 6000, date: '2026-12-07' })], 12_500);
  assert.equal(all.unitsMilli, 0);
  assert.equal(all.costKurus, 0);
  assert.equal(all.realizedKurus, 8_000_00);
});

test('bakiye: fiyat varsa miktar × fiyat, yoksa TL defteri', () => {
  const txs = [tx('1', { amountKurus: 48_000_00, unitsMilli: 4000 })];
  const priced = balances([bank, gold], txs, { ceyrek: 12_500 });
  assert.equal(priced.a.kurus, 100_000_00); // 8 × 12.500
  assert.equal(priced.b.kurus, 52_000_00);
  assert.equal(balances([bank, gold], txs).a.kurus, 88_000_00); // maliyet
  assert.equal(worth([bank, gold], txs, { ceyrek: 12_500 }).assetsKurus, 152_000_00);
  // Varlığı seçilmemiş eski altın hesabı TL ile kalır.
  const legacy: LedgerAccount = { id: 'a', type: 'altin', openingKurus: 5_000_00 };
  assert.equal(balances([bank, legacy], txs, { ceyrek: 12_500 }).a.kurus, 53_000_00);
});
