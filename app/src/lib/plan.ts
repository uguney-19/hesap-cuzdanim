/**
 * Maaş günü ve günlük harcama hakkı. Saf fonksiyonlar; tutarlar kuruş, tarihler "YYYY-AA-GG".
 *
 * Dönem: maaş gününden bir sonraki maaş gününün öncesine kadar (maaş günü bilinmiyorsa takvim ayı).
 * Maaş ödeme gününden birkaç gün önce yattıysa (hafta sonu, bayram) dönem o gün başlar.
 *
 * Harcama hakkı = dönemin geliri − sabit giderler − birikim planı − dönemde yapılan diğer harcamalar.
 * Sabit gider: düzenli giderler (kira, abonelik; dönemde vakti gelen ya da gelecek olanlar) ve önceki dönemlerde
 * yapılmış alışverişlerin bu döneme düşen taksitleri. Transferler (kart ödemesi dahil) sayılmaz: kart harcaması
 * yapıldığı gün sayılır, ödemesi ikinci kez gider olmaz. Günlük hak, kalan tutarın kalan günlere bölünmesidir.
 */
import { dateInMonth, daysBetween, postings } from './card.ts';
import { monthTotals, shiftDay, shiftMonth, type LedgerTx } from './ledger.ts';
import { occurrences, type RecurringRule } from './recurring.ts';

export const SALARY_CATEGORY = 'maas';
/** Maaş bu kadar gün erken yatarsa dönem o gün başlar. */
export const EARLY_DAYS = 4;

export type PaydaySource = 'ayar' | 'tekrar' | 'gecmis' | 'yok';

/**
 * Maaş günü: ayarda seçildiyse o; yoksa düzenli maaş kaydından (en büyüğü); o da yoksa son dört ayda
 * maaş kategorisindeki gelirlerin en sık günü. Bulunamazsa null (dönem = takvim ayı).
 */
export function detectPayday(setting: number, rules: RecurringRule[], txs: LedgerTx[], today: string): { day: number | null; source: PaydaySource } {
  if (setting >= 1 && setting <= 31) return { day: setting, source: 'ayar' };
  const incomeRules = rules.filter((r) => r.kind === 'gelir');
  const salary = incomeRules.filter((r) => r.category === SALARY_CATEGORY);
  const pick = [...(salary.length ? salary : incomeRules)].sort((a, b) => b.amountKurus - a.amountKurus)[0];
  if (pick) return { day: pick.day, source: 'tekrar' };
  const since = shiftMonth(today.slice(0, 7), -4) + '-01';
  const count = new Map<number, { n: number; last: string }>();
  for (const t of txs) {
    if (t.kind !== 'gelir' || t.category !== SALARY_CATEGORY || t.date < since || t.date > today) continue;
    const d = Number(t.date.slice(8, 10));
    const c = count.get(d) ?? { n: 0, last: '' };
    count.set(d, { n: c.n + 1, last: t.date > c.last ? t.date : c.last });
  }
  const best = [...count.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last.localeCompare(a[1].last))[0];
  return best ? { day: best[0], source: 'gecmis' } : { day: null, source: 'yok' };
}

export type PayPeriod = {
  /** İlk gün (maaşın yattığı gün). */
  start: string;
  /** Son gün (bir sonraki maaştan önceki gün). */
  end: string;
  /** Bir sonraki maaş günü. */
  next: string;
  payday: number | null;
};

/** Bugünü içeren dönem. `txs` verilirse erken yatan maaş dönemi erken başlatır. */
export function payPeriod(payday: number | null, today: string, txs: LedgerTx[] = []): PayPeriod {
  const [y, m] = today.split('-').map(Number);
  if (!payday) {
    const start = dateInMonth(y, m, 1);
    const next = dateInMonth(y, m + 1, 1);
    return { start, end: shiftDay(next, -1), next, payday: null };
  }
  const thisMonth = dateInMonth(y, m, payday);
  const salaryDays = txs.filter((t) => t.kind === 'gelir' && t.category === SALARY_CATEGORY && t.date <= today).map((t) => t.date);
  /** [from, to) aralığına yatmış ilk maaş. */
  const firstSalary = (from: string, to: string) => salaryDays.filter((d) => d >= from && d < to).sort()[0];
  let start: string;
  let next: string;
  const early = today < thisMonth ? firstSalary(shiftDay(thisMonth, -EARLY_DAYS), thisMonth) : undefined;
  if (today >= thisMonth || early) {
    // Bu ayın maaş günü geldi ya da maaş birkaç gün erken yattı.
    start = early ?? thisMonth;
    next = dateInMonth(y, m + 1, payday);
  } else {
    start = dateInMonth(y, m - 1, payday);
    next = thisMonth;
  }
  if (!early) start = firstSalary(shiftDay(start, -EARLY_DAYS), start) ?? start;
  return { start, end: shiftDay(next, -1), next, payday };
}

/** Bir dönem için birikim planı (maaş günü ekranında kaydedilir). */
export type PeriodPlan = {
  start: string;
  savingKurus: number;
  savedAt: string;
  /** Bu dönem birikimden hedeflere eklenen (plan güncellenince ikinci kez eklenmez). */
  goalsKurus?: number;
};

export function readPeriodPlan(text: string | null): PeriodPlan | null {
  if (!text) return null;
  try {
    const o = JSON.parse(text) as PeriodPlan;
    return o && typeof o.start === 'string' && Number.isInteger(o.savingKurus) && o.savingKurus >= 0 ? o : null;
  } catch {
    return null;
  }
}

export type FixedItem = { key: string; label: string; category: string; date: string; kurus: number; kind: 'tekrar' | 'taksit'; done: boolean };

export type Allowance = {
  period: PayPeriod;
  /** Dönemde gelen ve gelecek (düzenli) gelir. `estimated`: hiç yoksa son üç ayın ortalaması kullanıldı. */
  receivedKurus: number;
  expectedKurus: number;
  incomeKurus: number;
  incomeEstimated: boolean;
  fixed: FixedItem[];
  fixedKurus: number;
  /** Bu dönemin birikim planı (kaydedilmemişse 0). */
  savingKurus: number;
  planned: boolean;
  /** Dönemde yapılan diğer harcamalar (taksitlinin bu döneme düşen payı). */
  spentKurus: number;
  spentTodayKurus: number;
  /** Dönemin sonuna kadar harcanabilecek (eksiyse planın üstünde). */
  leftKurus: number;
  /** Bugün dahil kalan gün. */
  daysLeft: number;
  daysTotal: number;
  /** Günün başındaki hak ve bugünden kalan. */
  dailyKurus: number;
  todayLeftKurus: number;
};

/** Düzenli giderin oluşturduğu işlem mi (aynı hesap, kategori, tutar ve tekrar günü). */
function recurringKey(t: { accountId: string; category: string; amountKurus: number; date: string }) {
  return `${t.accountId}|${t.category}|${t.amountKurus}|${t.date}`;
}

/** Günlük harcama hakkı. Gelir hiç bilinmiyorsa null. */
export function allowance(opts: {
  txs: LedgerTx[];
  rules: RecurringRule[];
  period: PayPeriod;
  today: string;
  plan: PeriodPlan | null;
  /** Kategori → ad (sabit gider listesi için). */
  label?: (category: string) => string;
}): Allowance | null {
  const { txs, rules, period, today, plan } = opts;
  const label = opts.label ?? ((c: string) => c);
  const inPeriod = (d: string) => d >= period.start && d <= period.end;

  // Gelir: dönemde kaydedilmiş olanlar ve henüz işlenmemiş düzenli gelirler.
  let received = 0;
  for (const t of txs) if (t.kind === 'gelir' && inPeriod(t.date)) received += t.amountKurus;
  let expected = 0;
  const after = (r: RecurringRule) => [shiftDay(period.start, -1), r.lastDate ?? '', shiftDay(today, -1)].sort()[2];
  for (const r of rules) if (r.kind === 'gelir') expected += r.amountKurus * occurrences(r, after(r), period.end).length;
  let income = received + expected;
  let incomeEstimated = false;
  if (income <= 0) {
    // Son üç tam ayın ortalaması.
    const m0 = today.slice(0, 7);
    const months = [1, 2, 3].map((i) => shiftMonth(m0, -i));
    const totals = months.map((m) => monthTotals(txs, m).gelir).filter((g) => g > 0);
    if (!totals.length) return null;
    income = Math.round(totals.reduce((s, g) => s + g, 0) / totals.length);
    incomeEstimated = true;
  }

  // Sabit: dönemdeki düzenli giderler (işlenmiş ya da gelecek).
  const fixed: FixedItem[] = [];
  const recurringTx = new Set<string>();
  for (const r of rules) {
    if (r.kind !== 'gider') continue;
    for (const d of occurrences(r, shiftDay(period.start, -1), period.end)) {
      if (d < r.startDate) continue;
      const done = !!r.lastDate && d <= r.lastDate;
      recurringTx.add(recurringKey({ accountId: r.accountId, category: r.category, amountKurus: r.amountKurus, date: d }));
      fixed.push({ key: `r-${r.id}-${d}`, label: r.note || label(r.category), category: r.category, date: d, kurus: r.amountKurus, kind: 'tekrar', done });
    }
  }
  // Önceki dönemlerden kalan taksitler ve dönemdeki diğer harcamalar.
  let spent = 0;
  let spentToday = 0;
  const installments: Record<string, { kurus: number; date: string }> = {};
  for (const t of txs) {
    if (t.kind !== 'gider') continue;
    if (inPeriod(t.date) && recurringTx.has(recurringKey(t))) continue;
    for (const p of postings(t)) {
      if (!inPeriod(p.date)) continue;
      if (t.date < period.start) {
        const g = (installments[t.category] ??= { kurus: 0, date: p.date });
        g.kurus += p.amountKurus;
        if (p.date < g.date) g.date = p.date;
      } else {
        spent += p.amountKurus;
        if (t.date === today) spentToday += p.amountKurus;
      }
    }
  }
  for (const [c, g] of Object.entries(installments)) {
    fixed.push({ key: `t-${c}`, label: `${label(c)} taksitleri`, category: c, date: g.date, kurus: g.kurus, kind: 'taksit', done: g.date <= today });
  }
  fixed.sort((a, b) => a.date.localeCompare(b.date) || b.kurus - a.kurus);
  const fixedKurus = fixed.reduce((s, f) => s + f.kurus, 0);
  const planned = !!plan && plan.start === period.start;
  const saving = planned ? plan!.savingKurus : 0;
  const left = income - fixedKurus - saving - spent;
  const daysLeft = Math.max(1, daysBetween(today, period.end) + 1);
  const daily = Math.floor((left + spentToday) / daysLeft);
  return {
    period,
    receivedKurus: received,
    expectedKurus: expected,
    incomeKurus: income,
    incomeEstimated,
    fixed,
    fixedKurus,
    savingKurus: saving,
    planned,
    spentKurus: spent,
    spentTodayKurus: spentToday,
    leftKurus: left,
    daysLeft,
    daysTotal: daysBetween(period.start, period.end) + 1,
    dailyKurus: daily,
    todayLeftKurus: daily - spentToday,
  };
}

/** Birikim önerileri: gelirin %10/%20'si ve hedeflerin bu ay istediği (varsa), 100 ₺'ye yuvarlanmış. */
export function savingOptions(incomeKurus: number, goalsNeedKurus: number): { key: string; label: string; kurus: number }[] {
  const r = (k: number) => Math.round(k / 100_00) * 100_00;
  const out = [
    { key: '0', label: 'Bu ay yok', kurus: 0 },
    { key: '10', label: '%10', kurus: r(incomeKurus * 0.1) },
    { key: '20', label: '%20', kurus: r(incomeKurus * 0.2) },
  ];
  if (goalsNeedKurus > 0) out.push({ key: 'hedef', label: 'Hedeflerime göre', kurus: Math.ceil(goalsNeedKurus / 100_00) * 100_00 });
  return out;
}

/** Ana sayfa maaş günü kartı: dönem yeni başladı (ilk 5 gün), maaş geldi ve plan yapılmadı. */
export function paydayDue(a: Allowance | null, today: string): boolean {
  if (!a || a.planned || !a.period.payday || a.receivedKurus <= 0) return false;
  return daysBetween(a.period.start, today) <= 5;
}
