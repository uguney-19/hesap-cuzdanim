import assert from 'node:assert/strict';
import test from 'node:test';

import * as R from './receipt.ts';

const TODAY = '2026-12-17';
/** Her satır ayrı bir OCR satırı, alt alta. `|` ile ayrılan parçalar aynı yükseklikte ayrı satır (sütun) olarak okunur. */
function ocr(text: string): R.OcrLine[] {
  const out: R.OcrLine[] = [];
  text
    .trim()
    .split('\n')
    .forEach((row, i) => {
      const top = 100 + i * 40 + (i % 2 ? 3 : -2); // hafif eğiklik
      row
        .split('|')
        .forEach((part, j) =>
          out.push({ text: part.trim(), left: 20 + j * 300, top: top + j * 4, right: 20 + j * 300 + 250, bottom: top + j * 4 + 30 }),
        );
    });
  return out.reverse(); // ML Kit sırası güvenilmez: ters ver
}

test('ÖKC market fişi: toplam, tarih, işyeri, kategori, ödeme satırı doğruluyor', () => {
  const g = R.parseReceipt(
    ocr(`
MİGROS TİCARET A.Ş.
ATATÜRK MAH. CUMHURİYET CAD. NO:12
KADIKÖY / İSTANBUL
TEL: 0216 123 45 67
KADIKÖY V.D. 6220529513
TARİH : 15.12.2026|SAAT : 14:32
FİŞ NO : 0045
SÜT 1 LT %1|*32,50
EKMEK 350 GR %1|*10,00
DETERJAN 3 KG %20|*189,90
TOPKDV|*32,08
TOPLAM|*232,40
KREDİ KARTI|*232,40
KASİYER: AYŞE`),
    TODAY,
  );
  assert.deepEqual(g, { amountKurus: 232_40, date: '2026-12-15', merchant: 'Migros', category: 'market', confidence: 'yuksek' });
});

test('akaryakıt: binlik ayraç, nakit ve para üstü karıştırılmaz', () => {
  const g = R.parseReceipt(
    ocr(`
SHELL TURCAS PETROL A.Ş.
TARİH:03/12/2026 SAAT:08:15
KURŞUNSUZ BENZİN 95
32,15 LT X 45,90
TOPLAM|*1.475,69
NAKİT|*1.500,00
PARA ÜSTÜ|*24,31`),
    TODAY,
  );
  assert.equal(g.amountKurus, 1_475_69);
  assert.equal(g.date, '2026-12-03');
  assert.equal(g.merchant, 'Shell Turcas Petrol');
  assert.equal(g.category, 'akaryakit');
  assert.equal(g.confidence, 'orta');
});

test('restoran: iskontodan sonraki GENEL TOPLAM, iki haneli yıl', () => {
  const g = R.parseReceipt(
    ocr(`
KEYİF CAFE RESTAURANT
Masa: 12
2 x Çay|40,00
Mantı|220,00
TOPLAM|260,00
İSKONTO %10|26,00
GENEL TOPLAM|234,00
14.12.26 20:41`),
    TODAY,
  );
  assert.equal(g.amountKurus, 234_00);
  assert.equal(g.date, '2026-12-14');
  assert.equal(g.merchant, 'Keyif Cafe Restaurant');
  assert.equal(g.category, 'restoran');
});

test('POS slibi: banka adı atlanır, üye işyeri alınır, TUTAR', () => {
  const g = R.parseReceipt(
    ocr(`
GARANTİ BBVA
ÜYE İŞYERİ: ECZANE ŞİFA
SATIŞ
TUTAR: 87,50 TL
16.12.2026`),
    TODAY,
  );
  assert.equal(g.amountKurus, 87_50);
  assert.equal(g.merchant, 'Eczane Şifa');
  assert.equal(g.category, 'saglik');
  assert.equal(g.date, '2026-12-16');
});

test('OCR gürültüsü, etiketsiz fiş, etiketin altındaki tutar', () => {
  assert.equal(R.findTotal(['T0PLAM *42,5O'])?.kurus, 42_50);
  assert.equal(R.findTotal(['TOPLAM', '*1 250,00'])?.kurus, 1_250_00);
  assert.deepEqual(R.findTotal(['KALEM *12,00', 'KALEM *30,50', '7,99']), { kurus: 30_50, confidence: 'dusuk' });
  assert.equal(R.findTotal(['TARİH 15.12.2026']), null);
  assert.deepEqual(R.amountsIn('TARİH 15.12.2026 SAAT 14:32 *9,90'), [{ kurus: 9_90, star: true }]);
  assert.deepEqual(R.amountsIn('ARA TOPLAM 1.234,56 TOPKDV 12.34'), [
    { kurus: 1_234_56, star: false },
    { kurus: 12_34, star: false },
  ]);
  // ARA TOPLAM, TOPLAM'ı geçemez.
  assert.equal(R.findTotal(['ARA TOPLAM *300,00', 'INDIRIM *50,00', 'TOPLAM *250,00'])?.kurus, 250_00);
  assert.equal(R.findTotal(['TOPLAM *250,00', 'ARA TOPLAM *300,00'])?.kurus, 250_00);
});

test('tarih: gelecek, geçersiz ve çok eski tarih alınmaz', () => {
  assert.equal(R.findDate(['20.12.2026'], TODAY), null);
  assert.equal(R.findDate(['31.02.2026', '01.12.2026'], TODAY), '2026-12-01');
  assert.equal(R.findDate(['01.01.2020'], TODAY), null);
  assert.equal(R.findDate(['SKT 10.12.2026', 'TARİH: 11.12.2026'], TODAY), '2026-12-11');
});

test('kategori: önce geçmiş işlemler, yoksa kelimeler, yoksa boş', () => {
  assert.equal(R.guessCategory('Migros', [], [{ note: 'MİGROS', category: 'k-ev' }]), 'k-ev');
  assert.equal(R.guessCategory('Ahmet Usta', ['MOTORİN 40 LT'], []), 'akaryakit');
  assert.equal(R.guessCategory('Bimeks', [], []), null); // BIM kelime olarak geçmiyor
  assert.equal(R.guessCategory('Kırtasiye Dünyası', [], []), null);
});

test('satırlar konumla birleşir; konum yoksa sıra korunur', () => {
  const rows = R.groupRows([
    { text: '*42,50', left: 400, top: 300, right: 480, bottom: 330 },
    { text: 'TOPLAM', left: 20, top: 302, right: 140, bottom: 331 },
    { text: 'MARKET', left: 20, top: 100, right: 140, bottom: 130 },
  ]);
  assert.deepEqual(rows, ['MARKET', 'TOPLAM  *42,50']);
  assert.deepEqual(
    R.groupRows([
      { text: 'A', left: 0, top: 0, right: 0, bottom: 0 },
      { text: 'B', left: 0, top: 0, right: 0, bottom: 0 },
    ]),
    ['A', 'B'],
  );
  assert.deepEqual(R.parseReceipt([], TODAY), { amountKurus: null, date: null, merchant: null, category: null, confidence: null });
});

test('işyeri: "ŞOK" sokak sanılmaz, tutarlı satır işyeri olmaz, adres atlanır', () => {
  assert.equal(R.findMerchant(['ŞOK MARKETLER TİC. A.Ş.', 'TOPLAM  *87,00']), 'Şok Marketler');
  assert.equal(R.findMerchant(['TOPLAM *87,00']), null);
  assert.equal(R.findMerchant(['ATATÜRK MAH. 12. SOK. NO:5', 'KEYİF CAFE']), 'Keyif Cafe');
  assert.equal(R.findMerchant(['GÜNEŞ SOKAĞI 4', 'ECZANE ŞİFA']), 'Eczane Şifa');
});
