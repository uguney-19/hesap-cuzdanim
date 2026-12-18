/**
 * Kredi kartı döngüsü: hesap kesim, son ödeme, dönem borcu, asgari ödeme, "bugün hangi kartla?".
 * Saf fonksiyonlar; tutarlar kuruş, tarihler "YYYY-MM-DD".
 */
import { localDate, signedFor, type LedgerTx } from './ledger.ts';

type CardDays = { id?: string; statementDay: number | null; dueDay: number | null };

export type CardInfo = { id: string; openingKurus: number; statementDay: number | null; dueDay: number | null };

const p2 = (n: number) => String(n).padStart(2, '0');
const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();
const parts = (d: string) => d.split('-').map(Number) as [number, number, number];

/** Ayın `day`. günü; ay kısaysa son günü (31 → 28 Şubat). */
export function dateInMonth(y: number, m: number, day: number): string {
  const yy = y + Math.floor((m - 1) / 12);
  const mm = ((((m - 1) % 12) + 12) % 12) + 1;
  return `${yy}-${p2(mm)}-${p2(Math.min(day, daysInMonth(yy, mm)))}`;
}

export function daysBetween(from: string, to: string): number {
  const [a, b, c] = parts(from);
  const [x, y, z] = parts(to);
  return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86_400_000);
}

/** `date` gününü kapsayan hesap kesimi: o tarihte ya da sonrasındaki ilk kesim. Kesim günü yapılan harcama o ekstreye girer. */
export function statementCovering(statementDay: number, date: string): string {
  const [y, m] = parts(date);
  const here = dateInMonth(y, m, statementDay);
  return here >= date ? here : dateInMonth(y, m + 1, statementDay);
}

/** `today` gününden önce kesilmiş son ekstre. */
export function lastClosedStatement(statementDay: number, today: string): string {
  const [y, m] = parts(today);
  const here = dateInMonth(y, m, statementDay);
  return here < today ? here : dateInMonth(y, m - 1, statementDay);
}

/** Ekstrenin son ödeme günü: kesimden sonraki ilk `dueDay`. */
export function dueDateFor(statement: string, dueDay: number): string {
  const [y, m] = parts(statement);
  const here = dateInMonth(y, m, dueDay);
  return here > statement ? here : dateInMonth(y, m + 1, dueDay);
}

/** Borca etkisi: + borç artar (harcama, karttan nakit), − azalır (ödeme, iade). */
const debtDelta = (t: LedgerTx, cardId: string) => -signedFor(t, cardId);

/** Tarihe ay ekler; ay kısaysa son güne yaslanır (31 Ocak + 1 ay = 28 Şubat). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return dateInMonth(y, m + n, d);
}

/**
 * Bankaların yaptığı gibi taksit bölme: her taksit kuruşa aşağı yuvarlanır, artan kuruşlar ilk taksite eklenir.
 * 49.999,00 / 9 → ilk taksit 5.555,48, sonraki 8 taksit 5.555,44.
 */
export function installmentSplit(amountKurus: number, installments: number): { firstKurus: number; restKurus: number } {
  const n = Math.max(1, installments);
  const restKurus = Math.floor(amountKurus / n);
  return { firstKurus: amountKurus - restKurus * (n - 1), restKurus };
}

/**
 * Ekstreye giren kalemler. Peşin işlem tek kalem. Taksitli harcamada her taksit bir ay arayla ayrı kalem;
 * kuruş artığı ilk taksite eklenir (12.500,00 / 12 → 1.041,74 + 11 × 1.041,66).
 * Limitten ise harcamanın tamamı hemen düşer (bkz. `balances`).
 */
export function postings(t: LedgerTx): { date: string; amountKurus: number }[] {
  const n = Math.max(1, t.installments ?? 1);
  if (n === 1) return [{ date: t.date, amountKurus: t.amountKurus }];
  const { firstKurus: first, restKurus: base } = installmentSplit(t.amountKurus, n);
  return Array.from({ length: n }, (_, i) => ({ date: addMonths(t.date, i), amountKurus: i === 0 ? first : base }));
}

/**
 * Kalemin ödeneceği gün: kartın günleri varsa o kalemin girdiği ekstrenin son ödeme günü,
 * yoksa kalemin ayının son günü.
 */
export function payDateFor(card: CardDays, date: string): string {
  if (card.statementDay && card.dueDay) return dueDateFor(statementCovering(card.statementDay, date), card.dueDay);
  const [y, m] = parts(date);
  return dateInMonth(y, m, 31);
}

/** `today` itibarıyla son ödeme günü geçmiş kalem sayısı: geçmiş tarihli harcamada uygulama dışında ödenmiş olanlar. */
export function overdueInstallments(card: CardDays, date: string, installments: number, today = localDate()): number {
  const n = Math.max(1, installments);
  let k = 0;
  while (k < n && payDateFor(card, addMonths(date, k)) < today) k++;
  return k;
}

/** Uygulama dışında ödenmiş sayılan taksitler; her biri son ödeme gününde karta yapılmış ödeme gibi. */
function paidPostings(t: LedgerTx, card: CardInfo): { date: string; amountKurus: number }[] {
  const k = t.kind === 'gider' && t.accountId === card.id ? (t.paidInstallments ?? 0) : 0;
  if (k <= 0) return [];
  return postings(t)
    .slice(0, k)
    .map((p) => ({ date: payDateFor(card, p.date), amountKurus: p.amountKurus }));
}

function debtThrough(txs: LedgerTx[], card: CardInfo, until: string): number {
  let s = 0;
  for (const t of txs) {
    const d = debtDelta(t, card.id);
    if (d === 0) continue;
    for (const p of postings(t)) if (p.date <= until) s += Math.sign(d) * p.amountKurus;
    for (const p of paidPostings(t, card)) if (p.date <= until) s -= p.amountKurus;
  }
  return s;
}

function creditsBetween(txs: LedgerTx[], card: CardInfo, after: string, until: string): number {
  let s = 0;
  for (const t of txs) {
    const d = debtDelta(t, card.id);
    if (d < 0 && t.date > after && t.date <= until) s += -d;
    for (const p of paidPostings(t, card)) if (p.date > after && p.date <= until) s += p.amountKurus;
  }
  return s;
}

/**
 * Asgari ödeme oranı (BDDK, karar 11605, Kasım 2026): limit 100 bin TL'ye kadar %20,
 * 100-200 bin TL %30, üstü %40. Dönem borcu üzerinden. Tahminidir; ekstredeki tutar esastır.
 */
export const MIN_PAYMENT_TIERS: { upToKurus: number; rate: number }[] = [
  { upToKurus: 100_000_00, rate: 0.2 },
  { upToKurus: 200_000_00, rate: 0.3 },
  { upToKurus: Infinity, rate: 0.4 },
];

export function minPaymentKurus(statementKurus: number, limitKurus: number): number {
  const rate = MIN_PAYMENT_TIERS.find((t) => limitKurus <= t.upToKurus)!.rate;
  return Math.ceil(statementKurus * rate);
}

export type CardCycle = {
  lastStatement: string;
  nextStatement: string;
  /** Sıradaki son ödeme: kesilmiş ve ödenmemiş ekstre varsa onun, yoksa açık dönemin. */
  upcoming: { statement: string; dueDate: string; amountKurus: number; final: boolean; minKurus: number };
  /** Açık dönemde bugüne kadarki harcama. */
  periodSpendKurus: number;
};

export function cardCycle(card: CardInfo, txs: LedgerTx[], today = localDate()): CardCycle | null {
  if (!card.statementDay || !card.dueDay) return null;
  const S = lastClosedStatement(card.statementDay, today);
  const N = statementCovering(card.statementDay, today);
  const dueS = dueDateFor(S, card.dueDay);
  const remainingS = Math.max(0, debtThrough(txs, card, S) - creditsBetween(txs, card, S, today));

  let periodSpend = 0;
  for (const t of txs) {
    const d = debtDelta(t, card.id);
    if (d > 0) for (const p of postings(t)) if (p.date > S && p.date <= today) periodSpend += p.amountKurus;
  }

  const upcoming =
    today <= dueS && remainingS > 0
      ? { statement: S, dueDate: dueS, amountKurus: remainingS, final: true }
      : { statement: N, dueDate: dueDateFor(N, card.dueDay), amountKurus: Math.max(0, debtThrough(txs, card, N)), final: false };

  return {
    lastStatement: S,
    nextStatement: N,
    upcoming: { ...upcoming, minKurus: minPaymentKurus(upcoming.amountKurus, card.openingKurus) },
    periodSpendKurus: periodSpend,
  };
}

/** "Bugün hangi kartla?": bugünkü harcamanın ödemesi en geç hangi kartta gelir. */
export function bestCardToday(cards: CardInfo[], today = localDate()): { id: string; dueDate: string; days: number } | null {
  let best: { id: string; dueDate: string; days: number } | null = null;
  for (const c of cards) {
    if (!c.statementDay || !c.dueDay) continue;
    const due = dueDateFor(statementCovering(c.statementDay, today), c.dueDay);
    const days = daysBetween(today, due);
    if (!best || days > best.days) best = { id: c.id, dueDate: due, days };
  }
  return best;
}

export type PaymentEvent = {
  date: string;
  kind: 'son-odeme' | 'kesim';
  accountId: string;
  /** Bilinen ya da tahmini tutar; bilinmiyorsa null. */
  amountKurus: number | null;
  final: boolean;
};

/** Bir ayın kart olayları: hesap kesimleri ve son ödemeler. Tutar yalnız sıradaki ödeme için bilinir. */
export function cardEvents(cards: CardInfo[], txs: LedgerTx[], month: string, today = localDate()): PaymentEvent[] {
  const [y, m] = month.split('-').map(Number);
  const out: PaymentEvent[] = [];
  for (const c of cards) {
    if (!c.statementDay || !c.dueDay) continue;
    const cycle = cardCycle(c, txs, today)!;
    const kesim = dateInMonth(y, m, c.statementDay);
    out.push({ date: kesim, kind: 'kesim', accountId: c.id, amountKurus: null, final: false });
    // Bu aya düşen son ödeme hangi ekstrenin? Bir önceki ya da bu ayın kesimi.
    for (const S of [dateInMonth(y, m - 1, c.statementDay), kesim]) {
      const due = dueDateFor(S, c.dueDay);
      if (due.slice(0, 7) !== month) continue;
      let amount: number | null = null;
      let final = false;
      if (S === cycle.upcoming.statement) {
        amount = cycle.upcoming.amountKurus;
        final = cycle.upcoming.final;
      } else if (S < today) {
        // Geçmiş ekstre: o gün ne kadar borç kesildi (kayıt amaçlı).
        amount = Math.max(0, debtThrough(txs, c, S));
        final = true;
      }
      out.push({ date: due, kind: 'son-odeme', accountId: c.id, amountKurus: amount, final });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'son-odeme' ? -1 : 1));
}

/** "bugün", "yarın", "5 gün", "2 gün geçti" */
export function relativeDays(days: number): string {
  if (days === 0) return 'bugün';
  if (days === 1) return 'yarın';
  if (days < 0) return `${-days} gün geçti`;
  return `${days} gün`;
}

const monthOf = (d: string) => d.slice(0, 7);

/** Kalemin ödeneceği ay: kartın günleri varsa son ödeme ayı, yoksa kalemin ayı. */
function payMonth(card: CardInfo, date: string): string {
  if (card.statementDay && card.dueDay) return monthOf(dueDateFor(statementCovering(card.statementDay, date), card.dueDay));
  return monthOf(date);
}

export type InstallmentMonth = { month: string; totalKurus: number; byCard: Record<string, number> };

/** Önümüzdeki `months` ayın taksit yükü (yalnızca taksitli harcamalar), ödeneceği aya göre. */
export function installmentLoad(cards: CardInfo[], txs: LedgerTx[], today = localDate(), months = 12): InstallmentMonth[] {
  const [y, m] = parts(today);
  const out: InstallmentMonth[] = Array.from({ length: months }, (_, i) => ({ month: dateInMonth(y, m + i, 1).slice(0, 7), totalKurus: 0, byCard: {} }));
  const idx = new Map(out.map((o, i) => [o.month, i]));
  for (const t of txs) {
    if (t.kind !== 'gider' || t.installments <= 1) continue;
    const card = cards.find((c) => c.id === t.accountId);
    if (!card) continue;
    for (const p of postings(t)) {
      const i = idx.get(payMonth(card, p.date));
      if (i === undefined) continue;
      out[i].totalKurus += p.amountKurus;
      out[i].byCard[card.id] = (out[i].byCard[card.id] ?? 0) + p.amountKurus;
    }
  }
  return out;
}

export type ActiveInstallment = {
  txId: string;
  cardId: string;
  /** Ekstreye girmiş taksit sayısı (bugün dahil). */
  posted: number;
  total: number;
  monthlyKurus: number;
  remainingKurus: number;
  lastDate: string;
};

/** Bitmemiş taksitli harcamalar, en çok kalanı önce. */
export function activeInstallments(cards: CardInfo[], txs: LedgerTx[], today = localDate()): ActiveInstallment[] {
  const out: ActiveInstallment[] = [];
  for (const t of txs) {
    if (t.kind !== 'gider' || t.installments <= 1 || !cards.some((c) => c.id === t.accountId)) continue;
    const ps = postings(t);
    const posted = ps.filter((p) => p.date <= today).length;
    if (posted === ps.length) continue;
    out.push({
      txId: t.id,
      cardId: t.accountId,
      posted,
      total: ps.length,
      monthlyKurus: ps[ps.length - 1].amountKurus,
      remainingKurus: ps.filter((p) => p.date > today).reduce((s, p) => s + p.amountKurus, 0),
      lastDate: ps[ps.length - 1].date,
    });
  }
  return out.sort((a, b) => b.remainingKurus - a.remainingKurus);
}

/** Kartta henüz ekstreye girmemiş taksitlerin toplamı (açık dönemden sonrası). */
export function futureInstallmentsKurus(card: CardInfo, txs: LedgerTx[], today = localDate()): number {
  const after = card.statementDay ? statementCovering(card.statementDay, today) : today;
  let s = 0;
  for (const t of txs) {
    if (t.kind !== 'gider' || t.installments <= 1 || t.accountId !== card.id) continue;
    for (const p of postings(t)) if (p.date > after) s += p.amountKurus;
  }
  return s;
}
