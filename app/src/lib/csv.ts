/**
 * İşlemleri Excel'e: Türkçe Excel'in doğrudan açtığı CSV. UTF-8 BOM (Türkçe harfler bozulmasın),
 * ayraç noktalı virgül (ondalık ayraç virgül), satır sonu CRLF. Tutar sayı olarak "1250,50", tarih "14.12.2026".
 */
import type { LedgerTx } from './ledger.ts';

const SEP = ';';
const HEADER = ['Tarih', 'Tür', 'Kategori', 'Hesap', 'Karşı hesap', 'Tutar (TL)', 'Taksit', 'Ödenmiş taksit', 'Not'];
const KIND_LABEL = { gider: 'Gider', gelir: 'Gelir', transfer: 'Transfer' } as const;

/** Metin alanı: formül gibi başlıyorsa (= + - @) başına ' eklenir (CSV enjeksiyonu); gerekirse tırnaklanır. */
export function csvText(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Kuruş → "-1250,50" (binlik ayraç yok: Excel sayı olarak okusun). */
export function csvAmount(kurus: number): string {
  const sign = kurus < 0 ? '-' : '';
  const a = Math.abs(kurus);
  return `${sign}${Math.floor(a / 100)},${String(a % 100).padStart(2, '0')}`;
}

export const csvDate = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

export function transactionsCsv(
  txs: (LedgerTx & { note?: string | null })[],
  ctx: { categoryLabel: (id: string) => string; accountName: (id: string | null) => string },
): string {
  const rows = [HEADER.join(SEP)];
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  for (const t of sorted) {
    const signed = t.kind === 'gider' ? -t.amountKurus : t.amountKurus;
    rows.push(
      [
        csvDate(t.date),
        KIND_LABEL[t.kind],
        csvText(t.kind === 'transfer' ? 'Transfer' : ctx.categoryLabel(t.category)),
        csvText(ctx.accountName(t.accountId)),
        csvText(t.toAccountId ? ctx.accountName(t.toAccountId) : ''),
        csvAmount(signed),
        t.installments > 1 ? String(t.installments) : '',
        t.paidInstallments ? String(t.paidInstallments) : '',
        csvText(t.note ?? ''),
      ].join(SEP),
    );
  }
  return '﻿' + rows.join('\r\n') + '\r\n';
}

export const csvFileName = (stamp: string) => `Akce-islemler-${stamp}.csv`;
