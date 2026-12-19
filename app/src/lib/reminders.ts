/**
 * Bildirim planı (docs/03): son ödeme (3 gün önce + aynı gün), hesap kesimi (bir gün önce),
 * günlük kayıt hatırlatması, bütçe %80 / aşım. Saf fonksiyonlar; zamanlama native katmanda.
 *
 * Plan her açılışta ve veri değişince baştan kurulur: tutarlar güncel kalır, ödenen kartın
 * hatırlatması kalkar. Uygulama uzun süre açılmazsa günlük hatırlatma 14 gün sonra kendiliğinden biter
 * (bırakmış birini rahatsız etmemek için).
 *
 * "Tutarları gizle" açıksa bildirim metninde tutar yazılmaz: kilit ekranında görünür.
 */
import { formatKurus, percentAccusative, spentByCategory, stateOf, type Budget, type BudgetState } from './budget.ts';
import { cardCycle, dateInMonth, type CardInfo } from './card.ts';
import { shiftDay, type LedgerTx } from './ledger.ts';

export type ReminderPrefs = { payments: boolean; statement: boolean; daily: boolean; budget: boolean; payday?: boolean };
export const DEFAULT_PREFS: ReminderPrefs = { payments: true, statement: true, daily: true, budget: true, payday: true };

export type Reminder = { id: string; date: string; hour: number; minute: number; title: string; body: string };

export const CARD_HOUR = 10;
export const DAILY_HOUR = 21;
const DAILY_DAYS = 14;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dayMonth = (d: string) => `${Number(d.slice(8))} ${AYLAR[Number(d.slice(5, 7)) - 1]}`;

export type PlanInput = {
  cards: (CardInfo & { name: string })[];
  txs: LedgerTx[];
  prefs: ReminderPrefs;
  hideAmounts: boolean;
  /** "YYYY-MM-DD", yerel. */
  today: string;
  /** Gece yarısından beri geçen dakika, yerel. Bugünün geçmiş saatleri planlanmaz. */
  nowMinutes: number;
  /** Maaş günleri (planı yapılmamış bu dönemin başı ve bir sonraki); sabah "planını yap" hatırlatması. */
  paydays?: string[];
};

export function planReminders({ cards, txs, prefs, hideAmounts, today, nowMinutes, paydays = [] }: PlanInput): Reminder[] {
  const out: Reminder[] = [];
  const future = (date: string, hour: number) => date > today || (date === today && hour * 60 > nowMinutes);
  const add = (r: Reminder) => {
    if (future(r.date, r.hour)) out.push(r);
  };
  const money = (k: number) => (hideAmounts ? '' : formatKurus(k));

  for (const c of cards) {
    const cycle = cardCycle(c, txs, today);
    if (!cycle) continue;

    if (prefs.payments && cycle.upcoming.amountKurus > 0) {
      const u = cycle.upcoming;
      const est = u.final ? '' : 'tahmini ';
      const amount = hideAmounts ? '' : ` Borç ${est}${money(u.amountKurus)}, asgari ${money(u.minKurus)}.`;
      add({
        id: `odeme-3-${c.id}-${u.dueDate}`,
        date: shiftDay(u.dueDate, -3),
        hour: CARD_HOUR,
        minute: 0,
        title: 'Kart ödemesi yaklaşıyor',
        body: `${c.name} için son ödeme 3 gün sonra, ${dayMonth(u.dueDate)}.${amount}`,
      });
      add({
        id: `odeme-0-${c.id}-${u.dueDate}`,
        date: u.dueDate,
        hour: CARD_HOUR,
        minute: 0,
        title: 'Bugün son ödeme günü',
        body: `${c.name} kartının son ödeme günü bugün.${amount}`,
      });
    }

    if (prefs.statement && c.statementDay) {
      const [y, m] = today.split('-').map(Number);
      for (let i = 0; i < 2; i++) {
        const kesim = dateInMonth(y, m + i, c.statementDay);
        const spent = kesim === cycle.nextStatement && cycle.periodSpendKurus > 0 && !hideAmounts;
        add({
          id: `kesim-${c.id}-${kesim}`,
          date: shiftDay(kesim, -1),
          hour: CARD_HOUR,
          minute: 0,
          title: 'Hesap kesimi yarın',
          body: `${c.name} kartının hesap kesimi yarın.${spent ? ` Bu dönemde şu ana kadar ${money(cycle.periodSpendKurus)} harcandı.` : ''}`,
        });
      }
    }
  }

  if (prefs.payday) {
    for (const date of new Set(paydays)) {
      add({
        id: `maas-${date}`,
        date,
        hour: CARD_HOUR,
        minute: 0,
        title: 'Bugün maaş günü',
        body: 'Bu ayın planını bir dakikada yap: sabit giderler, birikim ve günlük harcama hakkın.',
      });
    }
  }

  if (prefs.daily) {
    const loggedToday = txs.some((t) => t.date === today);
    for (let i = loggedToday ? 1 : 0; i < DAILY_DAYS; i++) {
      const date = shiftDay(today, i);
      add({
        id: `gunluk-${date}`,
        date,
        hour: DAILY_HOUR,
        minute: 0,
        title: 'Bugünün harcamaları',
        body: 'Bugün harcama yaptıysan eklemeyi unutma; ay sonu raporun doğru çıksın.',
      });
    }
  }

  return out.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour || a.id.localeCompare(b.id));
}

export type BudgetAlert = { category: string; state: Exclude<BudgetState, 'rahat'>; title: string; body: string };

const RANK: Record<BudgetState, number> = { rahat: 0, yaklasti: 1, asti: 2 };

/**
 * Bir değişiklikle (işlem ekleme) %80 ya da limit eşiğini yeni geçen kategoriler.
 * Aynı eşik için ikinci kez uyarmaz: önceki durum zaten o eşikteyse sessiz.
 */
export function budgetAlerts(
  budgets: Budget[],
  before: LedgerTx[],
  after: LedgerTx[],
  month: string,
  label: (c: string) => string,
  hideAmounts: boolean,
): BudgetAlert[] {
  const was = spentByCategory(before, month);
  const now = spentByCategory(after, month);
  const out: BudgetAlert[] = [];
  for (const b of budgets) {
    const s0 = stateOf(was[b.category] ?? 0, b.limitKurus);
    const spent = now[b.category] ?? 0;
    const s1 = stateOf(spent, b.limitKurus);
    if (RANK[s1] <= RANK[s0] || s1 === 'rahat') continue;
    const name = label(b.category);
    if (s1 === 'yaklasti') {
      const pct = percentAccusative(Math.floor((spent / b.limitKurus) * 100));
      out.push({
        category: b.category,
        state: s1,
        title: 'Bütçe sınırına yaklaştın',
        body: hideAmounts
          ? `${name} bütçesinin ${pct} kullanıldı.`
          : `${name} bütçesinin ${pct} kullanıldı; ay sonuna ${formatKurus(b.limitKurus - spent)} kaldı.`,
      });
    } else {
      out.push({
        category: b.category,
        state: s1,
        title: 'Bütçe aşıldı',
        body: hideAmounts
          ? `${name} bu ay planın üstüne çıktı. Diğer kategorilerden dengeleyebilirsin.`
          : `${name} bu ay planın ${formatKurus(spent - b.limitKurus)} üstüne çıktı. Diğer kategorilerden dengeleyebilirsin.`,
      });
    }
  }
  return out;
}
