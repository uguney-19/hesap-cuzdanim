/**
 * İşlem arama ve filtre. Saf; etiket ve hesap adı dışarıdan verilir (kullanıcı kategorileri dahil).
 */
import { monthKey, shiftMonth, type LedgerTx, type TxKind } from './ledger.ts';

export type Period = 'ay' | '3ay' | 'yil' | 'tumu';
export type TxFilter = {
  text: string;
  kind: TxKind | null;
  accountId: string | null;
  category: string | null;
  period: Period;
};

export const EMPTY_FILTER: TxFilter = { text: '', kind: null, accountId: null, category: null, period: 'tumu' };

export const PERIOD_LABEL: Record<Period, string> = { ay: 'Bu ay', '3ay': 'Son 3 ay', yil: 'Bu yıl', tumu: 'Tümü' };

/** Arama ya da filtre açık mı (açıksa ay görünümü yerine sonuç listesi). */
export const filterActive = (f: TxFilter) =>
  f.text.trim() !== '' || f.kind !== null || f.accountId !== null || f.category !== null || f.period !== 'tumu';

/** Türkçe harfleri sadeleştirip küçük harfe çevirir: "Süt" ve "sut", "İade" ve "iade" eşleşir. */
export function fold(s: string): string {
  return s
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

/** "250" → tam kısmı 250 olan tutarlar; "250,5" / "250,50" → tam o tutar. Sayı değilse null. */
function amountMatcher(q: string): ((kurus: number) => boolean) | null {
  const m = q.replace(/\s/g, '').match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/);
  if (!m) return null;
  const lira = Number(m[1].replace(/\./g, ''));
  if (m[2] === undefined) return (k) => Math.floor(k / 100) === lira;
  const kurus = lira * 100 + Number(m[2].padEnd(2, '0'));
  return (k) => k === kurus;
}

export function periodStart(period: Period, today: string): string | null {
  const month = monthKey(today);
  if (period === 'ay') return `${month}-01`;
  if (period === '3ay') return `${shiftMonth(month, -2)}-01`;
  if (period === 'yil') return `${today.slice(0, 4)}-01-01`;
  return null;
}

export function filterTransactions<T extends LedgerTx & { note?: string | null }>(
  txs: T[],
  f: TxFilter,
  ctx: { categoryLabel: (id: string) => string; accountName: (id: string | null) => string; today: string },
): T[] {
  const start = periodStart(f.period, ctx.today);
  const words = fold(f.text).split(/\s+/).filter(Boolean);
  const amount = words.length === 1 ? amountMatcher(f.text.trim()) : null;
  return txs.filter((t) => {
    if (start && t.date < start) return false;
    if (f.kind && t.kind !== f.kind) return false;
    if (f.accountId && t.accountId !== f.accountId && t.toAccountId !== f.accountId) return false;
    if (f.category && t.category !== f.category) return false;
    if (words.length === 0) return true;
    if (amount && amount(t.amountKurus)) return true;
    const hay = fold(
      [t.note ?? '', t.kind === 'transfer' ? 'transfer' : ctx.categoryLabel(t.category), ctx.accountName(t.accountId), t.toAccountId ? ctx.accountName(t.toAccountId) : ''].join(' '),
    );
    return words.every((w) => hay.includes(w));
  });
}

/** Liste toplamları: transfer gelir/gider sayılmaz. */
export function listTotals(txs: LedgerTx[]): { gelir: number; gider: number; net: number } {
  let gelir = 0;
  let gider = 0;
  for (const t of txs) {
    if (t.kind === 'gelir') gelir += t.amountKurus;
    else if (t.kind === 'gider') gider += t.amountKurus;
  }
  return { gelir, gider, net: gelir - gider };
}
