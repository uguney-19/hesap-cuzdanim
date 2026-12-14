import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { localDate, monthKey, monthName, monthTotals, netWorthKurus, newestFirst } from '@/lib/ledger';
import { formatTL } from '@/lib/money';
import { useAppState } from '@/state/app-state';

export default function AnaSayfa() {
  const { accounts, transactions, encrypted } = useAppState();
  const month = monthKey(localDate());
  const totals = monthTotals(transactions, month);
  const net = netWorthKurus(accounts, transactions);
  const recent = newestFirst(transactions).slice(0, 5);
  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Ana Sayfa</AppText>
        {!encrypted && (
          <View style={styles.devNote}>
            <AppText style={styles.devNoteText}>Geliştirme modu: bu ortamda veriler şifrelenmiyor. Uygulamanın kendi derlemesinde şifreli.</AppText>
          </View>
        )}

        <View style={styles.card}>
          <AppText variant="label">NET DURUM</AppText>
          <AppText variant="amount" adjustsFontSizeToFit numberOfLines={1}>{formatTL(net / 100)}</AppText>
          <AppText style={styles.cardSub}>{accounts.length === 0 ? 'Henüz hesap eklenmedi' : `${accounts.length} hesap · kart borçları düşülmüş`}</AppText>
        </View>

        <View style={styles.month}>
          <View style={styles.monthCell}>
            <AppText style={styles.monthLabel}>{monthName(month)} gideri</AppText>
            <AppText style={styles.monthValue}>{formatTL(totals.gider / 100)}</AppText>
          </View>
          <View style={[styles.monthCell, styles.monthDivider]}>
            <AppText style={styles.monthLabel}>{monthName(month)} geliri</AppText>
            <AppText style={[styles.monthValue, { color: Colors.income }]}>+{formatTL(totals.gelir / 100)}</AppText>
          </View>
        </View>

        {accounts.length === 0 ? (
          <View style={styles.cta}>
            <AppText variant="secondary">İşlem eklemek için önce bir hesap ekle.</AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/hesap-ekle')} style={styles.ctaButton}>
              <AppText style={styles.ctaText}>Hesap ekle</AppText>
            </Pressable>
          </View>
        ) : recent.length === 0 ? (
          <EmptyState
            image={require('@/assets/images/illustrations/05-cuzdan.png')}
            title="Henüz işlem yok"
            text="Ortadaki + ile ilk harcamanı ya da gelirini ekle. Ay sonunda paranın nereye gittiğini burada görürsün."
          />
        ) : (
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <AppText variant="label">SON İŞLEMLER</AppText>
              <Pressable accessibilityRole="link" onPress={() => router.navigate('/islemler')} hitSlop={12}>
                <AppText style={styles.link}>Tümü</AppText>
              </Pressable>
            </View>
            <View style={styles.list}>
              {recent.map((t) => (
                <TxRow key={t.id} tx={t} accountName={accountName(t.accountId)} />
              ))}
            </View>
          </View>
        )}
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
  month: { flexDirection: 'row', borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingVertical: 14 },
  monthCell: { flex: 1, alignItems: 'center', gap: 4 },
  monthDivider: { borderLeftWidth: 1, borderLeftColor: Colors.line },
  monthLabel: { fontSize: 12, color: Colors.textSecondary },
  monthValue: { fontFamily: Fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  cta: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  ctaButton: { height: 48, paddingHorizontal: 22, borderRadius: Radius.button, borderWidth: 1, borderColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.accent },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14, paddingVertical: 4 },
});
