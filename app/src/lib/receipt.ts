/**
 * Fiş fotoğrafından okunan metni anlamlandırır: toplam tutar, tarih, işyeri, tahmini kategori.
 * Saf; metin tanıma telefonda yapılır (ML Kit, `modules/akce-ocr`), buraya yalnızca satırlar ve konumları gelir.
 *
 * Türk fişlerinin (ÖKC/yazar kasa, POS slibi, restoran adisyonu) ortak yapısı:
 *   işyeri adı ve adresi üstte; "TARİH 15.12.2026"; kalemler "*32,50"; "TOPKDV"; "TOPLAM *42,50";
 *   ödeme satırı "KREDİ KARTI *42,50" ya da "NAKİT". Tutar ile etiketi çoğu zaman ayrı sütunda okunur,
 *   bu yüzden satırlar önce aynı yükseklikte olanlar birleştirilerek sıralanır.
 */

/** angle: satırın eğimi (derece, saat yönü artı); fotoğraf eğik çekildiyse satırlar buna göre düzeltilir. */
export type OcrLine = {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Satırın eğimi (derece). Yan çekilmiş fotoğrafta ±90. */
  angle?: number;
  /** Döndürülmemiş satırın yazı yüksekliği ve uzunluğu (köşe noktalarından). */
  height?: number;
  width?: number;
  /** Kelimeler ve satır boyunca başı/sonu (piksel). */
  words?: { text: string; s: number; e: number }[];
};

/**
 * Satır metni; yanlış bölünmüş kelimeler birleşmiş. Eşit aralıklı etiket yazısında ince harflerin (I, 1, l)
 * çevresi boşluk sanılır: "CEK IRDEGI". Aradaki boşluk satırdaki diğer boşlukların yarısından darsa ve bir
 * yanında ince harf varsa kelime ayrımı değildir.
 */
export function lineText(l: OcrLine): string {
  const w = (l.words ?? []).filter((x) => x.text.trim() !== '');
  if (w.length < 3) return l.text.trim();
  const gaps = w.slice(1).map((x, i) => x.s - w[i].e);
  const med = median(gaps);
  if (!(med > 0)) return l.text.trim();
  const narrow = /^[IİıiIl1|!]/;
  let out = w[0].text;
  for (let i = 1; i < w.length; i++) {
    const g = gaps[i - 1];
    const glue = g < 0.5 * med && (narrow.test(w[i].text) || /[IİıiIl1|!]$/.test(w[i - 1].text));
    out += (glue ? '' : ' ') + w[i].text;
  }
  return out;
}

export type ReceiptGuess = {
  amountKurus: number | null;
  date: string | null;
  merchant: string | null;
  /** Açıklama: "Firma - Ürün - 1,25 kg" ya da "Firma - Ürün 1, Ürün 2 +3 ürün". */
  note: string | null;
  items: ReceiptItem[];
  category: string | null;
  /** yüksek: toplam etiketi bulundu ve ödeme satırı doğruluyor; orta: etiket bulundu; düşük: tahmin. */
  confidence: 'yuksek' | 'orta' | 'dusuk' | null;
};

/** unitKurus: birim fiyat ("385,00" TL/KG), lineKurus: o kalemin tutarı. Açıklamada "385,00 x 0,488 kg = 187,88" olur. */
export type ReceiptItem = { name: string; qty: string | null; unitKurus?: number; lineKurus?: number };

/**
 * Kelimeyi baş harfi büyük yazar. Satırda hiç Türkçe harf yoksa yazıcı Türkçe harf basamıyordur:
 * "CEKIRDEGI" → "Cekirdegi" (I → i; Türkçe kuralla "Cekırdegı" olurdu). Türkçe harf varsa Türkçe kural.
 */
export function titleWord(w: string, context: string): string {
  const ascii = !/[İŞĞÜÖÇışğüöç]/.test(context);
  if (!ascii) return w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR');
  // Ünlü uyumu: I'nın önündeki (yoksa arkasındaki) ünlü kalınsa (A, O, U) ı, inceyse i. "KIYMA" → Kıyma, "CEKIRDEGI" → Cekirdegi.
  const up = w.toUpperCase();
  const vowel = (c: string) => 'AEIOU'.includes(c);
  let out = '';
  for (let k = 0; k < up.length; k++) {
    const c = up[k];
    if (c !== 'I') {
      out += k === 0 ? c : c.toLowerCase();
      continue;
    }
    let ref = '';
    for (let j = k - 1; j >= 0 && !ref; j--) if (vowel(up[j]) && up[j] !== 'I') ref = up[j];
    for (let j = k + 1; j < up.length && !ref; j++) if (vowel(up[j]) && up[j] !== 'I') ref = up[j];
    const dotless = ref === 'A' || ref === 'O' || ref === 'U';
    out += k === 0 ? (dotless ? 'I' : 'İ') : dotless ? 'ı' : 'i';
  }
  return out;
}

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

/** Ortanca değer. */
function median(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : 0;
}

/**
 * Aynı yükseklikteki satırları (etiket solda, tutar sağda) tek satırda birleştirir; yukarıdan aşağı sıralı.
 * Fotoğraf eğikse önce satırların ortanca eğimi kadar geri döndürülür: yoksa sağdaki tutar alt satıra kayar.
 */
/** Satırdaki bir okuma parçası: metni ve (düzeltilmiş) yatay konumu. Konum yoksa x0 = x1 = sıra numarası. */
export type Cell = { text: string; x0: number; x1: number };
export type GridRow = { text: string; cells: Cell[] };

export function groupRowItems(lines: OcrLine[]): GridRow[] {
  const clean = lines.filter((l) => l.text.trim() !== '').map((l) => ({ ...l, text: lineText(l) }));
  const hasBoxes = clean.some((l) => l.bottom > l.top);
  if (!hasBoxes) return clean.map((l, i) => ({ text: l.text.trim(), cells: [{ text: l.text.trim(), x0: i, x1: i }] }));
  const angles = clean.filter((l) => typeof l.angle === 'number' && Number.isFinite(l.angle)).map((l) => l.angle!);
  const theta = (median(angles) * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const sideways = Math.abs(sin) > 0.7;
  const pts = clean.map((l) => {
    const x = (l.left + l.right) / 2;
    const y = (l.top + l.bottom) / 2;
    const xr = x * cos + y * sin;
    // Yan dönmüş satırda kutunun eni yazı yüksekliği, boyu satır uzunluğudur.
    const boxW = l.right - l.left;
    const boxH = l.bottom - l.top;
    const len = l.width ?? (sideways ? boxH : boxW * Math.abs(cos));
    const h = l.height ?? (sideways ? boxW : boxH * Math.max(0.5, Math.abs(cos)));
    return { l, x: xr, x0: xr - len / 2, x1: xr + len / 2, cy: -x * sin + y * cos, h: Math.max(1, h) };
  });
  pts.sort((a, b) => a.cy - b.cy);
  const rows: { cy: number; h: number; items: typeof pts }[] = [];
  for (const p of pts) {
    const row = rows.find((r) => Math.abs(r.cy - p.cy) <= 0.5 * Math.min(p.h, r.h));
    if (row) {
      row.items.push(p);
      row.cy = (row.cy * (row.items.length - 1) + p.cy) / row.items.length;
    } else rows.push({ cy: p.cy, h: p.h, items: [p] });
  }
  return rows
    .sort((a, b) => a.cy - b.cy)
    .map((r) => {
      const items = r.items.sort((a, b) => a.x - b.x);
      return {
        text: items.map((i) => i.l.text.trim()).join('  '),
        cells: items.map((i) => ({ text: i.l.text.trim(), x0: i.x0, x1: i.x1 })),
      };
    });
}

/**
 * Aynı yükseklikteki satırları (etiket solda, tutar sağda) tek satırda birleştirir; yukarıdan aşağı sıralı.
 * Fotoğraf eğikse önce satırların ortanca eğimi kadar geri döndürülür: yoksa sağdaki tutar alt satıra kayar.
 */
export function groupRows(lines: OcrLine[]): string[] {
  return groupRowItems(lines).map((r) => r.text);
}

// Geriye bakan eşleşme yok (Hermes uyumu): öndeki karakter 1. grupta.
const DATE_RE = /(^|[^\d])(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/g;
// Tutar: isteğe bağlı *, binlik ayraçlı ya da düz tam kısım, virgül ya da nokta, iki hane. Arkasından rakam gelmez.
const AMOUNT_RE = /(\*)?\s?((?:\d{1,3}(?:[.' ]\d{3})+|\d{1,7})\s?[,.]\s?\d{2})(?![.,]?\d)/g;
const MAX_KURUS = 1_000_000_00;

/** unit: birim fiyat ("32,15 LT X 45,90", "29,90 TL/KG", "BİRİM FİYAT 45,90"): asla toplam sayılmaz. */
export type Amount = { kurus: number; star: boolean; unit: boolean };

const UNIT_ROW = /BIRIM|B\.?\s*F[I1][YV]AT|FIYAT/;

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
  const unitRow = UNIT_ROW.test(foldUpper(fixed));
  for (const m of fixed.matchAll(AMOUNT_RE)) {
    const raw = m[2].replace(/\s/g, '');
    const dec = raw.slice(-2);
    const int = raw.slice(0, -3).replace(/[.' ]/g, '');
    const kurus = Number(int) * 100 + Number(dec);
    if (!Number.isFinite(kurus) || kurus <= 0 || kurus > MAX_KURUS) continue;
    const star = !!m[1];
    const at = m.index ?? 0;
    const before = fixed.slice(Math.max(0, at - 4), at);
    const after = fixed.slice(at + m[0].length, at + m[0].length + 10);
    // "32,15 LT", "1,25 KG": miktar, tutar değil.
    if (!star && /^\s*(KG|KGR|GR|G|LT|L|ML|AD|ADET|LITRE)\b/i.test(after)) continue;
    const unit =
      !star &&
      (/[Xx×@]\s*$/.test(before) ||
        /^\s*(TL|₺)?\s*\/\s*[A-Za-zİıŞşĞğÜüÖöÇç]/.test(after) ||
        /^\s*(TL|₺)?\s*(\/|PER\b)/i.test(after) ||
        unitRow);
    out.push({ kurus, star, unit });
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

/** En yüksek puanlı etiketin satırdaki bitişi: tutar etiketin sağında (ya da altında) aranır, solundakiler başka sütundur. */
function labelEnd(folded: string): number {
  let best = 0;
  let end = 0;
  for (const l of LABELS) {
    const m = new RegExp(l.re.source).exec(folded);
    if (m && l.score >= best) {
      best = l.score;
      end = (m.index ?? 0) + m[0].length;
    }
  }
  return end;
}

function labelScore(folded: string): number {
  if (NOT_TOTAL.test(folded)) return 0;
  let best = 0;
  for (const l of LABELS) if (l.re.test(folded)) best = Math.max(best, l.score);
  // "ARA TOPLAM" hem ARA TOPLAM hem TOPLAM'a uyar: alt puanda kalsın.
  if (/ARA\s*T[O0]P[L1I]AM/.test(folded)) best = Math.min(best, 50);
  return best;
}

export function findTotal(rows: string[]): { kurus: number; confidence: 'yuksek' | 'orta' | 'dusuk' } | null {
  const r = findTotalScored(rows);
  return r ? { kurus: r.kurus, confidence: r.confidence } : null;
}

function findTotalScored(rows: string[]): { kurus: number; confidence: 'yuksek' | 'orta' | 'dusuk'; score: number } | null {
  const folded = rows.map(foldUpper);
  const amounts = rows.map((r) => amountsIn(r).filter((a) => !a.unit));
  let best: { score: number; kurus: number; row: number } | null = null;
  folded.forEach((f, i) => {
    const score = labelScore(f);
    if (!score) return;
    // Tutar aynı satırda yoksa bir alttakine bak (etiket üstte, tutar altta basılmış olabilir).
    // "385.00  0,488  TUTAR" satırında 385.00 birim fiyat sütunudur: yalnızca etiketin sağındakiler.
    let a = amountsIn(rows[i].slice(labelEnd(f))).filter((x) => !x.unit);
    let s = score;
    // Alt satır başka bir kalem olmamalı: yalnızca tutar (ve TL/yıldız) içersin.
    // Arada tutarsız bir kod satırı ("TR-19-K-009628") olabilir: iki satıra kadar in.
    for (let k = i + 1; a.length === 0 && k <= i + 2 && k < rows.length; k++) {
      if (labelScore(folded[k]) || (folded[k].match(/[A-Z]/g) ?? []).length > 3) break;
      a = amounts[k];
      s -= 5;
    }
    if (a.length === 0) return;
    // Yıldızlı tutar varsa o, yoksa satırın en sağındaki.
    const kurus = (a.filter((x) => x.star).pop() ?? a[a.length - 1]).kurus;
    if (!best || s > best.score || (s === best.score && i > best.row)) best = { score: s, kurus, row: i };
  });
  if (best) {
    const b = best as { score: number; kurus: number; row: number };
    const confirmed = folded.some((f, i) => i !== b.row && PAYMENT.test(f) && amounts[i].some((x) => x.kurus === b.kurus));
    return { kurus: b.kurus, confidence: b.score >= 90 && confirmed ? 'yuksek' : b.score >= 65 ? 'orta' : 'dusuk', score: b.score };
  }
  // Etiket yok: yıldızlı tutarların, yoksa bütün tutarların en büyüğü.
  const all = amounts.flat();
  const pool = all.some((x) => x.star) ? all.filter((x) => x.star) : all;
  if (pool.length === 0) return null;
  return { kurus: Math.max(...pool.map((x) => x.kurus)), confidence: 'dusuk', score: 0 };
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
// Fişin her yerinde olabilen kayıt/iletişim satırları: işyeri adı ya da ürün değildir.
const JUNK_ROW =
  /KAYIT|SICIL|MERSIS|\bV\.?\s*D\b|VERGI|VKN|TCKN|\bTEL\b|TEL\s*:|TELEFON|FAKS|\bFAX\b|WWW|HTTP|\.COM|@|KASIYER|FIS\s*NO|\bZ\s*NO|\bEKU\b|\bOKC\b|BELGE|SERI\s*NO|SIRA\s*NO|TERMINAL|IS\s*YERI\s*NO|BATCH|ONAY\s*KODU|PROVIZYON|\bREF\b|MUHASEBE|ETTN|:/;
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
      // "ÜYE İŞYERİ NO: 123456" işyeri numarasıdır, adı değil.
      const named = rest.length >= 2 && !/^(NO|NUMARA)/.test(foldUpper(rest)) ? findMerchant([rest]) : null;
      if (named) return named;
    }
  }
  for (const row of rows.slice(0, 6)) {
    const f = foldUpper(row).trim();
    const letters = (f.match(/[A-Z]/g) ?? []).length;
    const digits = (f.match(/\d/g) ?? []).length;
    if (
      letters < 3 ||
      digits > letters ||
      digits >= 6 ||
      SKIP_ROW.test(f) ||
      JUNK_ROW.test(f) ||
      ADDRESS.test(row.toLocaleUpperCase('tr-TR'))
    )
      continue;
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
      .map((w) => titleWord(w, row))
      .join(' ')
      .slice(0, 40)
      .trim();
    if (name.length >= 2) return name;
  }
  return null;
}

// Ürün satırında olmayacaklar (toplam, vergi, ödeme, başlık).
const NOT_ITEM =
  /T[O0]P[L1I]AM|KDV|TUTAR|ODENECEK|NAKIT|KART|PARA\s*USTU|INDIRIM|ISKONTO|TARIH|SAAT|FIS|ADISYON|MASA|KASIYER|BAKIYE|PUAN|TESEKKUR|IADE|SATIS|POS\b/;
// Miktar satırı: "1,250 KG X 29,90", "2 AD X 12,50", "32,15 LT X 45,90".
// Üçüncü grup varsa birim fiyattır ("X 29,90").
const QTY_RE = /(\d+(?:[.,]\d{1,3})?)\s*(KG|KGR|GR|G|LT|L|ML|ADET|AD)\b\.?\s*[Xx×*@]\s*((?:\d{1,3}(?:\.\d{3})+|\d{1,6})[.,]\d{2}(?!\d))?/;
const UNIT_NAME: Record<string, string> = { KG: 'kg', KGR: 'kg', GR: 'gr', G: 'gr', LT: 'lt', L: 'lt', ML: 'ml', ADET: 'adet', AD: 'adet' };

function qtyText(n: string, unit: string): string {
  const u = UNIT_NAME[foldUpper(unit)] ?? unit.toLowerCase();
  let num = n.replace('.', ',');
  if (num.includes(',')) num = num.replace(/0+$/, '').replace(/,$/, '');
  return `${num} ${u}`;
}

/** Ürün adı: tutarlar, KDV oranı, yıldız atılır; kelimeler baş harf büyük, birimler küçük ("SÜT 1 LT" → "Süt 1 lt"). */
function cleanItemName(raw: string): string {
  const t = raw
    .replace(AMOUNT_RE, ' ')
    .replace(/%\s?\d{1,2}/g, ' ')
    .replace(/[*#=_|]+/g, ' ')
    .replace(/\b(TL|KDV)\b/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const f = foldUpper(w).replace(/\.$/, '');
      if (UNIT_NAME[f] && w.length <= 4) return UNIT_NAME[f];
      return titleWord(w, raw);
    })
    .join(' ');
  return t.slice(0, 30).trim();
}

function nameLike(row: string): boolean {
  const f = foldUpper(row);
  const letters = (f.match(/[A-Z]/g) ?? []).length;
  // Tutarlar, KDV oranı ve miktar dışındaki rakamlar.
  const digits = (
    f
      .replace(AMOUNT_RE, ' ')
      .replace(/%\s?\d{1,2}/g, ' ')
      .replace(/\d+([.,]\d+)?\s*(KG|GR|LT|ML|AD)/g, ' ')
      .match(/\d/g) ?? []
  ).length;
  // "TR-19-K-009628" gibi kayıt/kod satırları ürün adı değildir.
  return (
    letters >= 3 &&
    digits <= letters &&
    !NOT_ITEM.test(f) &&
    !JUNK_ROW.test(f) &&
    !SKIP_ROW.test(f.trim()) &&
    !ADDRESS.test(row.toLocaleUpperCase('tr-TR'))
  );
}

/**
 * Alınan ürünler, fişteki sırayla. Kalem satırı: ad + tutar ("SÜT 1 LT %1 *32,50"). Üstündeki ya da içindeki
 * miktar ("1,250 KG X 29,90") ağırlık olarak eklenir. Akaryakıt fişindeki gibi tutarsız ad + miktar satırı da kalemdir.
 */
export function findItems(rows: string[]): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  let pendingQty: string | null = null;
  let pendingUnit: number | undefined;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const f = foldUpper(row);
    if (labelScore(f) >= 90 || /TOPKDV|T[O0]P\s*KDV/.test(f)) break; // toplamdan sonrası ödeme/kapanış
    const q = QTY_RE.exec(f);
    const amounts = amountsIn(row).filter((a) => !a.unit);
    const beforeQty = q ? row.slice(0, q.index) : row;
    const nameHere = cleanItemName(beforeQty);
    if (q && (f.match(/[A-Z]/g) ?? []).length - q[2].length <= 2) {
      // Yalnızca miktar satırı. Üstündeki tutarsız ad satırı bu miktarın ürünü olabilir (akaryakıt).
      const qty = qtyText(q[1], q[2]);
      const unit = q[3] ? (tokenKurus(q[3]) ?? undefined) : undefined;
      const prev = i > 0 ? rows[i - 1] : '';
      const next = i + 1 < rows.length ? rows[i + 1] : '';
      const nextIsItem = nameLike(next) && amountsIn(next).some((a) => !a.unit);
      if (!nextIsItem && prev && nameLike(prev) && amountsIn(prev).length === 0 && items.length === 0) {
        items.push(withPrice({ name: cleanItemName(prev), qty }, unit, undefined));
      } else {
        pendingQty = qty;
        pendingUnit = unit;
      }
      continue;
    }
    if (amounts.length > 0 && nameLike(row) && nameHere.length >= 2) {
      const inlineQty = q ? qtyText(q[1], q[2]) : null;
      const unit = q ? (q[3] ? (tokenKurus(q[3]) ?? undefined) : undefined) : pendingUnit;
      items.push(withPrice({ name: nameHere, qty: inlineQty ?? pendingQty }, unit, amounts[amounts.length - 1]?.kurus));
      pendingQty = null;
      pendingUnit = undefined;
    }
  }
  return items;
}

function withPrice(it: ReceiptItem, unitKurus: number | undefined, lineKurus: number | undefined): ReceiptItem {
  if (it.qty && unitKurus) it.unitKurus = unitKurus;
  if (it.qty && unitKurus && lineKurus) it.lineKurus = lineKurus;
  return it;
}

/** 187,88 · 1.475,69 */
export function kurusText(k: number): string {
  const int = String(Math.floor(k / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${int},${String(k % 100).padStart(2, '0')}`;
}

/**
 * "385,00 x 0,488 kg = 187,88". Birim fiyat × miktar tutarı tutmuyorsa (yanlış okuma) yalnızca miktar yazılır.
 * Gram ve mililitrede birim fiyat çoğunlukla kilogram/litre başınadır: ikisi de denenir.
 */
function priceText(it: ReceiptItem, totalKurus: number | null): string | null {
  if (!it.qty) return null;
  if (!it.unitKurus) return it.qty;
  const n = Number(it.qty.split(' ')[0].replace(',', '.'));
  const line = it.lineKurus ?? totalKurus;
  const calc = `${kurusText(it.unitKurus)} x ${it.qty}`;
  if (!line) return calc;
  const fits = [n, n / 1000].some((m) => Math.abs(it.unitKurus! * m - line) <= Math.max(2, line * 0.01));
  return fits ? `${calc} = ${kurusText(line)}` : it.qty;
}

/**
 * "Migros - Süt 1 lt" · "Shell - Motorin - 45,90 x 32,15 lt = 1.475,69" · "Migros - Süt, Ekmek +3 ürün". En çok 80 harf.
 * Tek kalemde birim fiyat ve tutar da yazılır; sığmazsa yalnızca miktar.
 */
export function composeNote(merchant: string | null, items: ReceiptItem[], totalKurus: number | null = null): string | null {
  const one = (it: ReceiptItem) => (it.qty ? `${it.name} ${it.qty}` : it.name);
  const head = merchant ? `${merchant} - ` : '';
  if (items.length === 0) return merchant;
  if (items.length === 1) {
    const it = items[0];
    for (const tail of [priceText(it, totalKurus), it.qty]) {
      const s = `${head}${it.name}${tail ? ` - ${tail}` : ''}`;
      if (s.length <= 80) return s;
    }
  }
  for (let k = Math.min(items.length, 3); k >= 1; k--) {
    const more = items.length - k;
    const s = `${head}${items.slice(0, k).map(one).join(', ')}${more > 0 ? ` +${more} ürün` : ''}`;
    if (s.length <= 80) return s;
  }
  return (merchant ?? one(items[0])).slice(0, 80);
}

/** Notun işyeri kısmı ("Migros - Süt" → "Migros"): aynı işyerini tanımak için. */
export function noteMerchant(note: string | null): string | null {
  return note ? note.split(' - ')[0].trim() || null : null;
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
      'KURUYEMIS',
      'KURU YEMIS',
      'CEKIRDEK',
      'CEKIRDEGI',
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
    const prev = history.find((h) => h.note && foldUpper(noteMerchant(h.note)!).trim() === m);
    if (prev) return prev.category;
  }
  const hay = ` ${foldUpper([merchant ?? '', ...rows.slice(0, 25)].join(' ')).replace(/[^A-Z0-9& ]+/g, ' ')} `;
  for (const [cat, words] of CATEGORY_WORDS) if (words.some((w) => hay.includes(` ${w} `))) return cat;
  return null;
}

// Tartı etiketi / tablo başlıkları ("AMB.TAR  T.E.T.T  B.FİYAT  NET KG  TUTAR"): değerler bir alt satırda, aynı sütunda.
type Field = 'tarih' | 'birim' | 'agirlik' | 'tutar';
const FIELD_RES: [Field, RegExp][] = [
  [
    'tarih',
    /T\.?\s?E\.?\s?T\.?\s?T\.?|S\.?\s?K\.?\s?T\.?|SON\s*KUL+ANMA|AMB(\.|ALAJ(LAMA)?)?\s*TAR(\.|IH[I]?)?|PAKET(LEME)?\s*TAR(\.|IH[I]?)?|URETIM\s*TAR(\.|IH[I]?)?/g,
  ],
  ['birim', /B(IRIM)?\s?\.?\s?F[I1][YV]AT[I1]?|BIRIM|TL\s*\/\s*KG/g],
  ['agirlik', /(^|[^A-Z])NET\s*(AGIRLIK|MIKTAR|KGR?|GR)?|AGIRLIK|MIKTAR/g],
  ['tutar', /TUTAR[I1]?|T[O0]P[L1I]AM|ODENECEK/g],
];
type FieldPos = { field: Field; x: number; gram: boolean };

/** Hücre içindeki bir parçanın yaklaşık konumu: harf sırasına göre orantılı. */
function posIn(c: Cell, index: number, length: number): number {
  const n = Math.max(1, c.text.length);
  return c.x0 + ((c.x1 - c.x0) * (index + length / 2)) / n;
}

function headerFields(row: GridRow): FieldPos[] | null {
  // Değer içeren satır başlık değildir ("NET AĞIRLIK 0,488" satır içi okunur).
  if (/\d/.test(row.text)) return null;
  const found: FieldPos[] = [];
  let other = 0;
  for (const c of row.cells) {
    const f = foldUpper(c.text);
    const used = new Array<boolean>(f.length).fill(false);
    for (const [field, re] of FIELD_RES) {
      re.lastIndex = 0;
      for (const m of f.matchAll(re)) {
        const start = (m.index ?? 0) + (m[0].length - m[0].trimStart().length) + (m[1] && field === 'agirlik' ? m[1].length : 0);
        if (used[start]) continue;
        for (let k = m.index ?? 0; k < (m.index ?? 0) + m[0].length; k++) used[k] = true;
        found.push({ field, x: posIn(c, m.index ?? 0, m[0].length), gram: field === 'agirlik' && /GR\b/.test(m[0]) });
      }
    }
    other += f.split('').filter((ch, k) => !used[k] && /[A-Z]/.test(ch)).length;
  }
  // En az iki başlık ve başlık dışında neredeyse hiç harf yok ("TL", "KG" olabilir).
  return new Set(found.map((f) => f.field)).size >= 2 && other <= 4 ? found : null;
}

type NumTok = { text: string; x: number };
const NUM_TOK = /\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,3}(?:\.\d{3})+(?:,\d{1,3})?|\d+(?:[.,]\d{1,3})?/g;

function numberTokens(row: GridRow): NumTok[] {
  const out: NumTok[] = [];
  for (const c of row.cells) for (const m of c.text.matchAll(NUM_TOK)) out.push({ text: m[0], x: posIn(c, m.index ?? 0, m[0].length) });
  return out;
}

/** "187,88", "187.88", "1.475,69" → kuruş (iki ondalık şart). */
function tokenKurus(t: string): number | null {
  const m = /^(\d{1,3}(?:\.\d{3})+|\d+)[.,](\d{2})$/.exec(t);
  if (!m) return null;
  const k = Number(m[1].replace(/\./g, '')) * 100 + Number(m[2]);
  return k > 0 && k <= MAX_KURUS ? k : null;
}

export type LabelColumns = { headerRows: number[]; totalKurus: number | null; weight: string | null; unitKurus: number | null };

/** Başlık satırlarının altındaki değerleri sütun sütun eşler. Birim fiyat ve tarihler yalnızca yer tutar. */
export function labelColumns(grid: GridRow[]): LabelColumns {
  const res: LabelColumns = { headerRows: [], totalKurus: null, weight: null, unitKurus: null };
  grid.forEach((row, i) => {
    const fields = headerFields(row);
    if (!fields) return;
    res.headerRows.push(i);
    const valueRow = [grid[i + 1], grid[i + 2]].find((r) => r && numberTokens(r).length > 0);
    if (!valueRow) return;
    const toks = numberTokens(valueRow);
    const byOrder = grid.every((r) => r.cells.every((c) => c.x0 === c.x1)); // konum bilinmiyor: sırayla eşle
    const pairs = fields
      .map((f, fi) => ({ f, fi }))
      .flatMap(({ f, fi }) => toks.map((t, ti) => ({ f, t, d: byOrder ? Math.abs(fi - ti) : Math.abs(f.x - t.x) })))
      .sort((a, b) => a.d - b.d);
    const usedF = new Set<FieldPos>();
    const usedT = new Set<NumTok>();
    for (const p of pairs) {
      if (usedF.has(p.f) || usedT.has(p.t)) continue;
      usedF.add(p.f);
      usedT.add(p.t);
      if (p.f.field === 'tutar' && res.totalKurus === null) res.totalKurus = tokenKurus(p.t.text);
      if (p.f.field === 'birim' && res.unitKurus === null) res.unitKurus = tokenKurus(p.t.text);
      if (p.f.field === 'agirlik' && res.weight === null && /^\d+([.,]\d{1,3})?$/.test(p.t.text)) {
        res.weight = qtyText(p.t.text, p.f.gram ? 'GR' : 'KG');
      }
    }
  });
  return res;
}

/** Satır içinde ağırlık: "NET: 1,253 KG", "NET AĞIRLIK 0,418". */
export function inlineWeight(rows: string[]): string | null {
  const w = inlineWeightLabeled(rows);
  if (w) return w;
  // Etikette "NET / AĞIRLIK" yazıyor ama başlık-değer eşleşmesi kurulamadıysa: üç ondalıklı tek sayı ağırlıktır
  // (tutarlar iki ondalıklı). "0,488" → "0,488 kg".
  if (!rows.some((r) => /(^|[^A-Z])NET\b|AGIRLIK|\bKG\b/.test(foldUpper(r)))) return null;
  const found = new Set<string>();
  for (const r of rows) for (const m of r.matchAll(/(^|[^\d.,])(\d{1,2}[.,]\d{3})(?![\d.,])/g)) found.add(m[2]);
  return found.size === 1
    ? qtyText([...found][0], /\bGR\b/.test(foldUpper(rows.join(' '))) && !/\bKG\b/.test(foldUpper(rows.join(' '))) ? 'GR' : 'KG')
    : null;
}

function inlineWeightLabeled(rows: string[]): string | null {
  for (const r of rows) {
    const m = /(^|[^A-Z])NET\s*(AGIRLIK|MIKTAR)?\s*(KG|KGR|GR)?\s*[:=]?\s*(\d+[.,]\d{1,3})\s*(KG|KGR|GR|G)?\b/.exec(foldUpper(r));
    if (m) return qtyText(m[4], m[5] ?? m[3] ?? 'KG');
  }
  return null;
}

/** Satır içinde birim fiyat: "B FİYAT 385.00", "BİRİM FİYAT: 149,90", "149,90 TL/KG". */
export function inlineUnitPrice(rows: string[]): number | null {
  for (const r of rows) {
    const f = foldUpper(r);
    const perKg = /(\d{1,3}(?:\.\d{3})+[.,]\d{2}|\d{1,6}[.,]\d{2})\s*(TL|₺)?\s*\/\s*(KG|KGR|LT|L)\b/.exec(f);
    if (perKg) return tokenKurus(perKg[1]);
    const lab = /(^|[^A-Z])(B(IRIM)?\s?\.?\s?F[I1][YV]AT[I1]?|BIRIM)/.exec(f);
    if (!lab) continue;
    const after = f.slice(lab.index + lab[0].length);
    for (const m of after.matchAll(NUM_TOK)) {
      const k = tokenKurus(m[0]);
      if (k !== null) return k;
    }
  }
  return null;
}

/** Fişteki web adresinden işyeri adı: "www.citlekci.com.tr" → "Citlekci". */
export function siteName(rows: string[]): string | null {
  for (const r of rows) {
    const m = /(?:www\.)?([a-z0-9][a-z0-9-]{2,30})\.(?:com|net|org|biz|shop|store)(?:\.tr)?\b/i.exec(r);
    if (m && !/^(www|http|https|mail|gmail|hotmail|e-?arsiv|efatura|gib)$/i.test(m[1])) {
      const w = m[1].replace(/-/g, ' ');
      return w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1).toLocaleLowerCase('tr-TR');
    }
  }
  return null;
}

export function parseReceipt(lines: OcrLine[], today: string, history: { note: string | null; category: string }[] = []): ReceiptGuess {
  const grid = groupRowItems(lines);
  const cols = labelColumns(grid);
  // Başlık satırları ("T.E.T.T. B.FİYAT …") işyeri adı, ürün ya da tutar etiketi sayılmaz.
  const rows = grid.map((r, i) => (cols.headerRows.includes(i) ? '' : r.text));
  const scored = findTotalScored(rows);
  // Fişte TOPLAM/ÖDENECEK varsa o; yoksa başlığın altındaki TUTAR sütunu; yoksa tahmin.
  const total =
    scored && scored.score >= 90 ? scored : cols.totalKurus !== null ? { kurus: cols.totalKurus, confidence: 'orta' as const } : scored;
  let merchant = findMerchant(rows);
  let items = findItems(rows);
  const site = siteName(rows);
  const weight = cols.weight ?? inlineWeight(rows);
  if (items.length === 0 && weight) {
    // Tartı etiketi: üstteki ad satırları; birden çoksa ilki işyeri, sonuncusu ürün.
    const names = rows
      .slice(0, Math.max(1, cols.headerRows[0] ?? rows.length))
      .filter((r) => r && nameLike(r) && amountsIn(r).length === 0 && !/(^|[^A-Z])NET\b/.test(foldUpper(r)));
    const product = names.length >= 2 ? cleanItemName(names[names.length - 1]) : names.length === 1 ? cleanItemName(names[0]) : null;
    if (product) {
      if (names.length === 1) merchant = null;
      items = [withPrice({ name: product, qty: weight }, cols.unitKurus ?? inlineUnitPrice(rows) ?? undefined, undefined)];
    }
  }
  // Logo okunamadıysa işyeri adı alttaki web adresinden ("citlekci.com.tr" → "Citlekci").
  if (site && (!merchant || items.some((it) => foldUpper(it.name) === foldUpper(merchant!)))) merchant = site;
  return {
    amountKurus: total?.kurus ?? null,
    date: findDate(rows, today),
    merchant,
    note: composeNote(merchant, items, total?.kurus ?? null),
    items,
    category: guessCategory(merchant ?? items[0]?.name ?? null, rows, history),
    confidence: total?.confidence ?? null,
  };
}
