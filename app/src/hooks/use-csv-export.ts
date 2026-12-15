import { shareTextFile } from '@/backup/io';
import { useCategories } from '@/hooks/use-categories';
import { csvFileName, transactionsCsv } from '@/lib/csv';
import { localDate } from '@/lib/ledger';
import { useAppState, type Transaction } from '@/state/app-state';

/** İşlem listesini Excel'in açtığı CSV olarak paylaşır. `label`: dosya adına eklenen kısım (ör. "2026-12"). */
export function useCsvExport() {
  const { accounts, allowLeave } = useAppState();
  const { categoryById } = useCategories();
  return async (txs: Transaction[], label?: string) => {
    const text = transactionsCsv(txs, {
      categoryLabel: (id) => categoryById(id).label,
      accountName: (id) => accounts.find((a) => a.id === id)?.name ?? (id ? 'Silinmiş hesap' : ''),
    });
    allowLeave();
    await shareTextFile(csvFileName(label ?? localDate()), text, 'text/csv', "Excel'e aktar");
  };
}
