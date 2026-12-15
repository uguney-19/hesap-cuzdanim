import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { useCategories } from '@/hooks/use-categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { activeInstallments, installmentLoad } from '@/lib/card';
import { localDate, monthLabel, monthLocative, monthName } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

const CHART_H = 132;
const SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/**
 * Taksit takvimi (docs/03 imza özellik): önümüzdeki 12 ayın taksit yükü.
 * Tek seri, tek renk. Seçili ayın değeri üstteki cümlede, kart kart dökümü altta metin olarak (renk tek başına anlam taşımaz).
 */
export function InstallmentPlan() {
  const { categoryById } = useCategories();
  const { formatTL } = useMoney();
  const { accounts, transactions } = useAppState();
  const today = localDate();
  const cards = accounts.filter((a) => a.type === 'kart');
  const load = installmentLoad(cards, transactions, today, 12);
  const active = activeInstallments(cards, transactions, today);
  const max = Math.max(...load.map((m) => m.totalKurus));
  // Varsayılan seçim: gelecek ay; boşsa en yüklü ay.
  const defaultIdx = load[1]?.totalKurus > 0 ? 1 : load.findIndex((m) => m.totalKurus === max);
  const [sel, setSel] = useState(Math.max(0, defaultIdx));

  if (max === 0) {
    return (
      <EmptyState
        image={require('@/assets/images/illustrations/03-kartlar.png')}
        title="Taksitli harcama yok"
        text="Kartla gider eklerken tutarın altındaki 'Peşin' düğmesinden taksit seç; önümüzdeki 12 ayın yükü burada görünür."
      />
    );
  }

  const m = load[sel];
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? '';
  const peak = load.reduce((a, b) => (b.totalKurus > a.totalKurus ? b : a));

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.card}>
        <AppText style={styles.insight}>
          {m.totalKurus > 0 ? (
            <>
              <AppText style={styles.insightStrong}>{monthLocative(m.month)}</AppText> kartlarına toplam{' '}
              <AppText style={styles.insightStrong}>{formatTL(m.totalKurus / 100)}</AppText> taksit gelecek.
            </>
          ) : (
            `${monthName(m.month)} ayında taksit yok.`
          )}
        </AppText>

        <View style={styles.chart} accessibilityRole="adjustable" accessibilityLabel="12 aylık taksit yükü">
          {load.map((x, i) => {
            const h = x.totalKurus === 0 ? 0 : Math.max(4, Math.round((x.totalKurus / max) * CHART_H));
            const on = i === sel;
            return (
              <Pressable
                key={x.month}
                accessibilityRole="button"
                aria-selected={on}
                accessibilityLabel={`${monthLabel(x.month)}: ${formatTL(x.totalKurus / 100)}`}
                onPress={() => setSel(i)}
                style={styles.col}>
                <View style={styles.barArea}>
                  <View style={[styles.bar, { height: h, opacity: on ? 1 : 0.45 }]} />
                </View>
                <AppText style={[styles.month, on && { color: Colors.text, fontFamily: Fonts.bold }]}>{SHORT[Number(x.month.slice(5)) - 1]}</AppText>
              </Pressable>
            );
          })}
        </View>

        {m.totalKurus > 0 && (
          <View style={{ gap: 6 }}>
            {Object.entries(m.byCard).map(([id, k]) => (
              <View key={id} style={styles.breakRow}>
                <AppText style={styles.breakName}>{name(id)}</AppText>
                <AppText style={styles.breakValue}>{formatTL(k / 100)}</AppText>
              </View>
            ))}
          </View>
        )}
        {peak !== m && <AppText style={styles.note}>En yüklü ay {monthLabel(peak.month)}: {formatTL(peak.totalKurus / 100)}</AppText>}
      </View>

      <AppText variant="label">DEVAM EDEN TAKSİTLER</AppText>
      <View style={styles.list}>
        {active.map((a) => {
          const t = transactions.find((x) => x.id === a.txId)!;
          const title = t.note || categoryById(t.category).label;
          return (
            <Pressable
              key={a.txId}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/islem/[id]', params: { id: a.txId } })}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
              <View style={styles.icon}>
                <LineIcon d={IconPaths.kart} color={Colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <AppText style={styles.title} numberOfLines={1}>{title}</AppText>
                <AppText style={styles.sub}>
                  {name(a.cardId)} · {a.posted}/{a.total} taksit · aylık {formatTL(a.monthlyKurus / 100)}
                </AppText>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(a.posted / a.total) * 100}%` }]} />
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <AppText style={styles.amount}>{formatTL(a.remainingKurus / 100)}</AppText>
                <AppText style={styles.sub}>kalan</AppText>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 14 },
  insight: { fontSize: 15, lineHeight: 22 },
  insightStrong: { fontFamily: Fonts.bold },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: 1, borderBottomColor: Colors.line },
  col: { flex: 1, alignItems: 'stretch' },
  barArea: { height: CHART_H, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '70%', borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: Colors.accent },
  month: { textAlign: 'center', fontSize: 10, color: Colors.textSecondary, paddingVertical: 4 },
  breakRow: { flexDirection: 'row', justifyContent: 'space-between' },
  breakName: { fontSize: 14, color: Colors.textSecondary },
  breakValue: { fontFamily: Fonts.semibold, fontSize: 14, fontVariant: ['tabular-nums'] },
  note: { fontSize: 12, color: Colors.textSecondary },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  amount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: Colors.surface2, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: Colors.accent },
});
