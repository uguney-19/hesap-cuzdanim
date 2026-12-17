import assert from 'node:assert/strict';
import test from 'node:test';

import { parseInvoiceQr, qrAmount, qrDate, sellerMemory } from './qr-invoice.ts';

const TODAY = '2026-12-17';

test('GİB e-Arşiv karekodu (kılavuzdaki örnek)', () => {
  const raw = `{"vkntckn":"1111111111",
   "avkntckn":"11111111111",
   "senaryo":"EARSIVFATURA",
   "tip":"SATIS",
   "tarih":"2026-08-17",
   "no":"GIB2026000000011",
   "ettn":"04E26A62-7C00-46D0-878C-6F7C60834525",
   "parabirimi":"TRY",
   "malhizmettoplam":"1000.00",
   "kdvmatrah(8)":"1000.00",
   "hesaplanankdv(8)":"80.00",
   "vergidahil":"1080.00",
   "odenecek":"1080.00"}`;
  assert.deepEqual(parseInvoiceQr(raw, TODAY), {
    ok: true,
    qr: {
      amountKurus: 1080_00,
      date: '2026-08-17',
      sellerId: '1111111111',
      docId: '04e26a62-7c00-46d0-878c-6f7c60834525',
      docNo: 'GIB2026000000011',
      docLabel: 'fatura',
      refund: false,
    },
  });
});

test('e-Adisyon: "ödenecek(TRY)" anahtarı, para birimi parantezde', () => {
  const r = parseInvoiceQr(
    '{"vkntckn":"1111111111","senaryo":"EARSIVBELGE","tip":"ADISYON","tarih":"2026-12-16","no":"GIB2026000000001","ettn":"abc","ödenecek(TRY)":"345.50"}',
    TODAY,
  );
  assert.ok(r.ok);
  assert.equal(r.qr.amountKurus, 345_50);
  assert.equal(r.qr.docLabel, 'adisyon');
  const usd = parseInvoiceQr('{"tip":"ADISYON","ettn":"x","ödenecek(USD)":"10.00"}', TODAY);
  assert.deepEqual(usd, { ok: false, problem: 'doviz', currency: 'USD' });
});

test('döviz, tutarsız, bağlantı ve tanınmayan karekodlar', () => {
  assert.deepEqual(parseInvoiceQr('{"ettn":"x","parabirimi":"EUR","odenecek":"50.00"}', TODAY), {
    ok: false,
    problem: 'doviz',
    currency: 'EUR',
  });
  assert.deepEqual(parseInvoiceQr('{"ettn":"x","tarih":"2026-12-01"}', TODAY), { ok: false, problem: 'tutar-yok' });
  assert.deepEqual(parseInvoiceQr('https://ornek.gib.gov.tr/dogrula?id=1', TODAY), { ok: false, problem: 'baglanti' });
  assert.deepEqual(parseInvoiceQr('WIFI:S:ev;T:WPA;P:1234;;', TODAY), { ok: false, problem: 'tanimsiz' });
  assert.deepEqual(parseInvoiceQr('{"ad":"Ali","yas":3}', TODAY), { ok: false, problem: 'tanimsiz' });
});

test('esnek okuma: büyük harf anahtar, sondaki virgül, ETTN yoksa belge no, iade', () => {
  const r = parseInvoiceQr(
    '  {"VKNTCKN":"123 456 7890","TIP":"IADE","TARIH":"16.12.2026","NO":"abc2026000000002","VergiDahil":"1.234,50",}  ',
    TODAY,
  );
  assert.ok(r.ok);
  assert.equal(r.qr.amountKurus, 1_234_50);
  assert.equal(r.qr.date, '2026-12-16');
  assert.equal(r.qr.sellerId, '1234567890');
  assert.equal(r.qr.docId, 'no:ABC2026000000002');
  assert.equal(r.qr.refund, true);
});

test('tutar ve tarih biçimleri', () => {
  assert.equal(qrAmount('1080.00'), 1080_00);
  assert.equal(qrAmount('1080'), 1080_00);
  assert.equal(qrAmount('1080.5'), 1080_50);
  assert.equal(qrAmount('1,080.00'), 1080_00);
  assert.equal(qrAmount('1.080'), 1080_00);
  assert.equal(qrAmount(99.9), 99_90);
  assert.equal(qrAmount('0.00'), null);
  assert.equal(qrAmount('abc'), null);
  assert.equal(qrDate('2026-12-17', TODAY), '2026-12-17');
  assert.equal(qrDate('2026-12-18', TODAY), null);
  assert.equal(qrDate('2026-02-30', TODAY), null);
  assert.equal(qrDate('2026-03-05T10:00:00', TODAY), '2026-03-05');
});

test('satıcı hafızası: aynı VKN ile en son işlemin notu ve kategorisi', () => {
  const txs = [
    { sellerId: '1111111111', note: 'Eski ad', category: 'market', date: '2026-10-01' },
    { sellerId: '1111111111', note: 'Migros', category: 'k-ev', date: '2026-11-01' },
    { sellerId: null, note: 'Başka', category: 'restoran', date: '2026-12-01' },
  ];
  assert.deepEqual(sellerMemory('1111111111', txs), { note: 'Migros', category: 'k-ev' });
  assert.equal(sellerMemory('2222222222', txs), null);
  assert.equal(sellerMemory(null, txs), null);
});
