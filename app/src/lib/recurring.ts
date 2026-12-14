/**
 * Tekrarlayan işlemler: kira, maaş, abonelik, fatura. Her ay aynı gün.
 * Vakti gelen tekrarlar uygulama açılınca işleme dönüşür (en çok MAX_CATCH_UP adet, uzun aradan sonra çığ olmasın).
 */
import { dateInMonth } from './card.ts';
import type { EntryKind } from './ledger.ts';

export type RecurringRule = {
  id: string;
  accountId: string;
  kind: EntryKind;
  amountKurus: number;
  category: string;
  note: string | null;
  /** Ayın günü (1-31; kısa ayda son gün). */
  day: number;
  /** İlk tekrarın en erken tarihi. */
  startDate: string;
  /** En son işleme dönüştürülen tekrarın tarihi. */
  lastDate: string | null;
};

export const MAX_CATCH_UP = 24;

const ym = (d: string) => d.split('-').map(Number) as [number, number, number];

/** (after, until] aralığındaki tekrar tarihleri, başlangıçtan önce olmayanlar. */
export function occurrences(rule: Pick<RecurringRule, 'day' | 'startDate'>, after: string, until: string, limit = 400): string[] {
  const out: string[] = [];
  const [y0, m0] = ym(after > rule.startDate ? after : rule.startDate);
  for (let i = 0; out.length < limit; i++) {
    const d = dateInMonth(y0, m0 + i, rule.day);
    if (d > until) break;
    if (d > after && d >= rule.startDate) out.push(d);
  }
  return out;
}

/** İşleme dönüştürülmesi gereken tarihler (bugün dahil). */
export function dueDates(rule: RecurringRule, today: string): string[] {
  const after = rule.lastDate ?? '0000-00-00';
  const all = occurrences(rule, after, today);
  return all.slice(-MAX_CATCH_UP);
}

/** Sıradaki tekrar: bugün ya da sonrasındaki, henüz işlenmemiş ilk tarih. */
export function nextDate(rule: RecurringRule, today: string): string {
  const after = [rule.lastDate ?? '', prevDay(today)].sort().at(-1)!;
  const [y, m] = ym(today);
  return occurrences(rule, after, dateInMonth(y + 3, m, 31), 1)[0];
}

function prevDay(d: string): string {
  const [y, m, dd] = ym(d);
  const t = new Date(y, m - 1, dd - 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Bir ayda, bugünden sonra gelecek (henüz işlenmemiş) tekrarlar. */
export function upcomingInMonth(rules: RecurringRule[], month: string, today: string): { date: string; rule: RecurringRule }[] {
  const [y, m] = month.split('-').map(Number);
  const start = dateInMonth(y, m, 1);
  const end = dateInMonth(y, m, 31);
  const out: { date: string; rule: RecurringRule }[] = [];
  for (const r of rules) {
    const after = [prevDay(start), today, r.lastDate ?? ''].sort().at(-1)!;
    for (const d of occurrences(r, after, end)) out.push({ date: d, rule: r });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** "her ayın 5'i", "her ayın 31'i (kısa ayda son gün)" */
export function dayText(day: number): string {
  // Türkçe sıra sayısı eki: 1'i 2'si 3'ü 4'ü 5'i 6'sı 7'si 8'i 9'u 10'u 20'si 30'u
  const last = day % 10;
  const tens = Math.floor(day / 10);
  const ek =
    last === 0
      ? ['', "'u", "'si", "'u"][tens]
      : ["", "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"][last];
  return `her ayın ${day}${ek}`;
}
