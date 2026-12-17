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
  assert.equal(g.amountKurus, 232_40);
  assert.equal(g.date, '2026-12-15');
  assert.equal(g.merchant, 'Migros');
  assert.equal(g.note, 'Migros - Süt 1 lt, Ekmek 350 gr, Deterjan 3 kg');
  assert.equal(g.category, 'market');
  assert.equal(g.confidence, 'yuksek');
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
  assert.deepEqual(R.amountsIn('TARİH 15.12.2026 SAAT 14:32 *9,90'), [{ kurus: 9_90, star: true, unit: false }]);
  assert.deepEqual(R.amountsIn('ARA TOPLAM 1.234,56 TOPKDV 12.34'), [
    { kurus: 1_234_56, star: false, unit: false },
    { kurus: 12_34, star: false, unit: false },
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
  assert.deepEqual(R.parseReceipt([], TODAY), {
    amountKurus: null,
    date: null,
    merchant: null,
    note: null,
    items: [],
    category: null,
    confidence: null,
  });
});

test('işyeri: "ŞOK" sokak sanılmaz, tutarlı satır işyeri olmaz, adres atlanır', () => {
  assert.equal(R.findMerchant(['ŞOK MARKETLER TİC. A.Ş.', 'TOPLAM  *87,00']), 'Şok Marketler');
  assert.equal(R.findMerchant(['TOPLAM *87,00']), null);
  assert.equal(R.findMerchant(['ATATÜRK MAH. 12. SOK. NO:5', 'KEYİF CAFE']), 'Keyif Cafe');
  assert.equal(R.findMerchant(['GÜNEŞ SOKAĞI 4', 'ECZANE ŞİFA']), 'Eczane Şifa');
});

test('açıklama: kayıt no, vergi dairesi, telefon gibi satırlar yazılmaz', () => {
  const g = R.parseReceipt(
    ocr(`
İŞLETME KAYIT NO: 0123456789
BEREKET GIDA PAZARLAMA LTD. ŞTİ.
MERSİS NO 0123456789000015
ÇANKAYA V.D. 1234567890
TEL: 0312 555 44 33
TARİH: 16.12.2026
ZEYTİN 500 GR %1|*120,00
TOPLAM|*120,00`),
    TODAY,
  );
  assert.equal(g.merchant, 'Bereket');
  assert.equal(g.note, 'Bereket - Zeytin 500 gr');
  assert.equal(g.amountKurus, 120_00);
});

test('tartılan ürün: ağırlık açıklamaya, birim fiyat tutara girmez', () => {
  const g = R.parseReceipt(
    ocr(`
YEŞİL MANAV
TARİH 16.12.2026
1,250 KG X 29,90
DOMATES %1|*37,38
TOPLAM|*37,38`),
    TODAY,
  );
  assert.equal(g.amountKurus, 37_38);
  assert.equal(g.note, 'Yeşil Manav - Domates - 29,90 x 1,25 kg = 37,38');
  // Aynı satırda ağırlık, birim fiyat ve tutar
  assert.deepEqual(R.findItems(['ELMA 0,850 KG X 39,90 *33,92']), [{ name: 'Elma', qty: '0,85 kg', unitKurus: 39_90, lineKurus: 33_92 }]);
});

test('akaryakıt: ürün ve litre açıklamada; litre fiyatı tutar değil', () => {
  const g = R.parseReceipt(
    ocr(`
OPET PETROLCÜLÜK A.Ş.
TARİH:03/12/2026
MOTORİN
32,15 LT X 45,90
TOPLAM|*1.475,69`),
    TODAY,
  );
  assert.equal(g.amountKurus, 1_475_69);
  assert.equal(g.note, 'Opet Petrolcülük - Motorin - 45,90 x 32,15 lt = 1.475,69');
  // Etiket okunamasa da birim fiyat seçilmez; "LT FİYATI" satırı birim fiyattır.
  assert.equal(R.findTotal(['LT FİYATI 45,90', '32,15 LT X 45,90', '1.475,69'])?.kurus, 1_475_69);
  assert.equal(R.findTotal(['MOTORİN 45,90 TL/LT', 'TUTAR 820,00'])?.kurus, 820_00);
  // TOPLAM etiketinin altındaki satır bir kalemse tutar oradan alınmaz.
  assert.equal(R.findTotal(['TOPLAM', 'MOTORİN 32,15 LT X 45,90'])?.kurus ?? null, null);
});

test('çok ürünlü fişte ilk ürünler ve kalan sayı; 80 harfi geçmez', () => {
  const items = ['ÇAY 1000 GR', 'ŞEKER 1 KG', 'UN 5 KG', 'MAKARNA', 'PİRİNÇ 1 KG'].map((n, i) => `${n} %1  *${10 + i},00`);
  const note = R.composeNote('Migros', R.findItems(items));
  assert.equal(note, 'Migros - Çay 1000 gr, Şeker 1 kg, Un 5 kg +2 ürün');
  const long = R.composeNote('Çok Uzun Adlı Bir Mahalle Marketi', [
    { name: 'Organik Tam Buğday Ekmeği', qty: null },
    { name: 'Süzme Peynir Tam Yağlı', qty: '1 kg' },
  ]);
  assert.ok(long!.length <= 80, long!);
  assert.equal(R.noteMerchant('Migros - Süt 1 lt'), 'Migros');
});

test('POS slibi: "ÜYE İŞYERİ NO" adı değil, "ÜYE İŞYERİ" satırı adı', () => {
  assert.equal(R.findMerchant(['GARANTİ BBVA', 'ÜYE İŞYERİ NO: 0012345678', 'ÜYE İŞYERİ: KUAFÖR AYŞE', 'TERMİNAL NO: 55']), 'Kuaför Ayşe');
});

test('eğik fotoğraf: tutar kendi etiketinin satırında kalır', () => {
  // 5 derece saat yönünde eğik: sağdaki tutar 300 px sağda ≈ 26 px aşağıda.
  const t = Math.tan((5 * Math.PI) / 180);
  const line = (text: string, x: number, y: number) => ({
    text,
    left: x,
    top: y + x * t,
    right: x + 200,
    bottom: y + x * t + 30,
    angle: 5,
  });
  const rows = R.groupRows([line('TOPKDV', 20, 100), line('*12,00', 320, 100), line('TOPLAM', 20, 135), line('*132,00', 320, 135)]);
  assert.deepEqual(rows, ['TOPKDV  *12,00', 'TOPLAM  *132,00']);
  assert.equal(R.findTotal(rows)?.kurus, 132_00);
});

// Hücreleri verilen konumlarla satır satır kurar: [[metin, sol x], …].
function grid(rows: [string, number][][]): R.OcrLine[] {
  return rows.flatMap((cells, i) =>
    cells.map(([text, x]) => ({ text, left: x, top: 100 + i * 40, right: x + text.length * 14, bottom: 130 + i * 40 })),
  );
}

test('tartı etiketi: başlıklar üstte, değerler altta; tutar TUTAR sütunundan, ağırlık NET sütunundan', () => {
  const g = R.parseReceipt(
    grid([
      [['DANA KIYMA', 40]],
      [
        ['AMB.TAR.', 20],
        ['T.E.T.T.', 160],
        ['B.FİYAT', 300],
        ['NET KG', 430],
        ['TUTAR', 560],
      ],
      [
        ['17.12.26', 20],
        ['20.12.26', 160],
        ['449,90', 300],
        ['0,418', 440],
        ['187,88', 560],
      ],
    ]),
    TODAY,
  );
  assert.equal(g.amountKurus, 187_88);
  assert.equal(g.note, 'Dana Kıyma - 449,90 x 0,418 kg = 187,88');
  assert.equal(g.merchant, null);
  assert.equal(g.date, '2026-12-17'); // T.E.T.T. (20 Aralık) ileri tarih, alınmaz
});

test('tartı etiketi: başlıklar tek satır okunmuş ("T. E. T. T. BFIVAT"), üstte market adı', () => {
  const lines: R.OcrLine[] = [
    { text: 'MİGROS', left: 40, top: 60, right: 160, bottom: 90 },
    { text: 'BEYAZ PEYNİR', left: 40, top: 100, right: 260, bottom: 130 },
    { text: 'T. E. T. T. BFIVAT NET KG TUTAR', left: 20, top: 140, right: 454, bottom: 170 },
    { text: '25.12.26', left: 20, top: 180, right: 130, bottom: 210 },
    { text: '289,90', left: 170, top: 180, right: 260, bottom: 210 },
    { text: '0,500', left: 290, top: 180, right: 360, bottom: 210 },
    { text: '144,95', left: 380, top: 180, right: 460, bottom: 210 },
  ];
  const g = R.parseReceipt(lines, TODAY);
  assert.equal(g.amountKurus, 144_95);
  assert.equal(g.note, 'Migros - Beyaz Peynir - 289,90 x 0,5 kg = 144,95');
  assert.equal(g.category, 'market');
});

test('tartı etiketi: değerler satır içinde ("NET: 1,253 KG", "B.FİYAT: 149,90 TL/KG")', () => {
  const g = R.parseReceipt(
    ocr(`
TAVUK GÖĞÜS
NET: 1,253 KG
B.FİYAT: 149,90 TL/KG
TUTAR: 187,82 TL
T.E.T.T: 19.12.2026`),
    TODAY,
  );
  assert.equal(g.amountKurus, 187_82);
  assert.equal(g.note, 'Tavuk Göğüs - 149,90 x 1,253 kg = 187,82');
});

test('fatura tablosu: başlık sütunları değil ÖDENECEK TUTAR esas', () => {
  const g = R.parseReceipt(
    grid([
      [['TEKNOSA İÇ VE DIŞ TİC. A.Ş.', 20]],
      [
        ['MİKTAR', 200],
        ['B.FİYAT', 320],
        ['TUTAR', 460],
      ],
      [
        ['KULAKLIK', 20],
        ['1', 210],
        ['499,00', 320],
        ['499,00', 460],
      ],
      [
        ['KILIF', 20],
        ['1', 210],
        ['701,00', 320],
        ['701,00', 460],
      ],
      [
        ['ÖDENECEK TUTAR', 20],
        ['1.200,00', 460],
      ],
    ]),
    TODAY,
  );
  assert.equal(g.amountKurus, 1_200_00);
  assert.equal(g.merchant, 'Teknosa');
});

// Kullanıcının gönderdiği gerçek etiket (Çitlekçi, tartılı kabak çekirdeği). Fotoğraf 90° yan çekilmiş:
// satırlar dikey; ML Kit her satırın eğimini +90° verir.
function rotated90(rows: [string, number][][]): R.OcrLine[] {
  // Dik konumdaki (x, y) → fotoğrafta (W - y, x): saat yönünde 90°.
  const W = 2000;
  return rows.flatMap((cells, i) =>
    cells.map(([text, x]) => {
      const y = 300 + i * 70;
      const w = text.length * 22;
      const h = 40;
      return { text, left: W - (y + h), top: x, right: W - y, bottom: x + w, angle: 90, width: w, height: h };
    }),
  );
}

test('gerçek tartı etiketi (yan çekilmiş): Çitlekçi - Kabak Çekirdeği - 0,488 kg, tutar 187,88', () => {
  const upright: [string, number][][] = [
    [['Çitlekçi', 500]],
    [['KABAK CEKIRDEGI SUTL', 120]],
    [
      ['T.E.T.T.', 120],
      ['09-04-27', 420],
      ['İŞLETME KAYIT NO', 700],
    ],
    [['TR-19-K-009628', 700]],
    [
      ['B FİYAT', 120],
      ['NET AĞIRLIK', 420],
      ['TUTAR', 760],
    ],
    [
      ['385.00', 120],
      ['0,488', 440],
      ['187,88', 740],
    ],
    [['citlekci.com.tr', 700]],
    [['2 7550031 004888', 120]],
  ];
  const g = R.parseReceipt(rotated90(upright), TODAY);
  assert.equal(g.amountKurus, 187_88);
  assert.equal(g.note, 'Çitlekçi - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
  assert.equal(g.date, null); // T.E.T.T. ileri tarih; form bugünü kullanır
  assert.equal(g.category, 'market');
  // Logo okunamazsa işyeri adı internet adresinden
  const noLogo = R.parseReceipt(rotated90(upright.slice(1)), TODAY);
  assert.equal(noLogo.note, 'Citlekci - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
  // Dik çekilmiş hali de aynı sonucu verir
  assert.equal(R.parseReceipt(grid(upright), TODAY).note, 'Çitlekçi - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
});

test('gerçek etiket (Çitlekçi): yan çekilmiş fotoğraf, TUTAR altındaki tutar, ağırlık, web adresinden işyeri', () => {
  // Fotoğraftaki konumlar (etiket 90° dönük: satırlar dikey, yazı yukarıdan aşağı akıyor).
  const L = (text: string, left: number, right: number, top: number, bottom: number): R.OcrLine => ({
    text,
    left,
    right,
    top,
    bottom,
    angle: 90,
  });
  const lines = [
    L('KABAK CEKIRDEGI SUTL', 1035, 1110, 170, 1010),
    L('T. E. T. T.', 970, 1000, 170, 400),
    L('09-04-27', 970, 1000, 540, 680),
    L('İŞLETME KAYIT NO', 970, 1000, 830, 1120),
    L('TR-19-K-009628', 925, 955, 830, 1120),
    L('B FİYAT', 880, 910, 170, 330),
    L('NET AĞIRLIK', 875, 910, 560, 850),
    L('385.00', 785, 855, 170, 370),
    L('0,488', 785, 850, 600, 780),
    L('TUTAR', 785, 850, 900, 1080),
    L('187,88', 610, 760, 730, 1080),
    L('citlekci.com.tr', 520, 560, 680, 1150),
    L('2 755031 004888 3', 455, 490, 170, 1060),
  ];
  const g = R.parseReceipt(lines, TODAY);
  assert.equal(g.amountKurus, 187_88);
  assert.equal(g.note, 'Citlekci - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
  assert.equal(g.date, null); // T.E.T.T. 2027: ileri tarih
  assert.equal(g.category, 'market');
  // Logo da okunduysa aynı sonuç
  const withLogo = R.parseReceipt([L('Citlekci', 1150, 1230, 500, 760), ...lines], TODAY);
  assert.equal(withLogo.note, 'Citlekci - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
  assert.equal(withLogo.amountKurus, 187_88);
  // Ters yönde (yazı aşağıdan yukarı, -90°) çekilse de
  const flipped = lines.map((l) => ({
    ...l,
    left: 1300 - l.right,
    right: 1300 - l.left,
    top: 1300 - l.bottom,
    bottom: 1300 - l.top,
    angle: -90,
  }));
  const f = R.parseReceipt(flipped, TODAY);
  assert.equal(f.amountKurus, 187_88);
  assert.equal(f.note, 'Citlekci - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
});

test('yanlış bölünen kelime birleşir: "CEK IRDEGI" → "CEKIRDEGI" (eşit aralıklı etiket yazısı)', () => {
  // Harf hücresi 20 px; gerçek boşluk ≈ 24 px, ince I'nın yanındaki sahte boşluk ≈ 8 px.
  const words = [
    { text: 'KABAK', s: 0, e: 96 },
    { text: 'CEK', s: 120, e: 176 },
    { text: 'IRDEGI', s: 184, e: 296 },
    { text: 'SUTL', s: 320, e: 396 },
  ];
  assert.equal(R.lineText({ text: 'KABAK CEK IRDEGI SUTL', left: 0, top: 0, right: 400, bottom: 30, words }), 'KABAK CEKIRDEGI SUTL');
  // Gerçek kelime ayrımları dokunulmaz (boşluklar eşit)
  const even = [
    { text: 'TAVUK', s: 0, e: 96 },
    { text: 'INCIK', s: 120, e: 216 },
    { text: 'IZGARA', s: 240, e: 356 },
  ];
  assert.equal(R.lineText({ text: 'TAVUK INCIK IZGARA', left: 0, top: 0, right: 400, bottom: 30, words: even }), 'TAVUK INCIK IZGARA');
  // Kelime konumu yoksa metin olduğu gibi
  assert.equal(R.lineText({ text: 'CEK IRDEGI', left: 0, top: 0, right: 1, bottom: 1 }), 'CEK IRDEGI');
});

test('telefondaki okuma: başlık satırı eşleşmese de "NET AĞIRLIK" varsa 0,488 ağırlıktır', () => {
  // Satırlar beklenmedik gruplanmış: başlık ile değerler aynı satırda, tutar ayrı.
  const g = R.parseReceipt(
    ocr(`
KABAK CEKIRDEGI SUTL
T. E. T. T. 09-04-27 İŞLETME KAYIT NO
B FİYAT 385.00 NET AĞIRLIK 0,488 TUTAR
TR-19-K-009628
187,88
citlekci.com.tr`),
    TODAY,
  );
  assert.equal(g.amountKurus, 187_88);
  assert.equal(g.note, 'Citlekci - Kabak Cekirdegi Sutl - 385,00 x 0,488 kg = 187,88');
  assert.equal(R.inlineWeight(['TOPLAM 1.250', 'ŞEKER 1,000']), null); // NET/AĞIRLIK/KG yok
});

test('birim fiyat açıklamada: tutmuyorsa (yanlış okuma) yazılmaz, gramda kilo fiyatı, sığmazsa kısalır', () => {
  // 38,50 x 0,488 = 18,79 ≠ 187,88: birim fiyat yanlış okunmuş, yalnızca ağırlık.
  assert.equal(R.composeNote('Citlekci', [{ name: 'Kabak', qty: '0,488 kg', unitKurus: 38_50 }], 187_88), 'Citlekci - Kabak - 0,488 kg');
  // Tutar bilinmiyorsa eşitliksiz.
  assert.equal(R.composeNote(null, [{ name: 'Kabak', qty: '0,488 kg', unitKurus: 385_00 }]), 'Kabak - 385,00 x 0,488 kg');
  // 250 gr, kilo fiyatı 400,00 → 100,00.
  assert.equal(
    R.composeNote('Bakkal', [{ name: 'Lokum', qty: '250 gr', unitKurus: 400_00 }], 100_00),
    'Bakkal - Lokum - 400,00 x 250 gr = 100,00',
  );
  const long = R.composeNote(
    'Çok Uzun Adlı Bir Mahalle Kuruyemişçisi',
    [{ name: 'Kavrulmuş Fındık İçi', qty: '1,25 kg', unitKurus: 1_200_00 }],
    1_500_00,
  );
  assert.equal(long, 'Çok Uzun Adlı Bir Mahalle Kuruyemişçisi - Kavrulmuş Fındık İçi - 1,25 kg');
  assert.equal(R.kurusText(1_475_69), '1.475,69');
  assert.equal(R.inlineUnitPrice(['B FİYAT 385.00 NET AĞIRLIK 0,488 TUTAR']), 385_00);
});
