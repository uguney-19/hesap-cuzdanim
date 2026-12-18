/**
 * Ana sayfa grafiği ve "Yılın özeti" için saf hesaplar. Tutarlar kuruş, aylar "YYYY-AA".
 * Gider, raporlardaki gibi taksit payıyla sayılır (12 taksitli telefon tek aya yığılmaz).
 */
import { spentByCategory } from './budget.ts';
import { postings } from './card.ts';
import { netWorthKurus, shiftMonth, type LedgerAccount, type LedgerTx, type PriceMap } from './ledger.ts';

const lastDay = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};

export type WorthPoint = { month: string; kurus: number };

/**
 * Her ayın sonundaki net durum, en eski ay önce; içinde bulunulan ay için bugüne kadarki.
 * Gelecek tarihli kayıtlar (ileri tarihli işlem) o ay gelene kadar sayılmaz.
 */
/** Altın/döviz geçmiş aylarda da bugünkü fiyatla değerlenir (geçmiş fiyat saklanmaz). */
export function worthHistory(accounts: LedgerAccount[], txs: LedgerTx[], endMonth: string, n = 6, today?: string, prices?: PriceMap | null): WorthPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const month = shiftMonth(endMonth, i - n + 1);
    let cut = lastDay(month);
    if (today && cut > today) cut = today;
    return { month, kurus: netWorthKurus(accounts, txs.filter((t) => t.date <= cut), prices) };
  });
}

/** Grafikte gösterilecek kadar geçmiş var mı: en eski işlem `points`in ilk ayından önce ya da o ayda. */
export function historyStart(txs: LedgerTx[]): string | null {
  let min: string | null = null;
  for (const t of txs) if (!min || t.date < min) min = t.date;
  return min ? min.slice(0, 7) : null;
}

export type ReviewTx = LedgerTx & { note?: string | null };

export type YearReview = {
  year: number;
  txCount: number;
  /** İşlem girilen farklı gün sayısı. */
  activeDays: number;
  incomeKurus: number;
  spentKurus: number;
  /** Gelir − gider; eksi olabilir. */
  savedKurus: number;
  /** Gelirin yüzde kaçı kaldı (0-100, gelir yoksa null). */
  savingRate: number | null;
  /** Büyükten küçüğe en çok 5 kategori. */
  topCategories: { category: string; kurus: number; share: number }[];
  /** 12 ayın gideri, Ocak önce. */
  months: { month: string; kurus: number }[];
  priciestMonth: string | null;
  thriftiestMonth: string | null;
  /** En sık yazılan not (işyeri), en az 3 kez. */
  favoritePlace: { name: string; count: number; kurus: number } | null;
  biggest: { note: string; category: string; kurus: number; date: string } | null;
  /** Kayıt dönemi içinde (ilk kayıt gününden yıl sonuna ya da bugüne) hiç gider girilmeyen gün. */
  noSpendDays: number;
  /** Kayıt dönemindeki gün başına ortalama gider. */
  perDayKurus: number;
  /** Yıl başı (ya da ilk kayıt) ile yıl sonu (ya da bugün) arasındaki net durum değişimi. */
  worthStartKurus: number;
  worthEndKurus: number;
};

const dayCount = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

/** Notu karşılaştırmak için: "MIGROS", "Migros " ve "migros" aynı yer (Türkçe I/ı farkı gözetilmez). */
const placeKey = (s: string) => s.trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/\s+/g, ' ');

export function yearReview(accounts: LedgerAccount[], txs: ReviewTx[], year: number, today: string, prices?: PriceMap | null): YearReview {
  const y = String(year);
  const inYear = txs.filter((t) => t.date.startsWith(y));
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${y}-${String(i + 1).padStart(2, '0')}`;
    return { month, kurus: Object.values(spentByCategory(txs, month)).reduce((s, v) => s + v, 0) };
  });
  const yearEnd = `${y}-12-31`;
  const end = today < yearEnd ? today : yearEnd;
  // Taksitlerin yılın ilerisine düşen payları (bugünden sonra) henüz harcanmadı sayılır.
  const upToEnd = months.filter((m) => m.month <= end.slice(0, 7));
  const spentKurus = upToEnd.reduce((s, m) => s + m.kurus, 0);
  const incomeKurus = inYear.filter((t) => t.kind === 'gelir' && t.date <= end).reduce((s, t) => s + t.amountKurus, 0);

  const byCat: Record<string, number> = {};
  for (const t of txs) {
    if (t.kind !== 'gider') continue;
    for (const p of postings(t)) if (p.date.startsWith(y) && p.date <= end) byCat[t.category] = (byCat[t.category] ?? 0) + p.amountKurus;
  }
  const topCategories = Object.entries(byCat)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, kurus]) => ({ category, kurus, share: spentKurus > 0 ? kurus / spentKurus : 0 }));

  const spentMonths = upToEnd.filter((m) => m.kurus > 0);
  const priciest = spentMonths.reduce<(typeof months)[number] | null>((a, m) => (!a || m.kurus > a.kurus ? m : a), null);
  // Yarım ay "en tutumlu" sayılmasın: yalnızca bitmiş aylar.
  const done = spentMonths.filter((m) => lastDay(m.month) <= end);
  const thriftiest = done.length >= 2 ? done.reduce((a, m) => (m.kurus < a.kurus ? m : a)) : null;

  const places = new Map<string, { name: string; count: number; kurus: number }>();
  for (const t of inYear) {
    if (t.kind !== 'gider' || !t.note?.trim()) continue;
    const k = placeKey(t.note);
    const p = places.get(k) ?? { name: t.note.trim(), count: 0, kurus: 0 };
    p.count++;
    p.kurus += t.amountKurus;
    places.set(k, p);
  }
  const favoritePlace = [...places.values()].filter((p) => p.count >= 3).sort((a, b) => b.count - a.count || b.kurus - a.kurus)[0] ?? null;

  const big = inYear.filter((t) => t.kind === 'gider' && t.date <= end).sort((a, b) => b.amountKurus - a.amountKurus)[0];
  const biggest = big ? { note: big.note?.trim() ?? '', category: big.category, kurus: big.amountKurus, date: big.date } : null;

  const first = inYear.reduce<string | null>((m, t) => (!m || t.date < m ? t.date : m), null);
  const from = first ?? `${y}-01-01`;
  const span = first && first <= end ? dayCount(from, end) : 0;
  const spendDays = new Set(inYear.filter((t) => t.kind === 'gider' && t.date <= end).map((t) => t.date));
  const activeDays = new Set(inYear.map((t) => t.date)).size;

  const startCut = `${year - 1}-12-31`;
  const worthStartKurus = netWorthKurus(accounts, txs.filter((t) => t.date <= startCut), prices);
  const worthEndKurus = netWorthKurus(accounts, txs.filter((t) => t.date <= end), prices);

  return {
    year,
    txCount: inYear.length,
    activeDays,
    incomeKurus,
    spentKurus,
    savedKurus: incomeKurus - spentKurus,
    savingRate: incomeKurus > 0 ? Math.round(((incomeKurus - spentKurus) / incomeKurus) * 100) : null,
    topCategories,
    months,
    priciestMonth: priciest?.month ?? null,
    thriftiestMonth: thriftiest?.month ?? null,
    favoritePlace,
    biggest,
    noSpendDays: Math.max(0, span - spendDays.size),
    perDayKurus: span > 0 ? Math.round(spentKurus / span) : 0,
    worthStartKurus,
    worthEndKurus,
  };
}

/**
 * Yıl özeti kartı ne zaman çıksın: Aralık'ta o yıl, Ocak'ta geçen yıl; yılda en az 30 kayıt varsa.
 * Başka aylarda null.
 */
export function reviewYearFor(today: string, txs: LedgerTx[]): number | null {
  const [y, m] = today.split('-').map(Number);
  const year = m === 12 ? y : m === 1 ? y - 1 : null;
  if (year === null) return null;
  const n = txs.filter((t) => t.date.startsWith(String(year))).length;
  return n >= 30 ? year : null;
}
