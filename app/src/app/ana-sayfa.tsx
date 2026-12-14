import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { formatTL } from '@/lib/money';
import { netWorth, useAppState } from '@/state/app-state';

const TYPE_LABEL = { banka: 'Banka hesabı', kart: 'Kredi kartı', nakit: 'Nakit', altin: 'Altın ve döviz' } as const;

export default function AnaSayfaScreen() {
  return (
    <RequireUnlocked>
      <AnaSayfa />
    </RequireUnlocked>
  );
}

function AnaSayfa() {
  const { accounts, encrypted } = useAppState();
  const net = netWorth(accounts);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Ana Sayfa</AppText>
        {!encrypted && (
          <View style={styles.devNote}>
            <AppText style={styles.devNoteText}>Geliştirme modu: bu ortamda veriler şifrelenmiyor. Uygulamanın kendi derlemesinde şifreli.</AppText>
          </View>
        )}

        <View style={styles.card}>
          <AppText variant="label">NET DURUM</AppText>
          <AppText variant="amount" adjustsFontSizeToFit numberOfLines={1}>{formatTL(net)}</AppText>
          <AppText style={styles.cardSub}>{accounts.length === 0 ? 'Henüz hesap eklenmedi' : `${accounts.length} hesap`}</AppText>
        </View>

        {accounts.length > 0 && (
          <View style={styles.section}>
            <AppText variant="label">HESAPLAR</AppText>
            {accounts.map((a) => (
              <View key={a.id} style={styles.row}>
                <View style={styles.rowIcon}>
                  <LineIcon d={IconPaths[a.type]} color={Colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText style={styles.rowTitle}>{a.name}</AppText>
                  <AppText style={styles.rowSub}>{TYPE_LABEL[a.type]}{a.type === 'kart' ? ' · limit' : ''}</AppText>
                </View>
                <AppText style={styles.rowAmount}>{formatTL(a.amount)}</AppText>
              </View>
            ))}
          </View>
        )}

        <View style={styles.empty}>
          <Image source={require('@/assets/images/illustrations/05-cuzdan.png')} style={styles.emptyImage} contentFit="contain" />
          <AppText style={styles.emptyTitle}>Henüz işlem yok</AppText>
          <AppText variant="secondary" style={styles.emptyText}>
            İlk harcamanı ya da gelirini ekle. Ay sonunda paranın nereye gittiğini burada görürsün.
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 16 },
  devNote: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.warning },
  devNoteText: { fontSize: 12, lineHeight: 17, color: Colors.warning },
  card: { padding: 20, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 6 },
  cardSub: { fontSize: 13, color: Colors.textSecondary },
  section: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: Colors.surface1 },
  rowIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  rowSub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  rowAmount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 12 },
  emptyImage: { width: 180, height: 180 },
  emptyTitle: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  emptyText: { textAlign: 'center', maxWidth: 290 },
});
