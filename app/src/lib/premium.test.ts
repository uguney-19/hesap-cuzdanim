import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  billingErrorText,
  buyLabel,
  choosePlans,
  manageUrl,
  ocrLeft,
  ocrLeftText,
  ocrUsageAfterScan,
  ocrUsed,
  perMonthText,
  periodText,
  perText,
  planTerms,
  premiumStatus,
  savingPercent,
  toAcknowledge,
  type PricePhase,
  type StorePurchase,
  type SubProduct,
} from './premium.ts';

const phase = (formattedPrice: string, priceMicros: number, period: string, recurrence = 1): PricePhase => ({
  formattedPrice,
  priceMicros,
  currency: 'TRY',
  period,
  cycles: recurrence === 1 ? 0 : 1,
  recurrence,
});

const product: SubProduct = {
  productId: 'akce_premium',
  title: 'Akçe Premium',
  offers: [
    { basePlanId: 'aylik', offerId: null, offerToken: 't-aylik', tags: [], phases: [phase('₺49,99', 49_990_000, 'P1M')] },
    {
      basePlanId: 'aylik',
      offerId: 'deneme-7-gun',
      offerToken: 't-aylik-deneme',
      tags: [],
      phases: [phase('Ücretsiz', 0, 'P7D', 2), phase('₺49,99', 49_990_000, 'P1M')],
    },
    { basePlanId: 'yillik', offerId: null, offerToken: 't-yillik', tags: [], phases: [phase('₺399,99', 399_990_000, 'P1Y')] },
  ],
};

test('planlar: yıllık önce, deneme teklifi varsa o seçilir', () => {
  const plans = choosePlans([product]);
  assert.deepEqual(
    plans.map((p) => [p.basePlanId, p.kind, p.offerToken, p.trial, p.price]),
    [
      ['yillik', 'yillik', 't-yillik', null, '₺399,99'],
      ['aylik', 'aylik', 't-aylik-deneme', 'P7D', '₺49,99'],
    ],
  );
  assert.deepEqual(choosePlans([product], 'baska'), []);
  assert.deepEqual(choosePlans([]), []);
});

test('fiyat metinleri: aylık karşılık, tasarruf, düğme ve koşullar', () => {
  const [yearly, monthly] = choosePlans([product]);
  assert.equal(perMonthText(yearly), '33,33 ₺');
  assert.equal(perMonthText(monthly), null);
  assert.equal(perMonthText({ ...yearly, currency: 'USD' }), null);
  assert.equal(savingPercent([yearly, monthly]), 33);
  assert.equal(savingPercent([yearly]), null);
  assert.equal(savingPercent([{ ...yearly, priceMicros: 700_000_000 }, monthly]), null);
  assert.equal(buyLabel(monthly), '7 gün ücretsiz dene');
  assert.equal(buyLabel(yearly), 'Abone ol');
  assert.match(planTerms(monthly), /^7 gün ücretsiz, sonra ₺49,99 \/ ay, otomatik yenilenir\. Deneme bitmeden iptal edersen ücret alınmaz\./);
  assert.match(planTerms(yearly), /^₺399,99 \/ yıl, otomatik yenilenir\. İstediğin zaman Google Play'den iptal/);
  assert.equal(periodText('P1W'), '1 hafta');
  assert.equal(perText('P3M'), '3 ay');
  assert.equal(periodText('bozuk'), 'bozuk');
});

test('abonelik durumu ve onay bekleyenler', () => {
  const p = (state: number, acknowledged: boolean, products = ['akce_premium']): StorePurchase => ({
    products,
    token: `tok-${state}-${acknowledged}`,
    orderId: null,
    state,
    acknowledged,
    autoRenewing: true,
    time: 0,
  });
  assert.equal(premiumStatus([]), 'yok');
  assert.equal(premiumStatus([p(2, false)]), 'beklemede');
  assert.equal(premiumStatus([p(2, false), p(1, true)]), 'var');
  assert.equal(premiumStatus([p(1, true, ['baska'])]), 'yok');
  assert.deepEqual(toAcknowledge([p(1, false), p(1, true), p(2, false)]), ['tok-1-false']);
});

test('fiş okuma hakkı: ay değişince sıfırlanır', () => {
  assert.equal(ocrUsed(null, '2026-12-17'), 0);
  assert.equal(ocrUsed('2026-12:4', '2026-12-17'), 4);
  assert.equal(ocrUsed('2026-11:9', '2026-12-01'), 0);
  assert.equal(ocrUsed('2026-12:bozuk', '2026-12-17'), 0);
  assert.equal(ocrUsageAfterScan('2026-12:4', '2026-12-17'), '2026-12:5');
  assert.equal(ocrUsageAfterScan('2026-11:9', '2026-12-01'), '2026-12:1');
  assert.equal(ocrLeft(3), 7);
  assert.equal(ocrLeft(12), 0);
  assert.equal(ocrLeftText(1), 'Bu ay 1 ücretsiz fiş okuma hakkın kaldı.');
  assert.equal(ocrLeftText(0), 'Bu ayki ücretsiz fiş okuma hakkın bitti.');
});

test('hata metinleri ve abonelik yönetimi bağlantısı', () => {
  assert.equal(billingErrorText(0), null);
  assert.equal(billingErrorText(1), null);
  assert.equal(billingErrorText(7), null);
  assert.match(billingErrorText(12) ?? '', /bağlanılamadı/);
  assert.match(billingErrorText(3) ?? '', /satın alma yapılamıyor/);
  assert.match(billingErrorText(6) ?? '', /tamamlanamadı/);
  assert.equal(
    manageUrl('com.southware.akce'),
    'https://play.google.com/store/account/subscriptions?sku=akce_premium&package=com.southware.akce',
  );
});
