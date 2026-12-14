import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { dayLabel, groupByDay, localDate, monthKey, monthLabel, monthTotals, shiftMonth } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

export default function Islemler() {
  const { formatTL } = useMoney();
  const { accounts, transactions } = useAppState();
  const thisMonth = monthKey(localDate());
  const [month, setMonth] = useState(thisMonth);
  const inMonth = transactions.filter((t) => monthKey(t.date) === month);
  const totals = monthTotals(transactions, month);
  const groups = groupByDay(inMonth);
  const atCurrent = month === thisMonth;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">İşlemler</AppText>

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

        <View style={styles.totals}>
          <Total label="Gelir" value={`+${formatTL(totals.gelir / 100)}`} color={Colors.income} />
          <Total label="Gider" value={`−${formatTL(totals.gider / 100)}`} color={Colors.expense} divider />
          <Total label="Net" value={formatTL(totals.net / 100)} color={Colors.text} />
        </View>

        {groups.length === 0 ? (
          <EmptyState
            image={require('@/assets/images/illustrations/05-cuzdan.png')}
            title={atCurrent ? 'Henüz işlem yok' : `${monthLabel(month)} için işlem yok`}
            text="Ortadaki + ile harcama ya da gelir ekle. 3 dokunuşta biter: tutar, kategori, kaydet."
          />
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

function Total({ label, value, color, divider }: { label: string; value: string; color: string; divider?: boolean }) {
  return (
    <View style={[styles.total, divider && styles.totalDivider]}>
      <AppText style={styles.totalLabel}>{label}</AppText>
      <AppText style={[styles.totalValue, { color }]} adjustsFontSizeToFit numberOfLines={1}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 16 },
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
