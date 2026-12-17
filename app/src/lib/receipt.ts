/**
 * Fiş fotoğrafından okunan metni anlamlandırır: toplam tutar, tarih, işyeri, tahmini kategori.
 * Saf; metin tanıma telefonda yapılır (ML Kit, `modules/akce-ocr`), buraya yalnızca satırlar ve konumları gelir.
 *
 * Türk fişlerinin (ÖKC/yazar kasa, POS slibi, restoran adisyonu) ortak yapısı:
 *   işyeri adı ve adresi üstte; "TARİH 15.12.2026"; kalemler "*32,50"; "TOPKDV"; "TOPLAM *42,50";
 *   ödeme satırı "KREDİ KARTI *42,50" ya da "NAKİT". Tutar ile etiketi çoğu zaman ayrı sütunda okunur,
 *   bu yüzden satırlar önce aynı yükseklikte olanlar birleştirilerek sıralanır.
 */

export type OcrLine = { text: string; left: number; top: number; right: number; bottom: number };

export type ReceiptGuess = {
  amountKurus: number | null;
  date: string | null;
  merchant: string | null;
  category: string | null;
  /** yüksek: toplam etiketi bulundu ve ödeme satırı doğruluyor; orta: etiket bulundu; düşük: tahmin. */
  confidence: 'yuksek' | 'orta' | 'dusuk' | null;
};

/** Büyük harf, Türkçe harfler sadeleşmiş: "Kredi Kartı" → "KREDI KARTI". Karşılaştırma için. */
export function foldUpper(s: string): string {
  return s
    .toLocaleUpperCase('tr-TR')
    .replace(/İ/g, 'I')
    .replace(/Ş/g, 'S')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C')
    .replace(/[ÂÀÁÄ]/g, 'A')
    .replace(/[ÎÌÍÏ]/g, 'I')
    .replace(/[ÛÙÚ]/g, 'U')
    .replace(/[ÊÈÉË]/g, 'E')
    .replace(/[ÔÒÓ]/g, 'O');
}

/** Aynı yükseklikteki satırları (etiket solda, tutar sağda) tek satırda birleştirir; yukarıdan aşağı sıralı. */
export function groupRows(lines: OcrLine[]): string[] {
  const clean = lines.filter((l) => l.text.trim() !== '');
  const hasBoxes = clean.some((l) => l.bottom > l.top);
  if (!hasBoxes) return clean.map((l) => l.text.trim());
  const sorted = [...clean].sort((a, b) => a.top + a.bottom - (b.top + b.bottom));
  const rows: { cy: number; h: number; items: OcrLine[] }[] = [];
  for (const l of sorted) {
    const cy = (l.top + l.bottom) / 2;
    const h = Math.max(1, l.bottom - l.top);
    const row = rows.find((r) => Math.abs(r.cy - cy) <= 0.5 * Math.min(h, r.h));
    if (row) {
      row.items.push(l);
      row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length;
    } else rows.push({ cy, h, items: [l] });
  }
  return rows
    .sort((a, b) => a.cy - b.cy)
    .map((r) =>
      r.items
        .sort((a, b) => a.left - b.left)
        .map((i) => i.text.trim())
        .join('  '),
    );
}

// Geriye bakan eşleşme yok (Hermes uyumu): öndeki karakter 1. grupta.
const DATE_RE = /(^|[^\d])(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/g;
// Tutar: isteğe bağlı *, binlik ayraçlı ya da düz tam kısım, virgül ya da nokta, iki hane. Arkasından rakam gelmez.
const AMOUNT_RE = /(\*)?\s?((?:\d{1,3}(?:[.' ]\d{3})+|\d{1,7})\s?[,.]\s?\d{2})(?![.,]?\d)/g;
const MAX_KURUS = 1_000_000_00;

export type Amount = { kurus: number; star: boolean };

/** Satırdaki tutarlar. Tarih ve saat önce silinir ("15.12.2026" tutar sanılmasın). */
export function amountsIn(row: string): Amount[] {
  const fixed = row
    .replace(DATE_RE, '$1 ')
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ')
    // Rakamın yanındaki O/o sıfır okunur ("42,5O", "1O0,00").
    .replace(/(\d[.,]?)[Oo]/g, (_, a: string) => `${a}0`)
    .replace(/(\d[.,]?)[Oo]/g, (_, a: string) => `${a}0`)
    .replace(/[Oo](?=\d)/g, '0');
  const out: Amount[] = [];
  for (const m of fixed.matchAll(AMOUNT_RE)) {
    const raw = m[2].replace(/\s/g, '');
    const dec = raw.slice(-2);
    const int = raw.slice(0, -3).replace(/[.' ]/g, '');
    const kurus = Number(int) * 100 + Number(dec);
    if (Number.isFinite(kurus) && kurus > 0 && kurus <= MAX_KURUS) out.push({ kurus, star: !!m[1] });
  }
  return out;
}

type Label = { re: RegExp; score: number };
// Sırası önemli değil; en yüksek puanlı etiket kazanır. Eşitlikte alttaki (son) satır.
const LABELS: Label[] = [
  { re: /GENEL\s*T[O0]P[L1I]AM/, score: 100 },
  { re: /ODENECEK(\s*TUTAR)?/, score: 95 },
  { re: /(^|[^A-Z])T[O0]P[L1I]A[MN](?!\s*KDV)/, score: 90 },
  { re: /(SATIS\s*)?TUTAR(I)?(?!\s*KDV)/, score: 70 },
  { re: /(KREDI\s*KART|K\.?\s*KART|BANKA\s*KART|KART\s*ILE|POS)/, score: 65 },
  { re: /ARA\s*T[O0]P[L1I]AM/, score: 50 },
  { re: /NAKIT/, score: 40 },
];
const NOT_TOTAL = /(TOPKDV|T[O0]P\s*KDV|KDV\s*T[O0]P|T[O0]P[L1I]AM\s*KDV|INDIRIM|ISKONTO|PARA\s*USTU|BAKIYE|PUAN|ADET|MIKTAR)/;
const PAYMENT = /(KREDI\s*KART|K\.?\s*KART|BANKA\s*KART|NAKIT|POS)/;

function labelScore(folded: string): number {
  if (NOT_TOTAL.test(folded)) return 0;
  let best = 0;
  for (const l of LABELS) if (l.re.test(folded)) best = Math.max(best, l.score);
  // "ARA TOPLAM" hem ARA TOPLAM hem TOPLAM'a uyar: alt puanda kalsın.
  if (/ARA\s*T[O0]P[L1I]AM/.test(folded)) best = Math.min(best, 50);
  return best;
}

export function findTotal(rows: string[]): { kurus: number; confidence: 'yuksek' | 'orta' | 'dusuk' } | null {
  const folded = rows.map(foldUpper);
  const amounts = rows.map(amountsIn);
  let best: { score: number; kurus: number; row: number } | null = null;
  folded.forEach((f, i) => {
    const score = labelScore(f);
    if (!score) return;
    // Tutar aynı satırda yoksa bir alttakine bak (etiket üstte, tutar altta basılmış olabilir).
    let a = amounts[i];
    let s = score;
    if (a.length === 0 && i + 1 < rows.length && !labelScore(folded[i + 1])) {
      a = amounts[i + 1];
      s -= 5;
    }
    if (a.length === 0) return;
    const kurus = a[a.length - 1].kurus; // satırın en sağındaki tutar
    if (!best || s > best.score || (s === best.score && i > best.row)) best = { score: s, kurus, row: i };
  });
  if (best) {
    const b = best as { score: number; kurus: number; row: number };
    const confirmed = folded.some((f, i) => i !== b.row && PAYMENT.test(f) && amounts[i].some((x) => x.kurus === b.kurus));
    return { kurus: b.kurus, confidence: b.score >= 90 && confirmed ? 'yuksek' : b.score >= 65 ? 'orta' : 'dusuk' };
  }
  // Etiket yok: yıldızlı tutarların, yoksa bütün tutarların en büyüğü.
  const all = amounts.flat();
  const pool = all.some((x) => x.star) ? all.filter((x) => x.star) : all;
  if (pool.length === 0) return null;
  return { kurus: Math.max(...pool.map((x) => x.kurus)), confidence: 'dusuk' };
}

/** Fişteki tarih ("TARİH" satırındaki önce); bugünden sonraki ya da iki yıldan eski tarih alınmaz. */
export function findDate(rows: string[], today: string): string | null {
  const found: { date: string; tagged: boolean }[] = [];
  for (const row of rows) {
    const tagged = /TAR[I1]H/.test(foldUpper(row));
    for (const m of row.matchAll(DATE_RE)) {
      const d = Number(m[2]);
      const mo = Number(m[3]);
      const y = m[4].length === 2 ? 2000 + Number(m[4]) : Number(m[4]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const back = `${Number(today.slice(0, 4)) - 2}${today.slice(4)}`;
      if (iso > today || iso < back) continue;
      if (new Date(`${iso}T12:00:00`).getDate() !== d) continue; // 31 Şubat gibi
      found.push({ date: iso, tagged });
    }
  }
  return (found.find((f) => f.tagged) ?? found[0])?.date ?? null;
}

const SKIP_ROW =
  /^(GARANTI|AKBANK|YAPI\s*KREDI|IS\s*BANKASI|ZIRAAT|VAKIF|HALKBANK|QNB|DENIZBANK|ING|TEB|ENPARA|KUVEYT|ALBARAKA|SEKERBANK|FIS|BILGI\s*FISI|E-?ARSIV|E-?FATURA|FATURA|TARIH|SAAT|NO\b|TEL|VKN|TCKN|V\.?\s*D|VERGI|MERSIS|ADRES|HOS\s*GELDINIZ|TESEKKUR|KASIYER|KASA|POS|SATIS|MUSTERI|SIPARIS|MASA|ADISYON|WWW|HTTP)/;
// Adres satırı. Türkçe harfleriyle büyütülmüş satıra uygulanır: "ŞOK" market adı "SOK." (sokak) sanılmasın.
const ADDRESS = /\b(MAH|CAD|SOK|SK|BULV|KAT|APT|PK)\b|NO\s*:|DA[İI]RE|[İI]LÇE|MAHALLES|CADDES|SOKA[KĞ]|BULVAR/;
const COMPANY_TAIL = new Set([
  'AS',
  'A.S',
  'A.S.',
  'LTD',
  'LTD.',
  'STI',
  'STI.',
  'SAN',
  'SAN.',
  'TIC',
  'TIC.',
  'VE',
  'TICARET',
  'SANAYI',
  'LIMITED',
  'SIRKETI',
  'ANONIM',
  'MAGAZACILIK',
  'MAGAZALARI',
  'PAZARLAMA',
  'GIDA',
  'HIZMETLERI',
  'TURIZM',
  'INSAAT',
  'IC',
  'DIS',
  'SUBESI',
  'SB',
  'SB.',
]);

/** İşyeri adı: üstteki ilk anlamlı satır, şirket eki atılmış ("MİGROS TİCARET A.Ş." → "Migros"). */
export function findMerchant(rows: string[]): string | null {
  // POS slibinde üstte banka adı yazar; işyeri "ÜYE İŞYERİ: …" satırındadır.
  for (const row of rows) {
    const m = foldUpper(row).match(/UYE\s*IS\s*YERI\s*(ADI)?\s*:?\s*/);
    if (m && m.index !== undefined) {
      const rest = row.slice(m.index + m[0].length).trim();
      if (rest.length >= 2) return findMerchant([rest]);
    }
  }
  for (const row of rows.slice(0, 6)) {
    const f = foldUpper(row).trim();
    const letters = (f.match(/[A-Z]/g) ?? []).length;
    const digits = (f.match(/\d/g) ?? []).length;
    if (letters < 3 || digits > letters || SKIP_ROW.test(f) || ADDRESS.test(row.toLocaleUpperCase('tr-TR'))) continue;
    // Tutarlı satır (TOPLAM *87,00, ürün satırı) işyeri adı değildir.
    if (amountsIn(row).length > 0) continue;
    const words = row.trim().split(/\s+/);
    const keep: string[] = [];
    for (const w of words) {
      if (keep.length > 0 && COMPANY_TAIL.has(foldUpper(w).replace(/[,]/g, ''))) break;
      keep.push(w);
    }
    const name = keep
      .join(' ')
      .replace(/[*#=_|]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR'))
      .join(' ')
      .slice(0, 40)
      .trim();
    if (name.length >= 2) return name;
  }
  return null;
}

const CATEGORY_WORDS: [string, string[]][] = [
  [
    'akaryakit',
    [
      'SHELL',
      'OPET',
      'BP',
      'PETROL OFISI',
      'TOTAL',
      'TOTALENERGIES',
      'AYTEMIZ',
      'ALPET',
      'LUKOIL',
      'AKARYAKIT',
      'BENZIN',
      'MOTORIN',
      'DIZEL',
      'KURSUNSUZ',
      'LPG',
      'OTOGAZ',
    ],
  ],
  [
    'market',
    [
      'MIGROS',
      'A101',
      'BIM',
      'SOK',
      'CARREFOUR',
      'CARREFOURSA',
      'MACROCENTER',
      'FILE',
      'HAKMAR',
      'METRO',
      'BIZIM TOPTAN',
      'MARKET',
      'SUPERMARKET',
      'GROSS',
      'BAKKAL',
      'MANAV',
      'KASAP',
      'TARIM KREDI',
    ],
  ],
  [
    'restoran',
    [
      'RESTORAN',
      'RESTAURANT',
      'CAFE',
      'KAFE',
      'KAHVE',
      'COFFEE',
      'STARBUCKS',
      'BURGER',
      'DONER',
      'PIDE',
      'LOKANTA',
      'KEBAP',
      'KEBAB',
      'PIZZA',
      'BAKLAVA',
      'PASTANE',
      'SIMIT',
      'BOREK',
      'MANTI',
      'CORBA',
      'ADISYON',
    ],
  ],
  ['saglik', ['ECZANE', 'ECZANESI', 'HASTANE', 'HASTANESI', 'KLINIK', 'POLIKLINIK', 'OPTIK']],
  ['giyim', ['LC WAIKIKI', 'DEFACTO', 'KOTON', 'ZARA', 'MAVI', 'BOYNER', 'FLO', 'KIGILI', 'COLINS', 'NETWORK', 'TEKSTIL', 'AYAKKABI']],
  ['teknoloji', ['MEDIAMARKT', 'MEDIA MARKT', 'TEKNOSA', 'VATAN BILGISAYAR', 'ELEKTRONIK', 'BILGISAYAR']],
];

/**
 * Tahmini kategori. Önce geçmiş: aynı işyeri notlu son işlemin kategorisi. Sonra işyeri adı ve
 * fişteki kelimeler (akaryakıt fişinde "MOTORİN" gibi). Bulamazsa null; kullanıcı seçer.
 */
export function guessCategory(
  merchant: string | null,
  rows: string[],
  history: { note: string | null; category: string }[],
): string | null {
  if (merchant) {
    const m = foldUpper(merchant).trim();
    const prev = history.find((h) => h.note && foldUpper(h.note).trim() === m);
    if (prev) return prev.category;
  }
  const hay = ` ${foldUpper([merchant ?? '', ...rows.slice(0, 25)].join(' ')).replace(/[^A-Z0-9& ]+/g, ' ')} `;
  for (const [cat, words] of CATEGORY_WORDS) if (words.some((w) => hay.includes(` ${w} `))) return cat;
  return null;
}

export function parseReceipt(lines: OcrLine[], today: string, history: { note: string | null; category: string }[] = []): ReceiptGuess {
  const rows = groupRows(lines);
  const total = findTotal(rows);
  const merchant = findMerchant(rows);
  return {
    amountKurus: total?.kurus ?? null,
    date: findDate(rows, today),
    merchant,
    category: guessCategory(merchant, rows, history),
    confidence: total?.confidence ?? null,
  };
}
