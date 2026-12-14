/**
 * Raporlar (docs/03): aylık trend, kategori dağılımı, gelir-gider dengesi.
 * Her raporun altında tek cümlelik, sakin bir içgörü (docs/01: "ne yapmalıyım"ı söyle, suçlama).
 * Saf fonksiyonlar; tutarlar kuruş, aylar "YYYY-MM".
 *
 * Gider, bütçedeki gibi sayılır: taksitli harcama her ay kendi taksit payı kadar.
 * Böylece 12 taksitli telefon aldığın ay trendde tek başına sıçrama yapmaz.
 */
import { formatKurus, percentAccusative, spentByCategory } from './budget.ts';
import { monthKey, monthLocative, monthName, shiftMonth, type LedgerTx } from './ledger.ts';

export type TrendPoint = { month: string; kurus: number };

const sum = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);

/** `end` dahil, geriye doğru `n` ayın gideri; en eski ay önce. */
export function spendTrend(txs: LedgerTx[], end: string, n = 6): TrendPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const month = shiftMonth(end, i - n + 1);
    return { month, kurus: sum(spentByCategory(txs, month)) };
  });
}

/**
 * Karşılaştırma ortalaması: içinde gider olan, bitmiş aylar. İçinde bulunulan ay (ve sonrası)
 * yarım olduğu için girmez. Hiç yoksa null.
 */
export function trendAverage(points: TrendPoint[], currentMonth: string): number | null {
  const done = points.filter((p) => p.month < currentMonth && p.kurus > 0);
  if (done.length === 0) return null;
  return Math.round(done.reduce((s, p) => s + p.kurus, 0) / done.length);
}

/** İçgörülerde `fmt` tutarı biçimler (gizli modda "••• ₺"). */
export function trendInsight(point: TrendPoint, avg: number | null, currentMonth: string, fmt: (kurus: number) => string = formatKurus): string {
  const loc = monthLocative(point.month);
  if (point.kurus === 0) return `${loc} gider kaydı yok.`;
  if (avg === null) return 'Ortalama için en az bir ayın tamamlanması gerekiyor.';
  if (point.month === currentMonth) {
    if (point.kurus > avg) return `${monthName(point.month)} henüz bitmedi ama ortalamayı ${fmt(point.kurus - avg)} geçti.`;
    return `${monthName(point.month)} henüz bitmedi; bugüne kadar ortalamanın ${percentAccusative(Math.round((point.kurus / avg) * 100))} harcandı.`;
  }
  const d = point.kurus - avg;
  if (Math.abs(d) < avg * 0.05) return `${loc} ortalamaya yakın harcadın.`;
  return d > 0 ? `${loc} ortalamanın ${fmt(d)} üstünde harcadın.` : `${loc} ortalamanın ${fmt(-d)} altında kaldın.`;
}

export type CategoryShare = { category: string; kurus: number; share: number };

/**
 * Ayın gider dağılımı, büyükten küçüğe. `top` kategoriden fazlası `restKey` altında toplanır
 * (zaten varsa onunla birleşir, en sona konur).
 */
export function categoryBreakdown(txs: LedgerTx[], month: string, top = 6, restKey = 'diger-gider'): CategoryShare[] {
  const spent = spentByCategory(txs, month);
  const total = sum(spent);
  if (total === 0) return [];
  const sorted = Object.entries(spent)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  let head = sorted;
  let rest = 0;
  if (sorted.length > top) {
    // Kalanlar tek satır olacak; "Diğer" baştakiler arasındaysa o da kalana katılır.
    head = sorted.filter(([k]) => k !== restKey).slice(0, top - 1);
    const keep = new Set(head.map(([k]) => k));
    rest = sorted.filter(([k]) => !keep.has(k)).reduce((s, [, v]) => s + v, 0);
  }
  const out = head.map(([category, kurus]) => ({ category, kurus, share: kurus / total }));
  if (rest > 0) out.push({ category: restKey, kurus: rest, share: rest / total });
  return out;
}

/** Geçen aya göre en çok artan kategori. 100 TL'nin altındaki farklar sayılmaz. */
export function biggestIncrease(txs: LedgerTx[], month: string): { category: string; deltaKurus: number } | null {
  const now = spentByCategory(txs, month);
  const prev = spentByCategory(txs, shiftMonth(month, -1));
  let best: { category: string; deltaKurus: number } | null = null;
  for (const [category, v] of Object.entries(now)) {
    const d = v - (prev[category] ?? 0);
    if (d >= 100_00 && (!best || d > best.deltaKurus)) best = { category, deltaKurus: d };
  }
  // Geçen ay hiç harcama yoksa "fazla" demek anlamsız (ilk ay).
  return sum(prev) === 0 ? null : best;
}

export function categoryInsight(
  shares: CategoryShare[],
  increase: { category: string; deltaKurus: number } | null,
  label: (c: string) => string,
  fmt: (kurus: number) => string = formatKurus,
): string {
  if (increase) return `${withLocative(label(increase.category))} geçen aydan ${fmt(increase.deltaKurus)} fazla harcadın.`;
  const first = shares[0];
  if (!first) return '';
  return `En büyük pay ${label(first.category)}: giderin ${percentAccusative(Math.round(first.share * 100))}.`;
}

export type MonthBalance = { gelirKurus: number; giderKurus: number; netKurus: number };

/** Gelir olduğu gibi, gider taksit payıyla. Transfer sayılmaz. */
export function monthBalance(txs: LedgerTx[], month: string): MonthBalance {
  const gelirKurus = txs.filter((t) => t.kind === 'gelir' && monthKey(t.date) === month).reduce((s, t) => s + t.amountKurus, 0);
  const giderKurus = sum(spentByCategory(txs, month));
  return { gelirKurus, giderKurus, netKurus: gelirKurus - giderKurus };
}

export function balanceInsight(b: MonthBalance, fmt: (kurus: number) => string = formatKurus): string {
  if (b.gelirKurus === 0) {
    return b.giderKurus === 0 ? 'Bu ay için kayıt yok.' : 'Bu ay gelir kaydı yok. Maaşını eklersen ne kadarının kaldığını gösterebiliriz.';
  }
  if (b.netKurus >= 0) {
    return `Gelirinin ${percentAccusative(Math.round((b.giderKurus / b.gelirKurus) * 100))} harcandı; ${fmt(b.netKurus)} arttı.`;
  }
  return `Gider gelirden ${fmt(-b.netKurus)} fazla. Yaklaşan taksitlere Planla'dan bakabilirsin.`;
}

/**
 * Bulunma hâli eki, son kelimeye göre: Market'te, Kafe'de, Ulaşım'da, Sağlık'ta, Kira'da.
 * Ünlü uyumu son ünlüden, t/d seçimi son harften (f s t k ç ş h p sert).
 * Kalın ünlüyle bitip ince ek alan alıntı kelimeler (seyahat'te, saat'te) ayrıca listede.
 */
const FRONT_EXCEPTIONS = new Set(['seyahat', 'saat', 'dikkat', 'hakikat', 'kabahat', 'kontrol', 'alkol', 'petrol', 'rol', 'gol', 'hal', 'meal']);

export function withLocative(word: string): string {
  const w = word.trim().toLocaleLowerCase('tr');
  const last = w.split(/\s+/).pop() ?? w;
  const vowels = w.match(/[aeıioöuü]/g);
  const v = FRONT_EXCEPTIONS.has(last) || (vowels && 'eiöü'.includes(vowels[vowels.length - 1])) ? 'e' : 'a';
  const c = 'fstkçşhp'.includes(w[w.length - 1]) ? 't' : 'd';
  return `${word.trim()}'${c}${v}`;
}
