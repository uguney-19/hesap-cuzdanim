import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { useCategories } from '@/hooks/use-categories';
import { nextDate } from '@/lib/recurring';
import { summarize, type BudgetState } from '@/lib/budget';
import { bestCardToday, cardCycle, daysBetween, relativeDays } from '@/lib/card';
import { localDate, longDate, monthKey, monthName, monthTotals, newestFirst, worth } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';
import { backupReminder, backupReminderText } from '@/lib/backup-reminder';

const BUDGET_COLOR: Record<BudgetState, string> = { rahat: Colors.accent, yaklasti: Colors.warning, asti: Colors.expense };
const openBudget = () => router.push({ pathname: '/planla', params: { gorunum: 'butce', t: String(Date.now()) } });

const whenText = (days: number) => (days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : `${days} gün sonra`);

export default function AnaSayfa() {
  const { categoryById } = useCategories();
  const { formatTL, tl } = useMoney();
  const { accounts, transactions, recurring, budgets, encrypted, settings, setHideAmounts, lastBackupAt, backupSnoozeUntil, snoozeBackup } = useAppState();
  const month = monthKey(localDate());
  const totals = monthTotals(transactions, month);
  const w = worth(accounts, transactions);
  // Ayar kapalıysa başlık da değişir: kart borcu düşülmemiş bir tutara "net" denmez.
  const showNet = settings.netIncludesCards || w.cardDebtKurus === 0;
  const recent = newestFirst(transactions).slice(0, 5);
  const today = localDate();
  const cards = accounts.filter((a) => a.type === 'kart');
  // "Bugün hangi kartla?" yalnızca seçecek en az iki kart varken anlamlı.
  const best = cards.filter((c) => c.statementDay && c.dueDay).length >= 2 ? bestCardToday(cards, today) : null;
  const bestName = best ? cards.find((c) => c.id === best.id)?.name : null;
  const upcoming = cards
    .map((c) => ({ card: c, cycle: cardCycle(c, transactions, today) }))
    .filter((x) => x.cycle && x.cycle.upcoming.amountKurus > 0 && daysBetween(today, x.cycle.upcoming.dueDate) <= 7)
    .sort((a, b) => a.cycle!.upcoming.dueDate.localeCompare(b.cycle!.upcoming.dueDate));
  // Düzenli giderler (kira, abonelik): 7 gün içinde otomatik eklenecekler.
  const upcomingRecurring = recurring
    .filter((r) => r.kind === 'gider')
    .map((r) => ({ rule: r, date: nextDate(r, today) }))
    .filter((x) => x.date && daysBetween(today, x.date) <= 7)
    .sort((a, b) => a.date.localeCompare(b.date));

  const budget = budgets.length > 0 ? summarize(budgets, transactions, month, today) : null;
  const backupDue = backupReminder(today, transactions.length, lastBackupAt, backupSnoozeUntil);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="heading" accessibilityRole="header">Ana Sayfa</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={styles.headerBtn}>
            <LineIcon d={IconPaths.ayar} size={22} color={Colors.textSecondary} strokeWidth={1.6} />
          </Pressable>
        </View>
        {!encrypted && (
          <View style={styles.devNote}>
            <AppText style={styles.devNoteText}>Geliştirme modu: bu ortamda veriler şifrelenmiyor. Uygulamanın kendi derlemesinde şifreli.</AppText>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.netHead}>
            <AppText variant="label">{showNet ? 'NET DURUM' : 'ELDEKİ PARA'}</AppText>
            <Pressable
              accessibilityRole="switch"
              aria-checked={settings.hideAmounts}
              accessibilityLabel="Tutarları gizle"
              onPress={() => setHideAmounts(!settings.hideAmounts)}
              hitSlop={10}
              style={styles.eye}>
              <LineIcon d={settings.hideAmounts ? IconPaths.gozKapali : IconPaths.goz} size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>
          <AppText variant="amount" adjustsFontSizeToFit numberOfLines={1}>{formatTL((showNet ? w.netKurus : w.assetsKurus) / 100)}</AppText>
          <AppText style={styles.cardSub}>
            {accounts.length === 0
              ? 'Henüz hesap eklenmedi'
              : showNet
                ? `${accounts.length} hesap · ${w.cardDebtKurus > 0 ? 'kart borçları düşülmüş' : 'kart borcu yok'}`
                : `Banka, nakit, altın · kart borcu ayrıca ${tl(w.cardDebtKurus)}`}
          </AppText>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${monthName(month)} gideri ${formatTL(totals.gider / 100)}, geliri ${formatTL(totals.gelir / 100)}. Raporları aç`}
          onPress={() => router.push('/raporlar')}
          style={({ pressed }) => [styles.month, pressed && { opacity: 0.7 }]}>
          <View style={styles.monthCell}>
            <AppText style={styles.monthLabel}>{monthName(month)} gideri</AppText>
            <AppText style={styles.monthValue}>{formatTL(totals.gider / 100)}</AppText>
          </View>
          <View style={[styles.monthCell, styles.monthDivider]}>
            <AppText style={styles.monthLabel}>{monthName(month)} geliri</AppText>
            <AppText style={[styles.monthValue, { color: Colors.income }]}>+{formatTL(totals.gelir / 100)}</AppText>
          </View>
          <View style={styles.monthMore}>
            <AppText style={styles.monthMoreText}>Raporlar</AppText>
            <LineIcon d={IconPaths.sag} size={14} color={Colors.accent} />
          </View>
        </Pressable>

        {budget ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${monthName(month)} bütçesi: ${tl(budget.spentKurus)} / ${tl(budget.limitKurus)}`}
            onPress={openBudget}
            style={({ pressed }) => [styles.budget, pressed && { opacity: 0.7 }]}>
            <View style={styles.budgetTop}>
              <AppText style={styles.payTitle}>{monthName(month)} bütçesi</AppText>
              <AppText style={styles.cardSub}>
                <AppText style={styles.budgetSpent}>{tl(budget.spentKurus)}</AppText> / {tl(budget.limitKurus)}
              </AppText>
            </View>
            <View style={styles.budgetTrack}>
              <View
                style={[
                  styles.budgetFill,
                  { width: `${Math.min(100, (budget.spentKurus / budget.limitKurus) * 100)}%`, backgroundColor: BUDGET_COLOR[budget.state] },
                ]}
              />
            </View>
            <AppText style={styles.cardSub}>
              {budget.spentKurus <= budget.limitKurus
                ? `${budget.daysLeft} gün kaldı · günde ${tl(budget.perDayKurus ?? 0)} harcayabilirsin`
                : `Plan ${tl(budget.spentKurus - budget.limitKurus)} aşıldı · dengelemek için bütçeye bak`}
            </AppText>
          </Pressable>
        ) : (
          transactions.length > 0 && (
            <Pressable accessibilityRole="button" onPress={openBudget} style={({ pressed }) => [styles.budgetPrompt, pressed && { opacity: 0.7 }]}>
              <AppText style={styles.budgetPromptText}>Aylık bütçe kur</AppText>
              <LineIcon d={IconPaths.sag} size={16} color={Colors.accent} />
            </Pressable>
          )
        )}

        {backupDue && (
          <View style={styles.backupCard} accessibilityRole="summary">
            <AppText style={styles.backupTitle}>Yedek zamanı</AppText>
            <AppText style={styles.cardSub}>{backupReminderText(backupDue)}</AppText>
            <View style={styles.backupRow}>
              <Pressable accessibilityRole="button" onPress={() => router.push('/yedek-al')} style={styles.backupBtn}>
                <AppText style={styles.backupBtnText}>Şifreli yedek al</AppText>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Yedek hatırlatmasını 14 gün ertele" onPress={snoozeBackup} style={styles.backupLater}>
                <AppText style={styles.backupLaterText}>Sonra</AppText>
              </Pressable>
            </View>
          </View>
        )}

        {upcoming.length + upcomingRecurring.length > 0 && (
          <View style={styles.section}>
            <AppText variant="label">YAKLAŞAN ÖDEMELER</AppText>
            <View style={styles.list}>
              {upcoming.map(({ card, cycle }) => {
                const u = cycle!.upcoming;
                const days = daysBetween(today, u.dueDate);
                return (
                  <Pressable
                    key={card.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/hesap/[id]', params: { id: card.id } })}
                    style={({ pressed }) => [styles.payRow, pressed && { opacity: 0.6 }]}>
                    <View style={styles.payIcon}>
                      <LineIcon d={IconPaths.kart} color={days <= 2 ? Colors.warning : Colors.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText style={styles.payTitle}>{card.name}</AppText>
                      <AppText style={styles.cardSub}>
                        Son ödeme {relativeDays(days)} · asgari {formatTL(u.minKurus / 100)}
                      </AppText>
                    </View>
                    <AppText style={[styles.monthValue, { fontSize: 15 }]}>{formatTL(u.amountKurus / 100)}</AppText>
                  </Pressable>
                );
              })}
              {upcomingRecurring.map(({ rule, date }) => {
                const c = categoryById(rule.category);
                return (
                  <Pressable
                    key={rule.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/duzenli/[id]', params: { id: rule.id } })}
                    style={({ pressed }) => [styles.payRow, pressed && { opacity: 0.6 }]}>
                    <View style={styles.payIcon}>
                      <LineIcon d={c.icon} color={Colors.accent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText style={styles.payTitle}>{rule.note || c.label}</AppText>
                      <AppText style={styles.cardSub}>
                        {whenText(daysBetween(today, date))} · {accounts.find((a) => a.id === rule.accountId)?.name} · otomatik
                      </AppText>
                    </View>
                    <AppText style={[styles.monthValue, { fontSize: 15 }]}>{formatTL(rule.amountKurus / 100)}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {best && bestName && (
          <View style={styles.best} accessible accessibilityLabel={`Bugün hangi kartla? ${bestName} ile öde, ${best.days} gün sonra ödeyeceksin.`}>
            <LineIcon d={IconPaths.kart} size={22} color={Colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="label">BUGÜN HANGİ KARTLA?</AppText>
              <AppText style={styles.bestText}>
                <AppText style={{ fontFamily: Fonts.bold, color: Colors.accent }}>{bestName}</AppText> ile öde,{' '}
                <AppText style={{ fontFamily: Fonts.bold }}>{best.days} gün</AppText> sonra ödeyeceksin.
              </AppText>
              <AppText style={styles.cardSub}>Son ödeme {longDate(best.dueDate)}</AppText>
            </View>
          </View>
        )}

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
                <TxRow key={t.id} tx={t} accounts={accounts} onPress={() => router.push({ pathname: '/islem/[id]', params: { id: t.id } })} />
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBtn: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  netHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -10 },
  eye: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  devNote: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.warning },
  devNoteText: { fontSize: 12, lineHeight: 17, color: Colors.warning },
  card: { padding: 20, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 6 },
  cardSub: { fontSize: 13, color: Colors.textSecondary },
  month: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingTop: 14 },
  monthMore: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 12, minHeight: 40, borderTopWidth: 1, borderTopColor: Colors.line },
  monthMoreText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  monthCell: { flex: 1, alignItems: 'center', gap: 4 },
  monthDivider: { borderLeftWidth: 1, borderLeftColor: Colors.line },
  monthLabel: { fontSize: 12, color: Colors.textSecondary },
  monthValue: { fontFamily: Fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  cta: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  ctaButton: { height: 48, paddingHorizontal: 22, borderRadius: Radius.button, borderWidth: 1, borderColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.accent },
  section: { gap: 8 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  payIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  payTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  best: { flexDirection: 'row', gap: 14, padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.accent },
  bestText: { fontSize: 15, lineHeight: 21 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  link: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14, paddingVertical: 4 },
  budget: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10 },
  budgetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  budgetSpent: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.text },
  budgetTrack: { height: 8, borderRadius: 4, backgroundColor: Colors.line, overflow: 'hidden' },
  budgetFill: { height: 8, borderRadius: 4 },
  budgetPrompt: { minHeight: 48, paddingHorizontal: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backupCard: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.warning, gap: 6 },
  backupTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  backupRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  backupBtn: { height: 40, paddingHorizontal: 16, borderRadius: Radius.button, backgroundColor: Colors.accent, justifyContent: 'center' },
  backupBtnText: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.onAccent },
  backupLater: { height: 40, paddingHorizontal: 14, justifyContent: 'center' },
  backupLaterText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  budgetPromptText: { fontFamily: Fonts.semibold, fontSize: 15, color: Colors.accent },
});
