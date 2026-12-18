/**
 * Hesap ve işlem hesapları. Saf fonksiyonlar, dışa bağımlılık yok (birim testi kolay olsun).
 * Bütün tutarlar kuruş cinsinden tam sayı.
 */

export type AccountType = 'banka' | 'kart' | 'nakit' | 'altin';
/** Kategorili işlem türleri. */
export type EntryKind = 'gider' | 'gelir';
/** Transfer: `accountId` → `toAccountId` (kart borcu ödeme, ATM'den çekme, hesaplar arası). */
export type TxKind = EntryKind | 'transfer';

export const TRANSFER_CATEGORY = 'transfer';

export type LedgerAccount = {
  id: string;
  type: AccountType;
  /** Altın/döviz hesabında: alış maliyeti (TL). Diğerlerinde açılış bakiyesi; kartta limit. */
  openingKurus: number;
  /** Yalnızca 'altin' türünde: izlenen varlık (bkz. assets.ts). Boşsa hesap TL ile tutulur. */
  asset?: string | null;
  /** Varlık hesabında açılıştaki miktar × 1000 (12 çeyrek → 12000, 2,5 gram → 2500). */
  openingUnitsMilli?: number | null;
};

/** Varlık kodu → 1 birimin TL fiyatı. */
export type PriceMap = Record<string, number>;

/** Miktar (× 1000) ile birim fiyattan kuruş değer. */
export const unitsValueKurus = (unitsMilli: number, priceTl: number) => Math.round((unitsMilli / 1000) * priceTl * 100);
export type LedgerTx = {
  id: string;
  accountId: string;
  /** Yalnızca transferde dolu: paranın gittiği hesap. */
  toAccountId: string | null;
  kind: TxKind;
  amountKurus: number;
  category: string;
  date: string;
  createdAt: string;
  /** Taksit sayısı; 1 = peşin. Yalnızca kartla giderde 1'den büyük olur. */
  installments: number;
  /**
   * Yalnızca kartla giderde: uygulama dışında ödenmiş ilk taksit sayısı. Geçmiş tarihli harcama girilirken
   * son ödeme günü geçmiş taksitler; her biri kendi son ödeme gününde ödenmiş sayılır. Boş = 0.
   */
  paidInstallments?: number;
  /** Varlık hesabına dokunan işlemde el değiştiren miktar × 1000 (yön tutarın yönüyle aynı). */
  unitsMilli?: number | null;
};

/** Ödenmiş sayılan taksitlerin toplamı. Kuruş artığı ilk taksitte (bkz. `postings`). */
export function paidKurus(t: LedgerTx): number {
  if (t.kind !== 'gider') return 0;
  const n = Math.max(1, t.installments ?? 1);
  const k = Math.min(n, Math.max(0, t.paidInstallments ?? 0));
  if (k === 0) return 0;
  return t.amountKurus - Math.floor(t.amountKurus / n) * (n - k);
}

export type Balance = {
  /** Banka/nakit/altın: güncel bakiye. Kart: güncel borç (artı = borç). */
  kurus: number;
  /** Yalnızca kart: kullanılabilir limit. */
  availableKurus?: number;
};

/**
 * İşlemin bir hesaba etkisi: + giren, − çıkan para. İşlem o hesabı ilgilendirmiyorsa 0.
 * Kart için de aynı yön: harcama −, karta yapılan ödeme +.
 */
export function signedFor(t: LedgerTx, accountId: string): number {
  if (t.kind === 'transfer') {
    if (t.toAccountId === accountId && t.accountId !== accountId) return t.amountKurus;
    if (t.accountId === accountId && t.toAccountId !== accountId) return -t.amountKurus;
    return 0;
  }
  if (t.accountId !== accountId) return 0;
  return t.kind === 'gelir' ? t.amountKurus : -t.amountKurus;
}

export const touchesAccount = (t: LedgerTx, accountId: string) => t.accountId === accountId || t.toAccountId === accountId;

/** Varlık hesabındaki güncel miktar (× 1000): açılış ± işlemlerdeki miktarlar. */
export function unitsHeld(account: LedgerAccount, txs: LedgerTx[]): number {
  let u = account.openingUnitsMilli ?? 0;
  for (const t of txs) {
    if (!t.unitsMilli) continue;
    const s = signedFor(t, account.id);
    if (s > 0) u += t.unitsMilli;
    else if (s < 0) u -= t.unitsMilli;
  }
  return u;
}

/**
 * Hesap bakiyeleri. `prices` verilirse altın/döviz hesabı miktar × güncel fiyatla değerlenir;
 * fiyat yoksa (çevrimdışı, ilk açılış) TL defteri kullanılır: maliyet ± işlemler.
 */
export function balances(accounts: LedgerAccount[], txs: LedgerTx[], prices?: PriceMap | null): Record<string, Balance> {
  const flow: Record<string, number> = {};
  const units: Record<string, number> = {};
  const add = (id: string, v: number) => (flow[id] = (flow[id] ?? 0) + v);
  const addUnits = (id: string, v: number) => (units[id] = (units[id] ?? 0) + v);
  const cards = new Set(accounts.filter((a) => a.type === 'kart').map((a) => a.id));
  for (const t of txs) {
    if (t.kind === 'transfer') {
      add(t.accountId, -t.amountKurus);
      if (t.toAccountId) add(t.toAccountId, t.amountKurus);
      if (t.unitsMilli && t.toAccountId !== t.accountId) {
        addUnits(t.accountId, -t.unitsMilli);
        if (t.toAccountId) addUnits(t.toAccountId, t.unitsMilli);
      }
    } else {
      add(t.accountId, t.kind === 'gelir' ? t.amountKurus : -t.amountKurus);
      if (t.unitsMilli) addUnits(t.accountId, t.kind === 'gelir' ? t.unitsMilli : -t.unitsMilli);
      // Uygulama dışında ödenmiş taksitler kart borcundan düşer (banka bakiyesi zaten güncel girildi).
      if (cards.has(t.accountId)) add(t.accountId, paidKurus(t));
    }
  }
  const out: Record<string, Balance> = {};
  for (const a of accounts) {
    const f = flow[a.id] ?? 0;
    if (a.type === 'kart') {
      // Kartla harcama borcu artırır, karta gelen ödeme/iade azaltır. Açılış tutarı limittir.
      const debt = -f;
      out[a.id] = { kurus: debt, availableKurus: a.openingKurus - debt };
    } else if (a.asset && prices?.[a.asset] != null) {
      out[a.id] = { kurus: unitsValueKurus((a.openingUnitsMilli ?? 0) + (units[a.id] ?? 0), prices[a.asset]) };
    } else {
      out[a.id] = { kurus: a.openingKurus + f };
    }
  }
  return out;
}

/** Varlıklar (banka, nakit, altın) ve kart borçları ayrı ayrı. */
export function worth(accounts: LedgerAccount[], txs: LedgerTx[], prices?: PriceMap | null): { assetsKurus: number; cardDebtKurus: number; netKurus: number } {
  const b = balances(accounts, txs, prices);
  let assets = 0;
  let debt = 0;
  for (const a of accounts) {
    if (a.type === 'kart') debt += b[a.id].kurus;
    else assets += b[a.id].kurus;
  }
  return { assetsKurus: assets, cardDebtKurus: debt, netKurus: assets - debt };
}

/** Net durum: varlıklar − kart borçları. */
export function netWorthKurus(accounts: LedgerAccount[], txs: LedgerTx[], prices?: PriceMap | null): number {
  const b = balances(accounts, txs, prices);
  return accounts.reduce((s, a) => s + (a.type === 'kart' ? -b[a.id].kurus : b[a.id].kurus), 0);
}

/** "2026-12" biçiminde ay anahtarı. */
export const monthKey = (date: string) => date.slice(0, 7);

export function monthTotals(txs: LedgerTx[], month: string) {
  let gelir = 0;
  let gider = 0;
  for (const t of txs) {
    // Transfer para el değiştirir ama gelir ya da gider değildir.
    if (monthKey(t.date) !== month || t.kind === 'transfer') continue;
    if (t.kind === 'gelir') gelir += t.amountKurus;
    else gider += t.amountKurus;
  }
  return { gelir, gider, net: gelir - gider };
}

/** En son kullanılan kategoriler (tekrarsız), en yenisi önce; eksik kalırsa varsayılanlarla tamamlanır. */
export function recentCategories(txs: LedgerTx[], kind: EntryKind, defaults: string[], limit = 6): string[] {
  const out: string[] = [];
  for (const t of newestFirst(txs)) {
    if (t.kind === kind && !out.includes(t.category)) out.push(t.category);
    if (out.length === limit) return out;
  }
  for (const d of defaults) {
    if (out.length === limit) break;
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

/**
 * Hızlı girişte önerilecek hesap: bu türde (gider/gelir) en son kullanılan hesap.
 * Hiç yoksa: gelir için kart olmayan ilk hesap (maaş karta yatmaz), gider için ilk hesap.
 */
export function lastUsedAccountId(txs: LedgerTx[], accounts: { id: string; type: AccountType }[], kind?: EntryKind): string | null {
  const last = newestFirst(txs).find((t) => t.kind !== 'transfer' && (!kind || t.kind === kind) && accounts.some((a) => a.id === t.accountId));
  if (last) return last.accountId;
  const fallback = kind === 'gelir' ? accounts.find((a) => a.type !== 'kart') : undefined;
  return fallback?.id ?? accounts[0]?.id ?? null;
}

/**
 * Transfer için önerilen hesaplar: son transferdeki çift; yoksa kart olmayan ilk hesaptan
 * ilk karta (en sık transfer kart borcu ödemesi), kart yoksa sıradaki hesaba.
 */
export function transferDefaults(txs: LedgerTx[], accounts: { id: string; type: AccountType }[]): { from: string | null; to: string | null } {
  const exists = (id: string | null) => !!id && accounts.some((a) => a.id === id);
  const last = newestFirst(txs).find((t) => t.kind === 'transfer' && exists(t.accountId) && exists(t.toAccountId));
  if (last) return { from: last.accountId, to: last.toAccountId };
  const from = accounts.find((a) => a.type !== 'kart') ?? accounts[0];
  if (!from) return { from: null, to: null };
  const to = accounts.find((a) => a.id !== from.id && a.type === 'kart') ?? accounts.find((a) => a.id !== from.id);
  return { from: from.id, to: to?.id ?? null };
}

export function newestFirst<T extends { date: string; createdAt: string }>(txs: T[]): T[] {
  return [...txs].sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));
}

/** Gün gün gruplar, en yeni gün önce. */
export function groupByDay<T extends { date: string; createdAt: string }>(txs: T[]): { date: string; items: T[] }[] {
  const groups: { date: string; items: T[] }[] = [];
  for (const t of newestFirst(txs)) {
    const g = groups[groups.length - 1];
    if (g && g.date === t.date) g.items.push(t);
    else groups.push({ date: t.date, items: [t] });
  }
  return groups;
}

/** Yerel saatle "YYYY-MM-DD". */
export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "YYYY-MM-DD" ± gün. */
export function shiftDay(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + delta));
}

/**
 * Ay takvimi ızgarası, haftanın ilk günü pazartesi. Ay dışındaki hücreler null.
 * Satır sayısı 4-6.
 */
export function monthGrid(month: string): (string | null)[][] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // pazartesi = 0
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
  while (cells.length % 7) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** "14 Aralık 2026" */
export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${AYLAR[m - 1]} ${y}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${AYLAR[m - 1]} ${y}`;
};

export const monthName = (month: string) => AYLAR[Number(month.split('-')[1]) - 1];

/** Bulunma hâli: "Ocak'ta", "Nisan'da", "Eylül'de" (ses uyumu ve sert ünsüz benzeşmesi). */
const AY_EKI = ["'ta", "'ta", "'ta", "'da", "'ta", "'da", "'da", "'ta", "'de", "'de", "'da", "'ta"];
export const monthLocative = (month: string) => {
  const i = Number(month.split('-')[1]) - 1;
  return AYLAR[i] + AY_EKI[i];
};

export function dayLabel(date: string, today = localDate()): string {
  if (date === today) return 'Bugün';
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const t = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  if ((t.getTime() - dt.getTime()) / 86_400_000 === 1) return 'Dün';
  return `${d} ${AYLAR[m - 1]} ${GUNLER[dt.getDay()]}`;
}

/** Hızlı giriş tuş takımı: tutar metnine bir tuş ekler. Virgülden sonra en çok 2 hane, en çok 9 tam hane. */
export function pressAmountKey(current: string, key: string): string {
  if (key === 'sil') return current.slice(0, -1);
  if (key === ',') {
    if (current.includes(',')) return current;
    return (current === '' ? '0' : current) + ',';
  }
  const [int, frac] = current.split(',');
  if (frac !== undefined) return frac.length >= 2 ? current : current + key;
  if (int === '0') return key; // baştaki sıfır
  if (int.length >= 9) return current;
  return current + key;
}

/** Tuş takımı metni → kuruş. "1250,5" → 125050. Boşsa 0. */
export function amountTextToKurus(text: string): number {
  if (!text) return 0;
  const [int, frac = ''] = text.split(',');
  return Number(int || '0') * 100 + Number((frac + '00').slice(0, 2));
}

/** Kuruş → tuş takımı metni (düzenleme için): 125050 → "1250,5", 120000 → "1200". */
export function kurusToAmountText(kurus: number): string {
  const int = Math.floor(kurus / 100);
  const frac = kurus % 100;
  if (frac === 0) return String(int);
  return `${int},${String(frac).padStart(2, '0').replace(/0$/, '')}`;
}

/** Tuş takımı metnini binlik ayraçla gösterir: "1250,5" → "1.250,5". */
export function displayAmountText(text: string): string {
  if (!text) return '0';
  const [int, frac] = text.split(',');
  const grouped = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac === undefined ? grouped : `${grouped},${frac}`;
}
