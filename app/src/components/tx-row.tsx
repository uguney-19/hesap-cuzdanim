import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { useCategories } from '@/hooks/use-categories';
import { categoryColor } from '@/constants/categories';
import { alpha, Colors, Fonts } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { formatUnits } from '@/lib/assets';
import { signedFor } from '@/lib/ledger';
import type { Account, Transaction } from '@/state/app-state';

/**
 * İşlem satırı. Gelir/gider yalnız renkle değil + / − işaretiyle de ayrılır (docs/04, erişilebilirlik).
 * `forAccountId` verilirse tutar o hesabın gözünden gösterilir (transfer o hesaba giriyorsa +).
 */
export function TxRow({ tx, accounts, forAccountId, onPress }: { tx: Transaction; accounts: Account[]; forAccountId?: string; onPress?: () => void }) {
  const { categoryById } = useCategories();
  const { formatTL, hidden } = useMoney();
  const name = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? 'Silinmiş hesap';
  const transfer = tx.kind === 'transfer';
  const c = transfer ? { label: 'Transfer', icon: IconPaths.transfer } : categoryById(tx.category);
  const hue = categoryColor(transfer ? 'transfer' : tx.category);
  const amount = formatTL(tx.amountKurus / 100);
  const where = transfer ? `${name(tx.accountId)} → ${name(tx.toAccountId)}` : forAccountId ? null : name(tx.accountId);

  // İşaret: hesap görünümünde hesaba göre; genel listede transfer işaretsiz (para el değiştirir, kazanç/kayıp değil).
  const s = forAccountId ? Math.sign(signedFor(tx, forAccountId)) : transfer ? 0 : tx.kind === 'gelir' ? 1 : -1;
  const sign = s > 0 ? '+' : s < 0 ? '−' : '';
  const color = s > 0 ? Colors.income : Colors.text;
  const kindWord = transfer ? 'transfer' : tx.kind === 'gelir' ? 'gelir' : 'gider';
  // Altın/döviz işleminde el değiştiren miktar ("4 çeyrek").
  const assetCode = tx.unitsMilli ? [tx.toAccountId, tx.accountId].map((id) => accounts.find((a) => a.id === id)?.asset).find(Boolean) : null;
  const units = assetCode && tx.unitsMilli && !hidden ? formatUnits(tx.unitsMilli, assetCode) : null;
  const sub = [units, tx.note ? c.label : null, where, tx.installments > 1 ? `${tx.installments} taksit` : null, paidLabel(tx)].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${tx.note || c.label}, ${kindWord} ${sign === '−' ? 'eksi ' : ''}${amount}${where ? ', ' + where : ''}${tx.hasPhoto ? ', fiş görüntüsü var' : ''}`}
      accessibilityHint={onPress ? 'Düzenlemek için dokun' : undefined}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
      <View style={[styles.icon, { backgroundColor: alpha(hue, 0.14) }]}>
        <LineIcon d={c.icon} color={hue} />
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.titleRow}>
          <AppText style={styles.title} numberOfLines={1}>{tx.note || c.label}</AppText>
          {tx.hasPhoto && <LineIcon d={IconPaths.fis} size={13} color={Colors.textSecondary} />}
        </View>
        {sub !== '' && <AppText style={styles.sub} numberOfLines={1}>{sub}</AppText>}
      </View>
      <AppText style={[styles.amount, { color }]}>{sign}{amount}</AppText>
    </Pressable>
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
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontFamily: Fonts.semibold, fontSize: 15, flexShrink: 1 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  amount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 12 },
  emptyImage: { width: 180, height: 180 },
  emptyTitle: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  emptyText: { textAlign: 'center', maxWidth: 290 },
});

/** Uygulama dışında ödenmiş sayılan taksitler: "6 taksit ödendi", peşinde "ödendi". */
function paidLabel(tx: Transaction): string | null {
  const k = tx.paidInstallments ?? 0;
  if (k <= 0) return null;
  return tx.installments > 1 && k < tx.installments ? `${k} taksit ödendi` : 'ödendi';
}
