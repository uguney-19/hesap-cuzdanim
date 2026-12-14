/**
 * Bütçe (docs/03): kategori bazlı aylık limit, geçmiş 3 aydan öneri, %80'de nazik uyarı.
 * Saf fonksiyonlar; tutarlar kuruş, aylar "YYYY-MM".
 *
 * Taksitli harcama, ekstreye girdiği gibi her ay kendi payı kadar sayılır: 12 taksitli telefon
 * aldığın ayın bütçesini tek başına doldurmaz. Peşin harcamanın tamamı o aya yazılır.
 */
import { postings } from './card.ts';
import { localDate, monthKey, shiftMonth, type LedgerTx } from './ledger.ts';

export type Budget = { category: string; limitKurus: number };

/** Uyarı eşiği: limitin bu oranına gelince nazik uyarı. */
export const WARN_RATIO = 0.8;

export type BudgetState = 'rahat' | 'yaklasti' | 'asti';

/** Ayın gider toplamı, kategori kategori. Taksitler aylık payıyla. */
export function spentByCategory(txs: LedgerTx[], month: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of txs) {
    if (t.kind !== 'gider') continue;
    for (const p of postings(t)) {
      if (monthKey(p.date) === month) out[t.category] = (out[t.category] ?? 0) + p.amountKurus;
    }
  }
  return out;
}

export function stateOf(spentKurus: number, limitKurus: number): BudgetState {
  if (spentKurus > limitKurus) return 'asti';
  if (spentKurus >= limitKurus * WARN_RATIO) return 'yaklasti';
  return 'rahat';
}

/** Öneriler 100 TL'ye yukarı yuvarlanır: 1.437 ₺ → 1.500 ₺. */
const roundUp100TL = (kurus: number) => Math.ceil(kurus / 100_00) * 100_00;

/**
 * Önerilen bütçe: `month`tan önceki 3 ayın kategori ortalaması.
 * Ortalama, içinde en az bir gider olan aylara bölünür; uygulamayı yeni kuran kullanıcının
 * tek aylık verisi üçe bölünüp küçülmesin. Hiç gider yoksa boş liste.
 */
export function suggestBudgets(txs: LedgerTx[], month: string): Budget[] {
  const months = [1, 2, 3].map((i) => shiftMonth(month, -i));
  const sums: Record<string, number> = {};
  let active = 0;
  for (const m of months) {
    const spent = spentByCategory(txs, m);
    const keys = Object.keys(spent);
    if (keys.length === 0) continue;
    active++;
    for (const k of keys) sums[k] = (sums[k] ?? 0) + spent[k];
  }
  if (active === 0) return [];
  return Object.entries(sums)
    .map(([category, total]) => ({ category, limitKurus: roundUp100TL(total / active) }))
    .filter((b) => b.limitKurus > 0)
    .sort((a, b) => b.limitKurus - a.limitKurus);
}

export type BudgetRow = { category: string; limitKurus: number; spentKurus: number; ratio: number; state: BudgetState };

export type BudgetSummary = {
  rows: BudgetRow[];
  limitKurus: number;
  /** Yalnızca bütçesi olan kategorilerin harcaması. */
  spentKurus: number;
  /** Bütçesi olmayan kategorilerdeki harcama. */
  unbudgetedKurus: number;
  state: BudgetState;
  /** Yalnızca içinde bulunulan ay: bugün dahil kalan gün ve gün başına harcanabilir tutar. */
  daysLeft: number | null;
  perDayKurus: number | null;
};

export function summarize(budgets: Budget[], txs: LedgerTx[], month: string, today = localDate()): BudgetSummary {
  const spent = spentByCategory(txs, month);
  const rows = budgets
    .map((b): BudgetRow => {
      const s = spent[b.category] ?? 0;
      return { category: b.category, limitKurus: b.limitKurus, spentKurus: s, ratio: s / b.limitKurus, state: stateOf(s, b.limitKurus) };
    })
    // En dolu kategori önce: dikkat isteyen üstte.
    .sort((a, b) => b.ratio - a.ratio);
  const limitKurus = rows.reduce((s, r) => s + r.limitKurus, 0);
  const spentKurus = rows.reduce((s, r) => s + r.spentKurus, 0);
  const budgeted = new Set(budgets.map((b) => b.category));
  const unbudgetedKurus = Object.entries(spent).reduce((s, [k, v]) => (budgeted.has(k) ? s : s + v), 0);

  let daysLeft: number | null = null;
  let perDayKurus: number | null = null;
  if (monthKey(today) === month) {
    const [y, m, d] = today.split('-').map(Number);
    daysLeft = new Date(y, m, 0).getDate() - d + 1;
    perDayKurus = Math.max(0, Math.floor((limitKurus - spentKurus) / daysLeft));
  }
  return { rows, limitKurus, spentKurus, unbudgetedKurus, state: stateOf(spentKurus, limitKurus), daysLeft, perDayKurus };
}

/**
 * Tek cümlelik içgörü. Sakin ve yapıcı dil (docs/01: suçlayıcı ton yok).
 * `label` kategori adını verir. Sırayla: aşan kategori, sınıra yaklaşan, her şey yolunda.
 */
export function budgetInsight(s: BudgetSummary, label: (category: string) => string): string {
  const fmt = (k: number) => formatKurus(k);
  const over = s.rows.filter((r) => r.state === 'asti');
  const room = s.rows.filter((r) => r.state !== 'asti').reduce((t, r) => t + (r.limitKurus - r.spentKurus), 0);
  if (over.length > 0) {
    const r = over.reduce((a, b) => (b.spentKurus - b.limitKurus > a.spentKurus - a.limitKurus ? b : a));
    const extra = r.spentKurus - r.limitKurus;
    return room > 0
      ? `${label(r.category)} planın ${fmt(extra)} üstünde. Diğer kategorilerde ${fmt(room)} pay var; oradan dengeleyebilirsin.`
      : `${label(r.category)} planın ${fmt(extra)} üstünde. Gelecek ay için limiti gerçekçi bir tutara çekmek iyi olabilir.`;
  }
  const near = s.rows.filter((r) => r.state === 'yaklasti');
  if (near.length > 0) {
    const r = near[0];
    return `${label(r.category)} bütçesinin ${percentAccusative(Math.floor(r.ratio * 100))} kullanıldı; ay sonuna ${fmt(r.limitKurus - r.spentKurus)} kaldı.`;
  }
  if (s.perDayKurus !== null && s.daysLeft !== null) {
    return `Plan yolunda. Ay sonuna kadar günde ${fmt(s.perDayKurus)} harcayabilirsin.`;
  }
  return s.spentKurus <= s.limitKurus ? 'Bu ay plan içinde kaldın.' : 'Bu ay plan aşıldı.';
}

/**
 * Yüzdenin belirtme hâli, okunuşa göre: %98'i, %90'ı, %83'ü, %86'sı, %100'ü.
 * Ek, sayının okunan son kelimesine göre seçilir (sıfırla biten basamaklar okunmaz).
 */
export function percentAccusative(n: number): string {
  const ONES = ['', "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"];
  const TENS = ['', "'u", "'si", "'u", "'ı", "'si", "'ı", "'i", "'i", "'ı"];
  const v = Math.abs(Math.trunc(n));
  let ek: string;
  if (v === 0) ek = "'ı";
  else if (v % 10) ek = ONES[v % 10];
  else if (v % 100) ek = TENS[(v % 100) / 10];
  else if (v % 1000) ek = "'ü"; // yüz
  else ek = "'i"; // bin
  return `%${v}${ek}`;
}

/** money.ts'e bağımlı olmadan (testler saf kalsın): 1234500 → "12.345 ₺", kuruş varsa virgüllü. */
export function formatKurus(kurus: number): string {
  const sign = kurus < 0 ? '−' : '';
  const abs = Math.abs(kurus);
  const int = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const frac = abs % 100;
  return `${sign}${int}${frac ? ',' + String(frac).padStart(2, '0') : ''} ₺`;
}
