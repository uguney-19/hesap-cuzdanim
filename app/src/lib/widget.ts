/**
 * Ana ekran aracının (widget) verisi. Uygulama açıkken hesaplanır, telefonda uygulamanın kendi alanına yazılır;
 * araç şifreli veritabanını açamaz, yalnızca bunu okur. Tutarlar kuruş, tarihler "YYYY-MM-DD".
 *
 * Araç (Kotlin, `modules/akce-widget`) uygulama açılmadan da birkaç şeyi kendisi günceller:
 * - bütçede "günde X": kalan bütçe / ayın kalan günü (her gün değişir),
 * - sıradaki ödeme: listeden tarihi bugün ya da sonra olan ilk kalem,
 * - ay değiştiyse tutar göstermez, "Akçe'yi aç" der (eski ayın rakamı yeni ay gibi görünmesin).
 */
import { summarize, type Budget } from './budget.ts';
import { cardCycle, daysBetween, type CardInfo } from './card.ts';
import { localDate, monthKey, monthName, monthTotals, type AccountType, type LedgerTx } from './ledger.ts';
import { nextDate, type RecurringRule } from './recurring.ts';

export const WIDGET_VERSION = 1;
/** Bu kadar gün içindeki ödemeler araca yazılır. */
export const PAYMENT_WINDOW_DAYS = 45;
const MAX_PAYMENTS = 6;

export type WidgetPayment = { date: string; title: string; amountKurus: number };

export type WidgetData =
  /** Premium değil (ve Google Play'den satın alınabiliyor): araç Premium'a çağırır, rakam yazılmaz. */
  | { v: typeof WIDGET_VERSION; state: 'premium' }
  | {
      v: typeof WIDGET_VERSION;
      state: 'hazir';
      month: string;
      monthName: string;
      /** "Tutarları gizle" açık: tutarlar hiç yazılmaz, araçta "•••" görünür. */
      hidden: boolean;
      /** Ana sayfadaki gibi: işlem tarihindeki tam tutar. Gizliyken null. */
      spentKurus: number | null;
      incomeKurus: number | null;
      /** Bütçe sayfasındaki gibi (taksit her ay kendi payı). Bütçe yoksa ya da gizliyken null. */
      budget: { limitKurus: number; spentKurus: number } | null;
      /** Gizliyken tutarlar 0 yazılır. */
      payments: WidgetPayment[];
    };

type Input = {
  accounts: (CardInfo & { name: string; type: AccountType })[];
  txs: LedgerTx[];
  recurring: RecurringRule[];
  budgets: Budget[];
  hidden: boolean;
  /** Premium kapısı: satın alınabiliyor ve Premium değil. */
  locked: boolean;
  /** Düzenli işlemin adı (not yoksa kategori adı). */
  label: (rule: RecurringRule) => string;
  today?: string;
};

export function widgetData({ accounts, txs, recurring, budgets, hidden, locked, label, today = localDate() }: Input): WidgetData {
  if (locked) return { v: WIDGET_VERSION, state: 'premium' };
  const month = monthKey(today);
  const totals = monthTotals(txs, month);
  const sum = budgets.length > 0 ? summarize(budgets, txs, month, today) : null;

  const payments: WidgetPayment[] = [];
  for (const card of accounts.filter((a) => a.type === 'kart')) {
    const up = cardCycle(card, txs, today)?.upcoming;
    if (up && up.amountKurus > 0) payments.push({ date: up.dueDate, title: card.name, amountKurus: up.amountKurus });
  }
  for (const rule of recurring) {
    if (rule.kind !== 'gider') continue;
    const date = nextDate(rule, today);
    if (date) payments.push({ date, title: label(rule), amountKurus: rule.amountKurus });
  }
  const soon = payments
    .filter((p) => p.date >= today && daysBetween(today, p.date) <= PAYMENT_WINDOW_DAYS)
    .sort((a, b) => a.date.localeCompare(b.date) || b.amountKurus - a.amountKurus)
    .slice(0, MAX_PAYMENTS)
    .map((p) => (hidden ? { ...p, amountKurus: 0 } : p));

  return {
    v: WIDGET_VERSION,
    state: 'hazir',
    month,
    monthName: monthName(month),
    hidden,
    spentKurus: hidden ? null : totals.gider,
    incomeKurus: hidden ? null : totals.gelir,
    budget: sum && !hidden ? { limitKurus: sum.limitKurus, spentKurus: sum.spentKurus } : null,
    payments: soon,
  };
}
