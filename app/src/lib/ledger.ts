/**
 * Hesap ve işlem hesapları. Saf fonksiyonlar, dışa bağımlılık yok (birim testi kolay olsun).
 * Bütün tutarlar kuruş cinsinden tam sayı.
 */

export type AccountType = 'banka' | 'kart' | 'nakit' | 'altin';
export type TxKind = 'gider' | 'gelir';

export type LedgerAccount = { id: string; type: AccountType; openingKurus: number };
export type LedgerTx = { id: string; accountId: string; kind: TxKind; amountKurus: number; category: string; date: string; createdAt: string };

export type Balance = {
  /** Banka/nakit/altın: güncel bakiye. Kart: güncel borç (artı = borç). */
  kurus: number;
  /** Yalnızca kart: kullanılabilir limit. */
  availableKurus?: number;
};

const signed = (t: LedgerTx) => (t.kind === 'gelir' ? t.amountKurus : -t.amountKurus);

export function balances(accounts: LedgerAccount[], txs: LedgerTx[]): Record<string, Balance> {
  const flow: Record<string, number> = {};
  for (const t of txs) flow[t.accountId] = (flow[t.accountId] ?? 0) + signed(t);
  const out: Record<string, Balance> = {};
  for (const a of accounts) {
    const f = flow[a.id] ?? 0;
    if (a.type === 'kart') {
      // Kartla harcama borcu artırır, karta gelen ödeme/iade azaltır. Açılış tutarı limittir.
      const debt = -f;
      out[a.id] = { kurus: debt, availableKurus: a.openingKurus - debt };
    } else {
      out[a.id] = { kurus: a.openingKurus + f };
    }
  }
  return out;
}

/** Net durum: varlıklar − kart borçları. */
export function netWorthKurus(accounts: LedgerAccount[], txs: LedgerTx[]): number {
  const b = balances(accounts, txs);
  return accounts.reduce((s, a) => s + (a.type === 'kart' ? -b[a.id].kurus : b[a.id].kurus), 0);
}

/** "2026-12" biçiminde ay anahtarı. */
export const monthKey = (date: string) => date.slice(0, 7);

export function monthTotals(txs: LedgerTx[], month: string) {
  let gelir = 0;
  let gider = 0;
  for (const t of txs) {
    if (monthKey(t.date) !== month) continue;
    if (t.kind === 'gelir') gelir += t.amountKurus;
    else gider += t.amountKurus;
  }
  return { gelir, gider, net: gelir - gider };
}

/** En son kullanılan kategoriler (tekrarsız), en yenisi önce; eksik kalırsa varsayılanlarla tamamlanır. */
export function recentCategories(txs: LedgerTx[], kind: TxKind, defaults: string[], limit = 6): string[] {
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

/** Son işlemde kullanılan hesap; hiç işlem yoksa ilk hesap. */
/**
 * Hızlı girişte önerilecek hesap: bu türde (gider/gelir) en son kullanılan hesap.
 * Hiç yoksa: gelir için kart olmayan ilk hesap (maaş karta yatmaz), gider için ilk hesap.
 */
export function lastUsedAccountId(txs: LedgerTx[], accounts: { id: string; type: AccountType }[], kind?: TxKind): string | null {
  const last = newestFirst(txs).find((t) => (!kind || t.kind === kind) && accounts.some((a) => a.id === t.accountId));
  if (last) return last.accountId;
  const fallback = kind === 'gelir' ? accounts.find((a) => a.type !== 'kart') : undefined;
  return fallback?.id ?? accounts[0]?.id ?? null;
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

/** Tuş takımı metnini binlik ayraçla gösterir: "1250,5" → "1.250,5". */
export function displayAmountText(text: string): string {
  if (!text) return '0';
  const [int, frac] = text.split(',');
  const grouped = (int || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return frac === undefined ? grouped : `${grouped},${frac}`;
}
