/**
 * Altın ve döviz takibi: varlık listesi, fiyat kaynaklarının çözümlenmesi, ortalama maliyetle kâr/zarar.
 * Saf fonksiyonlar; ağ isteği `src/prices/` altında.
 *
 * Fiyatlar:
 * - Döviz: TCMB günlük kurları (today.xml), döviz alış.
 * - Altın, gümüş: ons fiyatı (USD, gold-api.com) × TCMB dolar kuru ÷ 31,1034768 g.
 * Altın sikkelerde değer metal içeriğidir (gram × ayar); kuyumcu fiyatı işçilik payıyla farklı olabilir.
 */
import { localDate, monthLocative, shiftDay, signedFor, unitsValueKurus, type LedgerAccount, type LedgerTx, type PriceMap } from './ledger.ts';

export const TROY_OUNCE_GRAMS = 31.1034768;

export type Fx = 'USD' | 'EUR' | 'GBP' | 'CHF';
export const FX_CODES: Fx[] = ['USD', 'EUR', 'GBP', 'CHF'];

export type AssetDef = {
  code: string;
  label: string;
  /** Seçim düğmesinde. */
  short: string;
  /** Miktarın yanında: "12 çeyrek", "2,5 gr", "1.200 $". */
  unit: string;
  /** Miktarda en çok kaç ondalık. */
  decimals: number;
  group: 'altin' | 'doviz';
  /** Fiyatın dayandığı kaynak. */
  base: 'XAU' | 'XAG' | Fx;
  /** XAU/XAG: bir birimdeki saf metal (gram). Döviz: 1. */
  grams: number;
  /** Hesap eklerken önerilen ad. */
  defaultName: string;
};

const coin = (code: string, label: string, short: string, gross: number): AssetDef => ({
  code, label, short, unit: short.toLocaleLowerCase('tr-TR'), decimals: 0, group: 'altin', base: 'XAU', grams: gross * 0.916, defaultName: label,
});

export const ASSETS: AssetDef[] = [
  { code: 'gram', label: 'Gram altın (24 ayar)', short: 'Gram', unit: 'gr', decimals: 3, group: 'altin', base: 'XAU', grams: 1, defaultName: 'Gram altın' },
  coin('ceyrek', 'Çeyrek altın', 'Çeyrek', 1.754),
  coin('yarim', 'Yarım altın', 'Yarım', 3.508),
  coin('tam', 'Tam altın', 'Tam', 7.016),
  coin('ata', 'Ata / Cumhuriyet altını', 'Ata', 7.216),
  { code: '22ayar', label: '22 ayar bilezik (gram)', short: '22 ayar', unit: 'gr', decimals: 3, group: 'altin', base: 'XAU', grams: 0.916, defaultName: 'Bilezik' },
  { code: '14ayar', label: '14 ayar (gram)', short: '14 ayar', unit: 'gr', decimals: 3, group: 'altin', base: 'XAU', grams: 0.585, defaultName: '14 ayar altın' },
  { code: 'gumus', label: 'Gümüş (gram)', short: 'Gümüş', unit: 'gr', decimals: 3, group: 'altin', base: 'XAG', grams: 1, defaultName: 'Gümüş' },
  { code: 'USD', label: 'Amerikan doları', short: 'Dolar', unit: '$', decimals: 2, group: 'doviz', base: 'USD', grams: 1, defaultName: 'Dolar' },
  { code: 'EUR', label: 'Euro', short: 'Euro', unit: '€', decimals: 2, group: 'doviz', base: 'EUR', grams: 1, defaultName: 'Euro' },
  { code: 'GBP', label: 'İngiliz sterlini', short: 'Sterlin', unit: '£', decimals: 2, group: 'doviz', base: 'GBP', grams: 1, defaultName: 'Sterlin' },
  { code: 'CHF', label: 'İsviçre frangı', short: 'Frank', unit: 'CHF', decimals: 2, group: 'doviz', base: 'CHF', grams: 1, defaultName: 'Frank' },
];

export const assetDef = (code: string | null | undefined): AssetDef | null => ASSETS.find((a) => a.code === code) ?? null;

/** Ağdan gelen ham fiyatlar; önbellekte bu saklanır. */
export type RawPrices = {
  /** Çekildiği an (ISO). */
  at: string;
  /** TCMB bülteninin tarihi (YYYY-AA-GG). */
  fxDate: string | null;
  /** 1 birim dövizin TL karşılığı (döviz alış). */
  fx: Partial<Record<Fx, number>>;
  /** Ons fiyatı, USD. */
  xauUsd: number | null;
  xagUsd: number | null;
};

/** TCMB today.xml → tarih ve döviz alış kurları. Bulunamayan kur yazılmaz. */
export function parseTcmb(xml: string): { date: string | null; fx: Partial<Record<Fx, number>> } {
  const d = /Tarih="(\d{2})\.(\d{2})\.(\d{4})"/.exec(xml);
  const fx: Partial<Record<Fx, number>> = {};
  for (const code of FX_CODES) {
    const block = new RegExp(`<Currency[^>]*Kod="${code}"[^>]*>([\\s\\S]*?)</Currency>`).exec(xml)?.[1];
    if (!block) continue;
    const unit = Number(/<Unit>\s*([\d.]+)\s*<\/Unit>/.exec(block)?.[1] ?? '1');
    const buying = Number(/<ForexBuying>\s*([\d.]+)\s*<\/ForexBuying>/.exec(block)?.[1]);
    if (Number.isFinite(buying) && buying > 0 && unit > 0) fx[code] = buying / unit;
  }
  return { date: d ? `${d[3]}-${d[2]}-${d[1]}` : null, fx };
}

/** gold-api.com yanıtı → USD fiyat; beklenmedik yanıtta null. */
export function parseSpot(json: unknown): number | null {
  if (!json || typeof json !== 'object') return null;
  const o = json as { price?: unknown; currency?: unknown };
  if (o.currency !== undefined && o.currency !== 'USD') return null;
  return typeof o.price === 'number' && Number.isFinite(o.price) && o.price > 0 ? o.price : null;
}

/** Ham fiyatlardan her varlığın 1 biriminin TL fiyatı. Hesaplanamayan varlık listede olmaz. */
export function priceMap(raw: RawPrices | null): PriceMap {
  const out: PriceMap = {};
  if (!raw) return out;
  const usd = raw.fx.USD;
  for (const a of ASSETS) {
    if (a.base === 'XAU' || a.base === 'XAG') {
      const ounce = a.base === 'XAU' ? raw.xauUsd : raw.xagUsd;
      if (ounce && usd) out[a.code] = (ounce * usd * a.grams) / TROY_OUNCE_GRAMS;
    } else {
      const rate = raw.fx[a.base];
      if (rate) out[a.code] = rate;
    }
  }
  return out;
}

/** Hangi kaynaklara gidilecek: yalnızca tutulan varlıkların ihtiyacı kadar. Hiç varlık yoksa hiçbiri. */
export function neededSources(codes: (string | null | undefined)[]): { fx: boolean; gold: boolean; silver: boolean } {
  const defs = codes.map(assetDef).filter((a): a is AssetDef => !!a);
  const gold = defs.some((a) => a.base === 'XAU');
  const silver = defs.some((a) => a.base === 'XAG');
  // Altın ve gümüşün TL fiyatı için de dolar kuru gerekir.
  return { fx: defs.length > 0, gold, silver };
}

/** Önbellekteki fiyat bu kadar dakikadan eskiyse yenilenir. */
export const PRICE_TTL_MIN = 15;

export function isStale(raw: RawPrices | null, now: Date, ttlMin = PRICE_TTL_MIN): boolean {
  if (!raw) return true;
  const t = Date.parse(raw.at);
  return !Number.isFinite(t) || now.getTime() - t >= ttlMin * 60_000 || t > now.getTime() + 60_000;
}

/** Önbellek: güncel ham fiyat ve önceki günden kalan son fiyatlar ("dünden bu yana" için). */
export type PriceCache = { raw: RawPrices | null; prev: { date: string; map: PriceMap } | null };

/**
 * Yeni fiyat geldiğinde önbelleği günceller. Eldeki fiyat önceki bir güne aitse o günün kapanışı sayılır.
 * Yeni gelen fiyatta eksik kalan kaynak (biri yanıt vermediyse) eskisinden tamamlanır.
 */
export function rollPrices(cache: PriceCache, fresh: RawPrices): PriceCache {
  const old = cache.raw;
  const merged: RawPrices = {
    at: fresh.at,
    fxDate: fresh.fxDate ?? old?.fxDate ?? null,
    fx: { ...(old?.fx ?? {}), ...fresh.fx },
    xauUsd: fresh.xauUsd ?? old?.xauUsd ?? null,
    xagUsd: fresh.xagUsd ?? old?.xagUsd ?? null,
  };
  let prev = cache.prev;
  if (old) {
    const oldDay = localDate(new Date(old.at));
    if (oldDay < localDate(new Date(fresh.at))) prev = { date: oldDay, map: priceMap(old) };
  }
  return { raw: merged, prev };
}

/** Önbellek metni → PriceCache; bozuksa boş. */
export function readPriceCache(text: string | null): PriceCache {
  const empty: PriceCache = { raw: null, prev: null };
  if (!text) return empty;
  try {
    const o = JSON.parse(text) as PriceCache;
    if (!o || typeof o !== 'object') return empty;
    const raw = o.raw && typeof o.raw.at === 'string' && o.raw.fx && typeof o.raw.fx === 'object' ? o.raw : null;
    const prev = o.prev && typeof o.prev.date === 'string' && o.prev.map && typeof o.prev.map === 'object' ? o.prev : null;
    return { raw, prev };
  } catch {
    return empty;
  }
}

/** Önceki güne göre değişim, yüzde (bir ondalık). Karşılaştırılacak fiyat yoksa null. */
export function changePct(now: PriceMap, prev: PriceCache['prev'], code: string): number | null {
  const a = now[code];
  const b = prev?.map[code];
  if (!a || !b) return null;
  return Math.round(((a - b) / b) * 1000) / 10;
}

/** Değişimin karşılaştırıldığı gün: "dün" ya da "15 Aralık". */
export function sinceLabel(prevDate: string, today: string): string {
  if (prevDate === shiftDay(today, -1)) return 'dünden bu yana';
  // Ayrılma hâli bulunma ekinden: "Aralık'ta" → "Aralık’tan".
  return `${Number(prevDate.slice(8, 10))} ${monthLocative(prevDate.slice(0, 7)).replace("'", '’')}n bu yana`;
}

/** Miktar biçimi: 12000 → "12 çeyrek", 2500 → "2,5 gr", 1200000 → "1.200 $". */
export function formatUnits(unitsMilli: number, code: string | null | undefined): string {
  const def = assetDef(code);
  const v = unitsMilli / 1000;
  const sign = v < 0 ? '−' : '';
  const dec = def?.decimals ?? 3;
  const [int, frac = ''] = Math.abs(v).toFixed(dec).split('.');
  const trimmed = frac.replace(/0+$/, '');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped}${trimmed ? ',' + trimmed : ''}${def ? ' ' + def.unit : ''}`;
}

/** "12,5" → 12500. En çok `decimals` ondalık; geçersiz ya da sıfırsa null. */
export function parseUnits(text: string, decimals = 3): number | null {
  const cleaned = text.replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
  if (!new RegExp(`^\\d+(\\.\\d{0,${decimals}})?$`).test(cleaned)) return null;
  const milli = Math.round(Number(cleaned) * 1000);
  return milli > 0 ? milli : null;
}

/** 12500 → "12,5" (girdi kutusu için). */
export const unitsToText = (unitsMilli: number) => String(unitsMilli / 1000).replace('.', ',');

export type Holding = {
  unitsMilli: number;
  /** Elde kalan miktarın ortalama maliyeti. */
  costKurus: number;
  /** Satılan (ya da harcanan) kısmın kârı/zararı. */
  realizedKurus: number;
  /** Güncel fiyatla değer; fiyat yoksa null. */
  valueKurus: number | null;
  /** Değer − maliyet (gerçekleşmemiş). */
  gainKurus: number | null;
  gainPct: number | null;
};

/**
 * Ortalama maliyet yöntemiyle varlık durumu. Açılışta girilen miktar ve maliyetle başlar;
 * giren miktar maliyete eklenir, çıkan miktar ortalama maliyetinden düşer.
 * Miktarı olmayan işlem (TL bakiye düzeltmesi gibi) hesaba katılmaz.
 */
export function holding(account: LedgerAccount, txs: LedgerTx[], priceTl?: number | null): Holding {
  let units = account.openingUnitsMilli ?? 0;
  let cost = units > 0 ? account.openingKurus : 0;
  let realized = 0;
  const mine = txs
    .filter((t) => t.unitsMilli && signedFor(t, account.id) !== 0)
    .sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)));
  for (const t of mine) {
    const u = t.unitsMilli ?? 0;
    if (signedFor(t, account.id) > 0) {
      units += u;
      cost += t.amountKurus;
    } else {
      const take = Math.min(u, Math.max(0, units));
      const costOut = units > 0 ? Math.round((cost * take) / units) : 0;
      realized += t.amountKurus - costOut;
      units -= u;
      cost = units > 0 ? cost - costOut : 0;
    }
  }
  const value = priceTl != null && priceTl > 0 ? unitsValueKurus(units, priceTl) : null;
  // Maliyet bugünkü değerle girildiyse kuruş yuvarlaması "+0,01 ₺" göstermesin: 1 ₺'den küçük fark sıfır.
  const diff = value != null && units > 0 ? value - cost : null;
  const gain = diff != null && Math.abs(diff) < 100 ? 0 : diff;
  return {
    unitsMilli: units,
    costKurus: cost,
    realizedKurus: realized,
    valueKurus: value,
    gainKurus: gain,
    gainPct: gain != null && cost > 0 ? Math.round((gain / cost) * 1000) / 10 : null,
  };
}
