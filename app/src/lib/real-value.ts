/**
 * "Paranın gerçek değeri": enflasyona göre net durum, "aynı para altında/dolarda olsaydı", nakdin erimesi,
 * harcama ve gelirin fiyatlarla karşılaştırılması. Saf fonksiyonlar; veri `market-history.ts`ten (TÜFE, ay sonu kurlar),
 * uygulamanın kaydettiği aylık fiyat izlerinden ve o anki fiyatlardan gelir. Ağ isteği yok.
 *
 * Tutarlar kuruş, tarihler "YYYY-AA-GG", aylar "YYYY-AA".
 * Bir tarihteki fiyat endeksi, o ayın değişimi ay içine eşit yayılarak bulunur. Açıklanmamış aylar için son üç ayın ortalaması
 * kullanılır ve sonuç "tahmini" diye işaretlenir.
 */
import { FX_CODES, priceMap, type Fx, type RawPrices } from './assets.ts';
import { spentByCategory } from './budget.ts';
import { monthKey, monthTotals, netWorthKurus, shiftDay, shiftMonth, type LedgerAccount, type LedgerTx, type PriceMap } from './ledger.ts';
import { CPI_MONTHLY_PCT, CPI_UNTIL, HISTORY_START, MONTH_END, PRICES_UNTIL } from './market-history.ts';

const daysIn = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
const monthEnd = (month: string) => `${month}-${String(daysIn(month)).padStart(2, '0')}`;
const toDays = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
/** İki tarih arası gün. */
export const daysBetween = (a: string, b: string) => Math.round(toDays(b) - toDays(a));
const monthIndex = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  const [y0, m0] = HISTORY_START.split('-').map(Number);
  return (y - y0) * 12 + (m - m0);
};

/** Endeksin başladığı gün: HISTORY_START'tan önceki ayın sonu (= 100). */
export const CPI_BASE_DATE = monthEnd(shiftMonth(HISTORY_START, -1));

// ---------- TÜFE ----------

/** Son 3 açıklanmış ayın ortalama (geometrik) aylık değişimi: açıklanmamış aylar için. */
const FORECAST_RATE = (() => {
  const last = CPI_MONTHLY_PCT.slice(-3);
  return Math.pow(last.reduce((p, x) => p * (1 + x / 100), 1), 1 / last.length) - 1;
})();

/** Ayın değişimi (oran) ve tahmin mi. */
function monthRate(month: string): { r: number; est: boolean } {
  const i = monthIndex(month);
  if (i < 0) return { r: 0, est: false };
  if (i < CPI_MONTHLY_PCT.length) return { r: CPI_MONTHLY_PCT[i] / 100, est: false };
  return { r: FORECAST_RATE, est: true };
}

const CPI_ENDS: number[] = [];
/** Ay sonu endeksi (CPI_BASE_DATE = 100). */
function cpiMonthEnd(month: string): number {
  const i = monthIndex(month);
  if (i < 0) return 100;
  while (CPI_ENDS.length <= i) {
    const prev = CPI_ENDS.length ? CPI_ENDS[CPI_ENDS.length - 1] : 100;
    CPI_ENDS.push(prev * (1 + monthRate(shiftMonth(HISTORY_START, CPI_ENDS.length)).r));
  }
  return CPI_ENDS[i];
}

/** Bir günün fiyat endeksi (ay içi eşit yayılır). `est`: açıklanmamış bir aya düşüyor. */
export function cpiAt(date: string): { index: number; est: boolean } {
  if (date <= CPI_BASE_DATE) return { index: 100, est: false };
  const month = monthKey(date);
  const { r, est } = monthRate(month);
  const frac = Number(date.slice(8, 10)) / daysIn(month);
  return { index: cpiMonthEnd(shiftMonth(month, -1)) * Math.pow(1 + r, frac), est };
}

/** a gününden b gününe fiyatlar ne kadar arttı (oran; 0,3 = %30). */
export function inflationBetween(a: string, b: string): { rate: number; est: boolean } {
  const x = cpiAt(a);
  const y = cpiAt(b);
  return { rate: y.index / x.index - 1, est: x.est || y.est };
}

/** Son açıklanan yıllık enflasyon (oran) ve ait olduğu ay. */
export function latestAnnualCpi(): { rate: number; month: string } {
  return { rate: cpiMonthEnd(CPI_UNTIL) / cpiMonthEnd(shiftMonth(CPI_UNTIL, -12)) - 1, month: CPI_UNTIL };
}

// ---------- Fiyat geçmişi ----------

type Base = Fx | 'XAU' | 'XAG';
const BASES: Base[] = [...FX_CODES, 'XAU', 'XAG'];

/** Uygulamanın tuttuğu aylık fiyat izi: o ay en son görülen ham fiyatlar. */
export type PriceMonth = { date: string; fx: Partial<Record<Fx, number>>; xauUsd: number | null; xagUsd: number | null; funds?: Record<string, number> };
export type PriceMonths = Record<string, PriceMonth>;
/** Saklanan ay sayısı. */
export const PRICE_MONTHS_KEEP = 36;

/** Yeni ham fiyatı aylık ize işler (o ayın kaydını günceller; en eski aylar düşer). */
export function recordPriceMonth(months: PriceMonths, raw: RawPrices, date: string): PriceMonths {
  const key = monthKey(date);
  const old = months[key];
  const funds: Record<string, number> = { ...(old?.funds ?? {}) };
  for (const [f, q] of Object.entries(raw.funds ?? {})) if (q.price > 0) funds[f] = q.price;
  const next: PriceMonths = {
    ...months,
    [key]: {
      date,
      fx: { ...(old?.fx ?? {}), ...raw.fx },
      xauUsd: raw.xauUsd ?? old?.xauUsd ?? null,
      xagUsd: raw.xagUsd ?? old?.xagUsd ?? null,
      ...(Object.keys(funds).length ? { funds } : {}),
    },
  };
  const keys = Object.keys(next).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - PRICE_MONTHS_KEEP))) delete next[k];
  return next;
}

/** Kayıtlı metin → PriceMonths; bozuksa boş. */
export function readPriceMonths(text: string | null): PriceMonths {
  if (!text) return {};
  try {
    const o = JSON.parse(text) as PriceMonths;
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    const out: PriceMonths = {};
    for (const [k, v] of Object.entries(o)) {
      if (/^\d{4}-\d\d$/.test(k) && v && typeof v.date === 'string' && v.fx && typeof v.fx === 'object') out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

type Point = { day: number; v: number };

/**
 * Bir fiyatın bilinen noktaları (ay sonu tablosu, uygulamanın izi, bugünkü fiyat) arasında logaritmik ara değer.
 * Son noktadan sonrası son değer. İlk noktadan önce: tabloda olan kaynaklarda ilk değer, fonda bilinmiyor (null).
 */
type Series = (date: string) => number | null;

function series(points: Point[], openStart: boolean): Series {
  const byDay = new Map<number, number>();
  for (const pt of points) if (pt.v > 0 && Number.isFinite(pt.v)) byDay.set(pt.day, pt.v);
  const p = [...byDay.entries()].map(([day, v]) => ({ day, v })).sort((x, y) => x.day - y.day);
  return (date) => {
    const d = toDays(date);
    if (!p.length) return null;
    if (d <= p[0].day) return d === p[0].day || openStart ? p[0].v : null;
    if (d >= p[p.length - 1].day) return p[p.length - 1].v;
    let lo = 0;
    let hi = p.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (p[mid].day <= d) lo = mid;
      else hi = mid;
    }
    const t = (d - p[lo].day) / (p[hi].day - p[lo].day);
    return Math.exp(Math.log(p[lo].v) + t * (Math.log(p[hi].v) - Math.log(p[lo].v)));
  };
}

export type PriceHistory = {
  /** O gün 1 birimin TL fiyatı (ledger PriceMap). Bilinmeyen fon haritada olmaz: hesabı TL defteriyle sayılır. */
  mapAt(date: string): PriceMap;
  /** Gram (24 ayar) altın ve dolar, TL. */
  gramAt(date: string): number | null;
  usdAt(date: string): number | null;
  /** Tablodan ve izden sonra bugünkü fiyat yoksa: değerler tahmini. */
  liveMissing: boolean;
};

/** Ay sonu tablosu + aylık iz + (varsa) bugünkü ham fiyatlardan fiyat geçmişi. */
export function priceHistory(months: PriceMonths, live: RawPrices | null, today: string): PriceHistory {
  const table: Record<Base, Point[]> = { USD: [], EUR: [], GBP: [], CHF: [], XAU: [], XAG: [] };
  const n = monthIndex(PRICES_UNTIL) + 1;
  for (let i = 0; i < n; i++) {
    const day = toDays(monthEnd(shiftMonth(HISTORY_START, i)));
    for (const b of BASES) table[b].push({ day, v: MONTH_END[b][i] });
  }
  const funds: Record<string, Point[]> = {};
  const add = (date: string, fx: Partial<Record<Fx, number>>, xau: number | null, xag: number | null, fundPrices: Record<string, number>) => {
    const day = toDays(date);
    for (const c of FX_CODES) if (fx[c]) table[c].push({ day, v: fx[c] as number });
    if (xau) table.XAU.push({ day, v: xau });
    if (xag) table.XAG.push({ day, v: xag });
    for (const [f, v] of Object.entries(fundPrices)) (funds[f] ??= []).push({ day, v });
  };
  const tableEnd = monthEnd(PRICES_UNTIL);
  // Tablodaki aylarda tablo esas; iz yalnızca sonrası için.
  for (const [k, m] of Object.entries(months)) {
    if (k > PRICES_UNTIL || Object.keys(m.funds ?? {}).length) {
      const after = m.date > tableEnd;
      add(m.date, after ? m.fx : {}, after ? m.xauUsd : null, after ? m.xagUsd : null, m.funds ?? {});
    }
  }
  if (live) {
    const fundPrices: Record<string, number> = {};
    for (const [f, q] of Object.entries(live.funds ?? {})) fundPrices[f] = q.price;
    add(today, live.fx, live.xauUsd, live.xagUsd, fundPrices);
  }
  const byBase = Object.fromEntries(BASES.map((b) => [b, series(table[b], true)])) as Record<Base, Series>;
  const fundSeries = Object.fromEntries(Object.entries(funds).map(([f, p]) => [f, series(p, false)]));
  const liveMissing = !live || !live.fx.USD || !live.xauUsd;
  const rawAt = (date: string): RawPrices => {
    const fx: Partial<Record<Fx, number>> = {};
    for (const c of FX_CODES) {
      const v = byBase[c](date);
      if (v) fx[c] = v;
    }
    const fundsAt: NonNullable<RawPrices['funds']> = {};
    for (const [f, s] of Object.entries(fundSeries)) {
      const v = s(date);
      if (v) fundsAt[f] = { title: f, price: v, date, prevPrice: null, prevDate: null };
    }
    return { at: date, fxDate: date, fx, xauUsd: byBase.XAU(date), xagUsd: byBase.XAG(date), funds: fundsAt };
  };
  return {
    mapAt: (date) => priceMap(rawAt(date)),
    gramAt: (date) => priceMap(rawAt(date)).gram ?? null,
    usdAt: (date) => byBase.USD(date),
    liveMissing,
  };
}

// ---------- Gerçek değer ----------

export type PeriodKey = 'yil' | '12ay' | 'hep';

export type Scenario = { key: 'altin' | 'dolar' | 'tl'; label: string; kurus: number };

export type RealPeriod = {
  key: PeriodKey;
  label: string;
  /** Dönemin başladığı günün öncesi (bu günün sonundaki net durum başlangıç sayılır). */
  startDate: string;
  days: number;
  /** Başlangıçtaki net durum (o günün fiyatlarıyla) ve bugünkü. */
  startKurus: number;
  nowKurus: number;
  /** Dönem içinde eklenen net para: gelir − gider (transferler sıfırlanır). */
  savedKurus: number;
  /** Dönemdeki enflasyon (oran). */
  inflation: number;
  /** Alım gücünü korumak için bugün olması gereken: başlangıç ve her ay eklenen para, enflasyonla büyütülmüş. */
  targetKurus: number;
  /** Fiyat hareketlerinin kazandırdığı (altın, döviz, fon): bugün − (başlangıç + eklenen). */
  marketKurus: number;
  /** Enflasyonun aldığı alım gücü: hedef − (başlangıç + eklenen). */
  erosionKurus: number;
  /** Bugünün parasıyla gerçek kazanç/kayıp: bugün − hedef. */
  realKurus: number;
  /** "Aynı para … olsaydı", en çoktan en aza. Başlangıç eksi ya da hiç birikim yoksa null. */
  scenarios: Scenario[] | null;
  /** Açıklanmamış enflasyon ayı ya da bugünkü fiyat yok: değerler tahmini. */
  estimated: boolean;
};

const PERIOD_LABEL: Record<PeriodKey, string> = { yil: 'Bu yıl', '12ay': 'Son 12 ay', hep: 'Başından beri' };
/** Bir dönemin gösterilmesi için en az gün. */
export const MIN_PERIOD_DAYS = 28;

/** Dönemin başlangıcı (önceki günün sonu) ve kullanıcının geçmişine sığıp sığmadığı. */
function periodStart(key: PeriodKey, today: string, firstTx: string): { start: string; clamped: boolean } {
  const floor = shiftDay(firstTx, -1) > CPI_BASE_DATE ? shiftDay(firstTx, -1) : CPI_BASE_DATE;
  const lastYear = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`.replace(/-02-29$/, '-02-28');
  const want = key === 'yil' ? `${Number(today.slice(0, 4)) - 1}-12-31` : key === '12ay' ? lastYear : floor;
  return want < floor ? { start: floor, clamped: true } : { start: want, clamped: false };
}

/**
 * Dönem dönem gerçek değer. Net durum, ana sayfadaki gibi hesaplanır (kart harcaması anında, açılışlar baştan).
 * Başlangıç o günün fiyatlarıyla, bugün güncel fiyatla değerlenir. Ay içinde eklenen para ayın ortasında eklenmiş sayılır.
 */
export function realValue(accounts: LedgerAccount[], txs: LedgerTx[], today: string, history: PriceHistory): RealPeriod[] {
  const past = txs.filter((t) => t.date <= today);
  if (!past.length || !accounts.length) return [];
  const firstTx = past.reduce((m, t) => (t.date < m ? t.date : m), past[0].date);
  const ledgerAt = new Map<string, number>();
  const sorted = [...past].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // Fiyatsız (TL defteri) net durum: eklenen paranın ölçüsü.
  const ledger = (date: string) => {
    let v = ledgerAt.get(date);
    if (v === undefined) {
      let n = 0;
      while (n < sorted.length && sorted[n].date <= date) n++;
      v = netWorthKurus(accounts, sorted.slice(0, n), null);
      ledgerAt.set(date, v);
    }
    return v;
  };
  const nowKurus = netWorthKurus(accounts, past, history.mapAt(today));
  const nowCpi = cpiAt(today);
  const gramNow = history.gramAt(today);
  const usdNow = history.usdAt(today);
  const out: RealPeriod[] = [];
  const seen = new Set<string>();
  for (const key of ['yil', '12ay', 'hep'] as PeriodKey[]) {
    const { start, clamped } = periodStart(key, today, firstTx);
    if (key !== 'hep' && clamped) continue;
    const days = daysBetween(start, today);
    if (days < MIN_PERIOD_DAYS || seen.has(start)) continue;
    seen.add(start);
    const startKurus = netWorthKurus(accounts, sorted.filter((t) => t.date <= start), history.mapAt(start));
    // Eklenen para, ay ay (dönemin ilk ve son ayı kısmi).
    const flows: { date: string; kurus: number }[] = [];
    let segStart = start;
    while (segStart < today) {
      const end = monthEnd(monthKey(shiftDay(segStart, 1)));
      const segEnd = end < today ? end : today;
      const kurus = ledger(segEnd) - ledger(segStart);
      if (kurus) flows.push({ date: shiftDay(segStart, Math.max(1, Math.round(daysBetween(segStart, segEnd) / 2))), kurus });
      segStart = segEnd;
    }
    const grow = (rateAt: (d: string) => number) => startKurus * rateAt(start) + flows.reduce((s, f) => s + f.kurus * rateAt(f.date), 0);
    const cpiGrow = (d: string) => nowCpi.index / cpiAt(d).index;
    const savedKurus = flows.reduce((s, f) => s + f.kurus, 0);
    const targetKurus = Math.round(grow(cpiGrow));
    const plain = startKurus + savedKurus;
    let scenarios: Scenario[] | null = null;
    if (startKurus >= 0 && plain > 0) {
      const ratio = (now: number | null, at: (d: string) => number | null) => (d: string) => {
        const v = at(d);
        return now && v ? now / v : 1;
      };
      scenarios = [
        { key: 'altin' as const, label: 'Gram altında', kurus: Math.round(grow(ratio(gramNow, history.gramAt))) },
        { key: 'dolar' as const, label: 'Dolarda', kurus: Math.round(grow(ratio(usdNow, history.usdAt))) },
        { key: 'tl' as const, label: 'Faizsiz TL’de', kurus: plain },
      ].sort((a, b) => b.kurus - a.kurus);
    }
    out.push({
      key,
      label: PERIOD_LABEL[key],
      startDate: start,
      days,
      startKurus,
      nowKurus,
      savedKurus,
      inflation: nowCpi.index / cpiAt(start).index - 1,
      targetKurus,
      marketKurus: nowKurus - plain,
      erosionKurus: targetKurus - plain,
      realKurus: nowKurus - targetKurus,
      scenarios,
      estimated: nowCpi.est || history.liveMissing,
    });
  }
  return out;
}

// ---------- Nakdin erimesi ----------

export type CashErosion = {
  /** Banka ve nakit hesaplarındaki (artı bakiyeli) TL. */
  cashKurus: number;
  /** Son yıllık enflasyon (oran) ve ayı. */
  annual: number;
  month: string;
  /** Enflasyon böyle sürerse bir ayda / bir yılda kaybedilecek alım gücü (bugünün parasıyla). */
  monthlyKurus: number;
  yearlyKurus: number;
};

/** Faiz getirmeyen nakdin enflasyonla erimesi. Banka/nakitte para yoksa null. */
export function cashErosion(accounts: LedgerAccount[], txs: LedgerTx[], today: string): CashErosion | null {
  const cashAccounts = accounts.filter((a) => (a.type === 'banka' || a.type === 'nakit') && !a.asset);
  if (!cashAccounts.length) return null;
  const past = txs.filter((t) => t.date <= today);
  let cash = 0;
  for (const a of cashAccounts) {
    const b = netWorthKurus([a], past, null);
    if (b > 0) cash += b;
  }
  if (cash <= 0) return null;
  const { rate, month } = latestAnnualCpi();
  return {
    cashKurus: cash,
    annual: rate,
    month,
    monthlyKurus: Math.round(cash * (1 - Math.pow(1 + rate, -1 / 12))),
    yearlyKurus: Math.round(cash * (1 - 1 / (1 + rate))),
  };
}

// ---------- Harcama ve gelir, fiyatlara göre ----------

export type CategoryChange = { category: string; nowKurus: number; prevKurus: number; change: number };

export type SpendVsPrices = {
  /** Karşılaştırılan son üç tam ay ve bir yıl önceki aynı aylar. */
  months: string[];
  prevMonths: string[];
  /** Aynı aylarda fiyatların artışı (TÜFE, oran). */
  cpi: number;
  cpiEstimated: boolean;
  /** Toplam gider değişimi (oran). */
  spend: { nowKurus: number; prevKurus: number; change: number };
  /** Gelir değişimi ve fiyatlara göre (alım gücü) değişimi. Gelir girilmemişse null. */
  income: { nowKurus: number; prevKurus: number; change: number; real: number } | null;
  /** En çok harcanan kategoriler (her iki dönemde en az 500 ₺). */
  categories: CategoryChange[];
};

/** Bir kategori karşılaştırmaya girmesi için önceki dönemde en az bu kadar harcanmış olmalı. */
export const MIN_CATEGORY_KURUS = 50_000;

/**
 * Son üç tam ayın harcaması/geliri, geçen yılın aynı aylarıyla. Geçmiş bir yıl öncesine uzanmıyorsa null.
 * Not: harcamadaki artış yalnızca fiyat değil, ne kadar alındığını da içerir.
 */
export function spendVsPrices(txs: LedgerTx[], today: string): SpendVsPrices | null {
  const cur = monthKey(today);
  const months = [3, 2, 1].map((i) => shiftMonth(cur, -i));
  const prevMonths = months.map((m) => shiftMonth(m, -12));
  const first = txs.reduce<string | null>((m, t) => (!m || t.date < m ? t.date : m), null);
  if (!first || monthKey(first) > prevMonths[0]) return null;
  const sumCats = (ms: string[]) => {
    const o: Record<string, number> = {};
    for (const m of ms) for (const [c, v] of Object.entries(spentByCategory(txs, m))) o[c] = (o[c] ?? 0) + v;
    return o;
  };
  const now = sumCats(months);
  const prev = sumCats(prevMonths);
  const total = (o: Record<string, number>) => Object.values(o).reduce((s, v) => s + v, 0);
  const spendNow = total(now);
  const spendPrev = total(prev);
  if (spendPrev <= 0 || spendNow <= 0) return null;
  const avgCpi = (ms: string[]) => ms.reduce((s, m) => s + cpiAt(`${m}-15`).index, 0) / ms.length;
  const cpi = avgCpi(months) / avgCpi(prevMonths) - 1;
  const cpiEstimated = months.some((m) => m > CPI_UNTIL);
  const incomeOf = (ms: string[]) => ms.reduce((s, m) => s + monthTotals(txs, m).gelir, 0);
  const incNow = incomeOf(months);
  const incPrev = incomeOf(prevMonths);
  const income = incNow > 0 && incPrev > 0 ? { nowKurus: incNow, prevKurus: incPrev, change: incNow / incPrev - 1, real: incNow / incPrev / (1 + cpi) - 1 } : null;
  const categories = Object.keys(now)
    .filter((c) => now[c] >= MIN_CATEGORY_KURUS && (prev[c] ?? 0) >= MIN_CATEGORY_KURUS)
    .map((c) => ({ category: c, nowKurus: now[c], prevKurus: prev[c], change: now[c] / prev[c] - 1 }))
    .sort((a, b) => b.nowKurus - a.nowKurus)
    .slice(0, 6);
  return { months, prevMonths, cpi, cpiEstimated, spend: { nowKurus: spendNow, prevKurus: spendPrev, change: spendNow / spendPrev - 1 }, income, categories };
}
