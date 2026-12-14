import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { categoryById } from '@/constants/categories';
import { Colors, Fonts } from '@/constants/theme';
import { formatTL } from '@/lib/money';
import type { Transaction } from '@/state/app-state';

/** İşlem satırı. Gelir/gider yalnız renkle değil + / − işaretiyle de ayrılır (docs/04, erişilebilirlik). */
export function TxRow({ tx, accountName }: { tx: Transaction; accountName?: string }) {
  const c = categoryById(tx.category);
  const gelir = tx.kind === 'gelir';
  const amount = formatTL(tx.amountKurus / 100);
  return (
    <View style={styles.row} accessible accessibilityLabel={`${c.label}, ${gelir ? 'gelir' : 'gider'} ${amount}${accountName ? ', ' + accountName : ''}`}>
      <View style={styles.icon}>
        <LineIcon d={c.icon} color={Colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={styles.title} numberOfLines={1}>{tx.note || c.label}</AppText>
        {(accountName || tx.note) && (
          <AppText style={styles.sub} numberOfLines={1}>{[tx.note ? c.label : null, accountName].filter(Boolean).join(' · ')}</AppText>
        )}
      </View>
      <AppText style={[styles.amount, gelir && { color: Colors.income }]}>{gelir ? '+' : '−'}{amount}</AppText>
    </View>
  );
}

export function EmptyState({ image, title, text }: { image: number; title: string; text: string }) {
  return (
    <View style={styles.empty}>
      <Image source={image} style={styles.emptyImage} contentFit="contain" />
      <AppText style={styles.emptyTitle}>{title}</AppText>
      <AppText variant="secondary" style={styles.emptyText}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  amount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 12 },
  emptyImage: { width: 180, height: 180 },
  emptyTitle: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  emptyText: { textAlign: 'center', maxWidth: 290 },
});
