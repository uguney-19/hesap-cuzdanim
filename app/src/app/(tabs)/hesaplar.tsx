import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountBalance } from '@/components/account-balance';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { balances, worth, type AccountType } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

const GROUPS: { type: AccountType; label: string }[] = [
  { type: 'banka', label: 'BANKA' },
  { type: 'nakit', label: 'NAKİT' },
  { type: 'kart', label: 'KARTLAR' },
  { type: 'altin', label: 'ALTIN VE DÖVİZ' },
];

export default function Hesaplar() {
  const { formatTL } = useMoney();
  const { accounts, transactions } = useAppState();
  const b = balances(accounts, transactions);
  const w = worth(accounts, transactions);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Hesaplar</AppText>
        <View style={styles.card}>
          <AppText variant="label">NET DURUM</AppText>
          <AppText style={styles.net}>{formatTL(w.netKurus / 100)}</AppText>
          {w.cardDebtKurus > 0 ? (
            <AppText style={styles.netSub}>
              Varlıklar {formatTL(w.assetsKurus / 100)} − kart borcu {formatTL(w.cardDebtKurus / 100)}
            </AppText>
          ) : null}
        </View>

        {GROUPS.map((g) => {
          const items = accounts.filter((a) => a.type === g.type);
          if (items.length === 0) return null;
          return (
            <View key={g.type} style={styles.group}>
              <AppText variant="label">{g.label}</AppText>
              <View style={styles.list}>
                {items.map((a) => {
                  const bal = b[a.id];
                  return (
                    <Pressable
                      key={a.id}
                      accessibilityRole="button"
                      accessibilityHint="Hesap ayrıntısını açar"
                      onPress={() => router.push({ pathname: '/hesap/[id]', params: { id: a.id } })}
                      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
                      <View style={styles.icon}>
                        <LineIcon d={IconPaths[a.type]} color={Colors.accent} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AppText style={styles.name}>{a.name}</AppText>
                        {a.type === 'kart' && (
                          <AppText style={styles.sub}>Kullanılabilir {formatTL((bal.availableKurus ?? 0) / 100)} · limit {formatTL(a.openingKurus / 100, 0)}</AppText>
                        )}
                      </View>
                      <AccountBalance account={a} balance={bal} />
                      <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Button kind="outline" title="Hesap ekle" onPress={() => router.push('/hesap-ekle')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 16 },
  card: { padding: 20, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 6 },
  net: { fontFamily: Fonts.light, fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] },
  netSub: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  group: { gap: 8 },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
});
