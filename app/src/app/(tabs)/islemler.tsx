import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import { useCsvExport } from '@/hooks/use-csv-export';
import { useMoney } from '@/hooks/use-money';
import { dayLabel, groupByDay, localDate, monthKey, monthLabel, shiftMonth, type TxKind } from '@/lib/ledger';
import { EMPTY_FILTER, filterActive, filterTransactions, listTotals, PERIOD_LABEL, type Period, type TxFilter } from '@/lib/search';
import { useAppState } from '@/state/app-state';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
type Panel = 'tur' | 'hesap' | 'kategori' | 'donem' | null;
const KIND_LABEL: Record<TxKind, string> = { gider: 'Gider', gelir: 'Gelir', transfer: 'Transfer' };

export default function Islemler() {
  const { formatTL } = useMoney();
  const { accounts, transactions } = useAppState();
  const cats = useCategories();
  const exportCsv = useCsvExport();
  const today = localDate();
  const thisMonth = monthKey(today);
  const [month, setMonth] = useState(thisMonth);
  const [filter, setFilter] = useState<TxFilter>(EMPTY_FILTER);
  const [panel, setPanel] = useState<Panel>(null);
  const [exportError, setExportError] = useState('');

  const searching = filterActive(filter);
  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? (id ? 'Silinmiş hesap' : '');
  const shown = searching
    ? filterTransactions(transactions, filter, { categoryLabel: (id) => cats.categoryById(id).label, accountName, today })
    : transactions.filter((t) => monthKey(t.date) === month);
  const totals = listTotals(shown);
  const groups = groupByDay(shown);
  const atCurrent = month === thisMonth;
  const set = (patch: Partial<TxFilter>) => setFilter((f) => ({ ...f, ...patch }));

  // Kategori seçenekleri: tür seçiliyse o türün, değilse giderler ve gelirler (gizlenenler dahil: eski işlemleri bulmak için).
  const catOptions =
    filter.kind === 'transfer'
      ? []
      : filter.kind
        ? cats.of(filter.kind, { includeArchived: true })
        : [...cats.of('gider', { includeArchived: true }), ...cats.of('gelir', { includeArchived: true })];

  const doExport = async () => {
    setExportError('');
    try {
      await exportCsv(shown, searching ? `arama-${today}` : month);
    } catch (e) {
      setExportError(`Aktarılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headRow}>
          <AppText variant="heading" accessibilityRole="header">
            İşlemler
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Excel'e aktar"
            accessibilityHint="Listedeki işlemleri CSV dosyası olarak paylaşır"
            disabled={shown.length === 0}
            onPress={doExport}
            style={styles.iconBtn}>
            <LineIcon d={IconPaths.disaAktar} size={21} color={shown.length === 0 ? Colors.line : Colors.accent} />
          </Pressable>
        </View>

        <View style={styles.search}>
          <LineIcon d={IconPaths.ara} size={18} color={Colors.textSecondary} />
          <TextInput
            value={filter.text}
            onChangeText={(text) => set({ text })}
            placeholder="Ara: not, kategori, hesap, tutar"
            placeholderTextColor={Colors.textSecondary}
            accessibilityLabel="İşlem ara"
            returnKeyType="search"
            autoCorrect={false}
            selectionColor={Colors.accent}
            style={[styles.searchInput, noWebOutline]}
          />
          {filter.text ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Aramayı temizle" onPress={() => set({ text: '' })} hitSlop={8}>
              <LineIcon d={IconPaths.kapat} size={16} color={Colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          <FilterChip label={filter.kind ? KIND_LABEL[filter.kind] : 'Tür'} on={!!filter.kind} open={panel === 'tur'} onPress={() => setPanel(panel === 'tur' ? null : 'tur')} />
          <FilterChip label={filter.accountId ? accountName(filter.accountId) : 'Hesap'} on={!!filter.accountId} open={panel === 'hesap'} onPress={() => setPanel(panel === 'hesap' ? null : 'hesap')} />
          {filter.kind !== 'transfer' && (
            <FilterChip
              label={filter.category ? cats.categoryById(filter.category).label : 'Kategori'}
              on={!!filter.category}
              open={panel === 'kategori'}
              onPress={() => setPanel(panel === 'kategori' ? null : 'kategori')}
            />
          )}
          <FilterChip label={filter.period === 'tumu' ? 'Dönem' : PERIOD_LABEL[filter.period]} on={filter.period !== 'tumu'} open={panel === 'donem'} onPress={() => setPanel(panel === 'donem' ? null : 'donem')} />
          {searching && (
            <Pressable accessibilityRole="button" onPress={() => { setFilter(EMPTY_FILTER); setPanel(null); }} style={styles.clear}>
              <AppText style={styles.clearText}>Temizle</AppText>
            </Pressable>
          )}
        </ScrollView>

        {panel && (
          <View style={styles.panel}>
            {panel === 'tur' &&
              ([null, 'gider', 'gelir', 'transfer'] as const).map((k) => (
                <Option key={String(k)} label={k ? KIND_LABEL[k] : 'Hepsi'} on={filter.kind === k} onPress={() => { set({ kind: k, category: null }); setPanel(null); }} />
              ))}
            {panel === 'hesap' && (
              <>
                <Option label="Tümü" on={!filter.accountId} onPress={() => { set({ accountId: null }); setPanel(null); }} />
                {accounts.map((a) => (
                  <Option key={a.id} label={a.name} on={filter.accountId === a.id} onPress={() => { set({ accountId: a.id }); setPanel(null); }} />
                ))}
              </>
            )}
            {panel === 'kategori' && (
              <>
                <Option label="Tümü" on={!filter.category} onPress={() => { set({ category: null }); setPanel(null); }} />
                {catOptions.map((c) => (
                  <Option
                    key={c.id}
                    label={!filter.kind && c.id.startsWith('diger-') ? `Diğer (${c.kind})` : c.label}
                    icon={c.icon}
                    on={filter.category === c.id}
                    onPress={() => { set({ category: c.id }); setPanel(null); }}
                  />
                ))}
              </>
            )}
            {panel === 'donem' &&
              (['tumu', 'ay', '3ay', 'yil'] as Period[]).map((p) => (
                <Option key={p} label={PERIOD_LABEL[p]} on={filter.period === p} onPress={() => { set({ period: p }); setPanel(null); }} />
              ))}
          </View>
        )}

        {searching ? (
          <AppText style={styles.resultCount} accessibilityLiveRegion="polite">
            {shown.length === 0 ? 'Sonuç yok' : `${shown.length} işlem bulundu`}
          </AppText>
        ) : (
          <View style={styles.monthNav}>
            <Pressable accessibilityRole="button" accessibilityLabel="Önceki ay" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.navBtn}>
              <LineIcon d={IconPaths.geri} size={20} color={Colors.textSecondary} strokeWidth={1.8} />
            </Pressable>
            <AppText style={styles.monthText}>{monthLabel(month)}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sonraki ay"
              aria-disabled={atCurrent}
              disabled={atCurrent}
              onPress={() => setMonth(shiftMonth(month, 1))}
              style={styles.navBtn}>
              <LineIcon d={IconPaths.ileri} size={20} color={atCurrent ? Colors.line : Colors.textSecondary} strokeWidth={1.8} />
            </Pressable>
          </View>
        )}
        {exportError ? <AppText style={styles.error}>{exportError}</AppText> : null}

        {(!searching || shown.length > 0) && (
          <View style={styles.totals}>
            <Total label="Gelir" value={`+${formatTL(totals.gelir / 100)}`} color={Colors.income} />
            <Total label="Gider" value={`−${formatTL(totals.gider / 100)}`} color={Colors.expense} divider />
            <Total label="Net" value={formatTL(totals.net / 100)} color={Colors.text} />
          </View>
        )}

        {groups.length === 0 ? (
          searching ? (
            <AppText variant="secondary" style={{ textAlign: 'center', marginTop: 12 }}>
              Aramayı ya da filtreleri değiştir.
            </AppText>
          ) : (
            <EmptyState
              image={require('@/assets/images/illustrations/05-cuzdan.png')}
              title={atCurrent ? 'Henüz işlem yok' : `${monthLabel(month)} için işlem yok`}
              text="Ortadaki + ile harcama ya da gelir ekle. 3 dokunuşta biter: tutar, kategori, kaydet."
            />
          )
        ) : (
          groups.map((g) => (
            <View key={g.date} style={styles.group}>
              <AppText variant="label">{dayLabel(g.date).toLocaleUpperCase('tr-TR')}</AppText>
              <View style={styles.list}>
                {g.items.map((t) => (
                  <TxRow key={t.id} tx={t} accounts={accounts} onPress={() => router.push({ pathname: '/islem/[id]', params: { id: t.id } })} />
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function FilterChip({ label, on, open, onPress }: { label: string; on: boolean; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" aria-expanded={open} accessibilityLabel={`Filtre: ${label}`} onPress={onPress} style={[styles.chip, on && styles.chipOn, open && !on && styles.chipOpen]}>
      <AppText style={[styles.chipText, on && { color: Colors.onAccent }]} numberOfLines={1}>
        {label}
      </AppText>
      <LineIcon d={IconPaths.asagi} size={14} color={on ? Colors.onAccent : Colors.textSecondary} />
    </Pressable>
  );
}

function Option({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon?: string }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={on} onPress={onPress} style={[styles.option, on && styles.chipOn]}>
      {icon ? <LineIcon d={icon} size={14} color={on ? Colors.onAccent : Colors.accent} /> : null}
      <AppText style={[styles.chipText, on && { color: Colors.onAccent }]} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Total({ label, value, color, divider }: { label: string; value: string; color: string; divider?: boolean }) {
  return (
    <View style={[styles.total, divider && styles.totalDivider]}>
      <AppText style={styles.totalLabel}>{label}</AppText>
      <AppText style={[styles.totalValue, { color }]} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 14 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 46, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1 },
  searchInput: { flex: 1, height: 46, color: Colors.text, fontFamily: Fonts.regular, fontSize: 15 },
  chips: { gap: 8, alignItems: 'center' },
  chip: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 180 },
  chipOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipOpen: { borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 13 },
  clear: { height: 34, justifyContent: 'center', paddingHorizontal: 8 },
  clearText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  panel: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: Radius.card, backgroundColor: Colors.surface1 },
  option: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: Colors.line, flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultCount: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  monthText: { fontFamily: Fonts.bold, fontSize: 16 },
  totals: { flexDirection: 'row', borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingVertical: 14, paddingHorizontal: 4 },
  total: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  totalDivider: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: Colors.line },
  totalLabel: { fontSize: 12, color: Colors.textSecondary },
  totalValue: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  group: { gap: 8 },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14, paddingVertical: 4 },
});
