import { formatTL } from './money.ts';

/**
 * Akçe Premium: Google Play'de tek abonelik ürünü, iki temel plan (aylık, yıllık); deneme ücretsiz teklif olarak
 * Play Console'da tanımlanır. Fiyatı ve deneme süresini uygulama Google Play'den okur, kendisi belirlemez.
 */
export const PREMIUM_PRODUCT = 'akce_premium';

/** Ücretsiz kullanımda ayda okunabilecek fiş fotoğrafı (karekod sınırsız). */
export const FREE_OCR_PER_MONTH = 10;

/** Google Play abonelik yönetimi (iptal, ödeme yöntemi). */
export function manageUrl(packageName: string, productId = PREMIUM_PRODUCT): string {
  return `https://play.google.com/store/account/subscriptions?sku=${encodeURIComponent(productId)}&package=${encodeURIComponent(packageName)}`;
}

// Yerel modülün (AkceBilling) döndürdükleri.
export type PricePhase = {
  formattedPrice: string;
  priceMicros: number;
  currency: string;
  /** ISO 8601 süre: P7D, P1W, P1M, P1Y. */
  period: string;
  cycles: number;
  /** 1 sürekli yenilenir, 2 belli sayıda, 3 yenilenmez. */
  recurrence: number;
};
export type SubOffer = { basePlanId: string; offerId: string | null; offerToken: string; tags: string[]; phases: PricePhase[] };
export type SubProduct = { productId: string; title: string; offers: SubOffer[] };
export type StorePurchase = {
  products: string[];
  token: string;
  orderId: string | null;
  /** 1 satın alındı, 2 ödeme bekleniyor. */
  state: number;
  acknowledged: boolean;
  autoRenewing: boolean;
  time: number;
};

/** Ekranda gösterilen plan: temel plan + (varsa) ücretsiz deneme teklifi. */
export type Plan = {
  basePlanId: string;
  offerToken: string;
  kind: 'aylik' | 'yillik' | 'diger';
  /** Yenilenen fiyatın süresi. */
  period: string;
  price: string;
  priceMicros: number;
  currency: string;
  /** Ücretsiz deneme süresi (ISO), yoksa null. */
  trial: string | null;
};

type Period = { n: number; unit: 'D' | 'W' | 'M' | 'Y' };

export function parsePeriod(iso: string): Period | null {
  const m = /^P(\d+)([DWMY])$/.exec(iso);
  return m ? { n: Number(m[1]), unit: m[2] as Period['unit'] } : null;
}

const UNIT_TEXT: Record<Period['unit'], string> = { D: 'gün', W: 'hafta', M: 'ay', Y: 'yıl' };

/** "P7D" → "7 gün", "P1M" → "1 ay". */
export function periodText(iso: string): string {
  const p = parsePeriod(iso);
  return p ? `${p.n} ${UNIT_TEXT[p.unit]}` : iso;
}

/** Fiyatın yanında: "P1M" → "ay", "P3M" → "3 ay". */
export function perText(iso: string): string {
  const p = parsePeriod(iso);
  if (!p) return iso;
  return p.n === 1 ? UNIT_TEXT[p.unit] : periodText(iso);
}

function months(iso: string): number | null {
  const p = parsePeriod(iso);
  if (!p) return null;
  if (p.unit === 'M') return p.n;
  if (p.unit === 'Y') return p.n * 12;
  return null;
}

/** Yenilenen aşama: sürekli yenilenen, yoksa son aşama. */
function recurring(o: SubOffer): PricePhase | null {
  return o.phases.find((p) => p.recurrence === 1) ?? o.phases[o.phases.length - 1] ?? null;
}

function freeTrial(o: SubOffer): PricePhase | null {
  const first = o.phases[0];
  return first && first.priceMicros === 0 && o.phases.length > 1 ? first : null;
}

/**
 * Her temel plan için bir teklif: kullanıcının alabileceği ücretsiz deneme varsa o, yoksa temel plan.
 * (Google Play yalnızca kullanıcının uygun olduğu teklifleri döndürür; daha önce deneme kullanan görmez.)
 * Sıra: yıllık, aylık, diğerleri.
 */
export function choosePlans(products: SubProduct[], productId = PREMIUM_PRODUCT): Plan[] {
  const product = products.find((p) => p.productId === productId);
  if (!product) return [];
  const byBase = new Map<string, SubOffer[]>();
  for (const o of product.offers) byBase.set(o.basePlanId, [...(byBase.get(o.basePlanId) ?? []), o]);
  const plans: Plan[] = [];
  for (const [basePlanId, offers] of byBase) {
    const offer = offers.find((o) => freeTrial(o)) ?? offers.find((o) => o.offerId === null) ?? offers[0];
    const rec = recurring(offer);
    if (!rec) continue;
    const m = months(rec.period);
    plans.push({
      basePlanId,
      offerToken: offer.offerToken,
      kind: m === 12 ? 'yillik' : m === 1 ? 'aylik' : 'diger',
      period: rec.period,
      price: rec.formattedPrice,
      priceMicros: rec.priceMicros,
      currency: rec.currency,
      trial: freeTrial(offer)?.period ?? null,
    });
  }
  const rank = { yillik: 0, aylik: 1, diger: 2 };
  return plans.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

/** Yıllık planın aylık karşılığı (yalnızca TL'de): "33,25 ₺". */
export function perMonthText(plan: Plan): string | null {
  const m = months(plan.period);
  if (!m || m <= 1 || plan.currency !== 'TRY') return null;
  return formatTL(Math.floor(plan.priceMicros / 1e4 / m) / 100);
}

/** Yıllık plan aylığa göre yüzde kaç ucuz (aynı para biriminde); kazanç yoksa null. */
export function savingPercent(plans: Plan[]): number | null {
  const monthly = plans.find((p) => p.kind === 'aylik');
  const yearly = plans.find((p) => p.kind === 'yillik');
  if (!monthly || !yearly || monthly.currency !== yearly.currency || monthly.priceMicros <= 0) return null;
  const pct = Math.round((1 - yearly.priceMicros / (12 * monthly.priceMicros)) * 100);
  return pct > 0 ? pct : null;
}

/** Satın alma düğmesi. */
export function buyLabel(plan: Plan): string {
  return plan.trial ? `${periodText(plan.trial)} ücretsiz dene` : 'Abone ol';
}

/** Düğmenin altındaki açık koşullar (Google Play abonelik kuralları gereği). */
export function planTerms(plan: Plan): string {
  const renew = `${plan.price} / ${perText(plan.period)}`;
  const cancel = "İstediğin zaman Google Play'den iptal edebilirsin; iptal edince dönem sonuna kadar Premium sürer.";
  if (plan.trial) {
    return `${periodText(plan.trial)} ücretsiz, sonra ${renew}, otomatik yenilenir. Deneme bitmeden iptal edersen ücret alınmaz. ${cancel}`;
  }
  return `${renew}, otomatik yenilenir. ${cancel}`;
}

export type PremiumStatus = 'var' | 'beklemede' | 'yok';

/** Satın alınmış Premium varsa 'var'; ödemesi bekleyen (ör. havale) varsa 'beklemede'. */
export function premiumStatus(purchases: StorePurchase[], productId = PREMIUM_PRODUCT): PremiumStatus {
  const mine = purchases.filter((p) => p.products.includes(productId));
  if (mine.some((p) => p.state === 1)) return 'var';
  if (mine.some((p) => p.state === 2)) return 'beklemede';
  return 'yok';
}

/** Onaylanması gereken satın alımlar (3 gün içinde onaylanmazsa Google iade eder). */
export function toAcknowledge(purchases: StorePurchase[]): string[] {
  return purchases.filter((p) => p.state === 1 && !p.acknowledged).map((p) => p.token);
}

// Google Play sonuç kodları (BillingResponseCode).
export const BILLING_OK = 0;
export const BILLING_CANCELED = 1;
export const BILLING_ALREADY_OWNED = 7;

/** Kullanıcıya gösterilecek hata; vazgeçtiyse ya da sorun yoksa null. */
export function billingErrorText(code: number): string | null {
  switch (code) {
    case BILLING_OK:
    case BILLING_CANCELED:
    case BILLING_ALREADY_OWNED:
      return null;
    case 2: // SERVICE_UNAVAILABLE
    case 12: // NETWORK_ERROR
    case -1: // SERVICE_DISCONNECTED
    case -3: // SERVICE_TIMEOUT
      return "Google Play'e bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.";
    case 3: // BILLING_UNAVAILABLE
      return "Bu cihazda Google Play ile satın alma yapılamıyor. Play Store'un güncel ve Google hesabının açık olduğundan emin ol.";
    case 4: // ITEM_UNAVAILABLE
      return 'Bu abonelik şu an satın alınamıyor. Daha sonra tekrar dene.';
    default:
      return 'Satın alma tamamlanamadı. Tekrar dene.';
  }
}

/** Fiş okuma sayacı ayarlarda "YYYY-MM:sayı" olarak; ay değişince sıfırlanır. */
export function ocrUsed(stored: string | null, today: string): number {
  if (!stored) return 0;
  const [month, n] = stored.split(':');
  const count = Number(n);
  return month === today.slice(0, 7) && Number.isInteger(count) && count > 0 ? count : 0;
}

export function ocrUsageAfterScan(stored: string | null, today: string): string {
  return `${today.slice(0, 7)}:${ocrUsed(stored, today) + 1}`;
}

/** Bu ay kalan ücretsiz fiş okuma. */
export function ocrLeft(used: number): number {
  return Math.max(0, FREE_OCR_PER_MONTH - used);
}

export function ocrLeftText(left: number): string {
  return left > 0 ? `Bu ay ${left} ücretsiz fiş okuma hakkın kaldı.` : 'Bu ayki ücretsiz fiş okuma hakkın bitti.';
}
