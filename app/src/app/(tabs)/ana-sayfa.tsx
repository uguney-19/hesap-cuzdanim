import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AreaLine, Donut, Glow, Gradient, SplitBar } from '@/components/charts';
import { CountUp, PressScale, Rise } from '@/components/motion';
import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { categoryColor } from '@/constants/categories';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { historyStart, reviewYearFor, worthHistory } from '@/lib/insights';
import { categoryBreakdown } from '@/lib/report';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { useCategories } from '@/hooks/use-categories';
import { nextDate } from '@/lib/recurring';
import { summarize, type BudgetState } from '@/lib/budget';
import { bestCardToday, cardCycle, daysBetween, relativeDays } from '@/lib/card';
import { localDate, longDate, monthKey, monthName, monthTotals, newestFirst, worth } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { cashErosion, latestAnnualCpi } from '@/lib/real-value';
import { useAppState } from '@/state/app-state';
import { usePlan } from '@/hooks/use-plan';
import { paydayDue, type Allowance } from '@/lib/plan';
import { backupReminder, backupReminderText } from '@/lib/backup-reminder';

const BUDGET_COLOR: Record<BudgetState, string> = { rahat: Colors.accent, yaklasti: Colors.warning, asti: Colors.expense };
const openBudget = () => router.push({ pathname: '/planla', params: { gorunum: 'butce', t: String(Date.now()) } });

const SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? 'İyi geceler' : h < 11 ? 'Günaydın' : h < 17 ? 'İyi günler' : h < 22 ? 'İyi akşamlar' : 'İyi geceler';
}

const whenText = (days: number) => (days === 0 ? 'Bugün' : days === 1 ? 'Yarın' : `${days} gün sonra`);

export default function AnaSayfa() {
  const { categoryById } = useCategories();
  const { formatTL, tl, hidden } = useMoney();
  const { accounts, transactions, recurring, budgets, encrypted, settings, setHideAmounts, lastBackupAt, backupSnoozeUntil, snoozeBackup, prices } = useAppState();
  const month = monthKey(localDate());
  const totals = monthTotals(transactions, month);
  const w = worth(accounts, transactions, prices);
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

  // Net durumun seyri: kayıtların başladığı aydan (en çok 6 ay) bugüne. Tek ay varsa çizgi çizilmez.
  const start = historyStart(transactions);
  const span = start ? Math.min(6, monthsBetween(start, month) + 1) : 0;
  const history = span >= 2 ? worthHistory(accounts, transactions, month, span, today, prices) : [];
  const nowKurus = showNet ? w.netKurus : w.assetsKurus;
  const prevKurus = history.length >= 2 ? history[history.length - 2].kurus : null;
  const delta = showNet && prevKurus !== null ? w.netKurus - prevKurus : null;

  const shares = categoryBreakdown(transactions, month, 5);
  const spentTotal = shares.reduce((s, x) => s + x.kurus, 0);
  const reviewYear = reviewYearFor(today, transactions);
  const now = new Date();
  let i = 0;

  const budget = budgets.length > 0 ? summarize(budgets, transactions, month, today) : null;
  const erosion = accounts.length > 0 ? cashErosion(accounts, transactions, today) : null;
  const annualCpi = latestAnnualCpi().rate;
  const plan = usePlan(today);
  const ritual = accounts.length > 0 && paydayDue(plan.allowance, today);
  const backupDue = backupReminder(today, transactions.length, lastBackupAt, backupSnoozeUntil);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={{ gap: 2 }}>
            <AppText style={styles.date}>{`${now.getDate()} ${AYLAR[now.getMonth()]}, ${DAYS[now.getDay()]}`}</AppText>
            <AppText variant="heading" accessibilityRole="header">{greeting(now)}</AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Ayarlar" onPress={() => router.push('/ayarlar')} style={styles.headerBtn}>
            <LineIcon d={IconPaths.ayar} size={22} color={Colors.textSecondary} strokeWidth={1.6} />
          </Pressable>
        </View>
        {!encrypted && (
          <View style={styles.devNote}>
            <AppText style={styles.devNoteText}>Geliştirme modu: bu ortamda veriler şifrelenmiyor. Uygulamanın kendi derlemesinde şifreli.</AppText>
          </View>
        )}

        <Rise i={i++}>
          <View style={styles.hero}>
            <Glow x="100%" y="0%" r="95%" opacity={0.3} />
            <Glow color={Colors.info} x="0%" y="100%" r="70%" opacity={0.07} />
            <View style={styles.netHead}>
              <AppText variant="label" style={{ color: alpha(Gold.light, 0.9) }}>{showNet ? 'NET DURUM' : 'ELDEKİ PARA'}</AppText>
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
            <CountUp
              value={nowKurus}
              format={(k) => formatTL(Math.round(k) / 100)}
              animate={!hidden}
              variant="amount"
              style={styles.heroAmount}
              adjustsFontSizeToFit
              numberOfLines={1}
            />
            <View style={styles.heroMeta}>
              {delta !== null && delta !== 0 && (
                <View style={[styles.pill, { backgroundColor: alpha(delta > 0 ? Colors.income : Colors.expense, 0.14) }]}>
                  <LineIcon d={delta > 0 ? IconPaths.artis : IconPaths.azalis} size={13} color={delta > 0 ? Colors.income : Colors.expense} strokeWidth={2.2} />
                  <AppText style={[styles.pillText, { color: delta > 0 ? Colors.income : Colors.expense }]}>
                    {`${delta > 0 ? '+' : '−'}${tl(Math.abs(delta))} bu ay`}
                  </AppText>
                </View>
              )}
              <AppText style={styles.cardSub} numberOfLines={1}>
                {accounts.length === 0
                  ? 'Henüz hesap eklenmedi'
                  : showNet
                    ? `${accounts.length} hesap · ${w.cardDebtKurus > 0 ? 'kart borçları düşülmüş' : 'kart borcu yok'}`
                    : `Kart borcu ayrıca ${tl(w.cardDebtKurus)}`}
              </AppText>
            </View>
            {history.length >= 2 && (
              <View style={{ marginTop: 14 }}>
                <AreaLine values={history.map((p) => p.kurus)} labels={history.map((p) => SHORT[Number(p.month.slice(5)) - 1])} />
              </View>
            )}
          </View>
        </Rise>

        {ritual && (
          <Rise i={i++}>
            <PressScale accessibilityRole="button" accessibilityLabel="Maaş günü. Bu ayın planını yap" onPress={() => router.push('/maas-gunu')} style={styles.review}>
              <Gradient from="#2B2112" to="#121826" />
              <Glow x="90%" y="10%" r="80%" opacity={0.4} />
              <View style={styles.reviewIcon}>
                <LineIcon d={IconPaths.parilti} size={22} color={Gold.light} strokeWidth={1.6} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={styles.reviewTitle}>Maaş günü</AppText>
                <AppText style={styles.reviewSub}>Bu ayın planını bir dakikada yap: önce birikim, sonra günlük harcama hakkın.</AppText>
              </View>
              <LineIcon d={IconPaths.sag} size={18} color={Gold.light} />
            </PressScale>
          </Rise>
        )}

        {accounts.length > 0 && plan.allowance && (
          <Rise i={i++}>
            <AllowanceCard a={plan.allowance} hasPayday={plan.payday !== null} />
          </Rise>
        )}

        {reviewYear !== null && (
          <Rise i={i++}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`${reviewYear} yılının özeti hazır. Aç`}
              onPress={() => router.push('/yil-ozeti')}
              style={styles.review}>
              <Gradient from="#2B2112" to="#121826" />
              <Glow x="90%" y="10%" r="80%" opacity={0.35} />
              <View style={styles.reviewIcon}>
                <LineIcon d={IconPaths.parilti} size={22} color={Gold.light} strokeWidth={1.6} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={styles.reviewTitle}>{`${reviewYear} özetin hazır`}</AppText>
                <AppText style={styles.reviewSub}>Bir yılda kazandığın, biriktirdiğin, en çok harcadığın yer.</AppText>
              </View>
              <LineIcon d={IconPaths.sag} size={18} color={Gold.light} />
            </PressScale>
          </Rise>
        )}

        {accounts.length > 0 && (
          <Rise i={i++}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel="Paranın gerçek değeri. Aç"
              onPress={() => router.push('/gercek-deger')}
              style={[styles.review, styles.real]}>
              <Gradient from="#2A1517" to="#121826" />
              <Glow color={Colors.expense} x="95%" y="0%" r="80%" opacity={0.22} />
              <View style={[styles.reviewIcon, { backgroundColor: alpha(Colors.expense, 0.14) }]}>
                <LineIcon d={IconPaths.azalis} size={22} color={Colors.expense} strokeWidth={1.8} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={styles.reviewTitle}>Paranın gerçek değeri</AppText>
                <AppText style={styles.reviewSub}>
                  {erosion
                    ? `Banka ve nakitteki ${tl(erosion.cashKurus)}, faiz getirmiyorsa ayda yaklaşık ${tl(erosion.monthlyKurus)} eriyor.`
                    : `Fiyatlar bir yılda %${(annualCpi * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} arttı. Birikimin yetişti mi?`}
                </AppText>
              </View>
              <LineIcon d={IconPaths.sag} size={18} color={Colors.textSecondary} />
            </PressScale>
          </Rise>
        )}

        <Rise i={i++}>
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`${monthName(month)} gideri ${formatTL(totals.gider / 100)}, geliri ${formatTL(totals.gelir / 100)}. Raporları aç`}
            onPress={() => router.push('/raporlar')}
            style={styles.month}>
            <View style={styles.monthTop}>
              <AppText variant="label">{monthName(month).toLocaleUpperCase('tr-TR')}</AppText>
              <View style={styles.monthMore}>
                <AppText style={styles.monthMoreText}>Raporlar</AppText>
                <LineIcon d={IconPaths.sag} size={14} color={Colors.accent} />
              </View>
            </View>
            <View style={styles.monthRow}>
              <View style={styles.monthCell}>
                <View style={styles.legendRow}>
                  <View style={[styles.dot, { backgroundColor: Colors.income }]} />
                  <AppText style={styles.monthLabel}>Gelir</AppText>
                </View>
                <AppText style={[styles.monthValue, { color: Colors.income }]} numberOfLines={1} adjustsFontSizeToFit>
                  +{formatTL(totals.gelir / 100)}
                </AppText>
              </View>
              <View style={styles.monthCell}>
                <View style={styles.legendRow}>
                  <View style={[styles.dot, { backgroundColor: Colors.expense }]} />
                  <AppText style={styles.monthLabel}>Gider</AppText>
                </View>
                <AppText style={styles.monthValue} numberOfLines={1} adjustsFontSizeToFit>
                  −{formatTL(totals.gider / 100)}
                </AppText>
              </View>
            </View>
            {totals.gelir + totals.gider > 0 && (
              <SplitBar
                height={8}
                parts={[
                  { value: totals.gelir, color: Colors.income },
                  { value: totals.gider, color: Colors.expense },
                ]}
              />
            )}
          </PressScale>
        </Rise>

        {shares.length > 0 && (
          <Rise i={i++}>
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={`${monthName(month)} harcamaları: ${shares
                .slice(0, 4)
                .map((x) => `${categoryById(x.category).label} yüzde ${Math.round(x.share * 100)}`)
                .join(', ')}. Raporları aç`}
              onPress={() => router.push('/raporlar')}
              style={styles.where}>
              <Donut slices={shares.map((x) => ({ key: x.category, value: x.kurus, color: categoryColor(x.category) }))} size={124} thickness={13}>
                <AppText style={styles.donutSmall}>gider</AppText>
                <AppText style={styles.donutBig} numberOfLines={1} adjustsFontSizeToFit>
                  {tl(Math.round(spentTotal / 100) * 100)}
                </AppText>
              </Donut>
              <View style={{ flex: 1, gap: 9 }}>
                <AppText variant="label">NEREYE GİTTİ?</AppText>
                {shares.slice(0, 4).map((x) => (
                  <View key={x.category} style={styles.legendRow}>
                    <View style={[styles.dot, { backgroundColor: categoryColor(x.category) }]} />
                    <AppText style={styles.legendText} numberOfLines={1}>
                      {categoryById(x.category).label}
                    </AppText>
                    <AppText style={styles.legendPct}>%{Math.round(x.share * 100)}</AppText>
                  </View>
                ))}
              </View>
            </PressScale>
          </Rise>
        )}

        <Rise i={i++}>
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
        </Rise>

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
                    <View style={[styles.payIcon, { backgroundColor: alpha(days <= 2 ? Colors.warning : Colors.accent, 0.14) }]}>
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
                    <View style={[styles.payIcon, { backgroundColor: alpha(categoryColor(rule.category), 0.14) }]}>
                      <LineIcon d={c.icon} color={categoryColor(rule.category)} />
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
          <Rise i={i++} style={styles.section}>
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
          </Rise>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Bugün harcanabilecek tutar ve dönemin gidişi (harcanan pay ile geçen günlerin payı). */
function AllowanceCard({ a, hasPayday }: { a: Allowance; hasPayday: boolean }) {
  const { tl, formatTL } = useMoney();
  const over = a.leftKurus < 0;
  const todayOver = !over && a.todayLeftKurus < 0;
  const value = over ? a.leftKurus : Math.max(0, a.todayLeftKurus);
  const color = over ? Colors.expense : todayOver ? Colors.warning : Colors.income;
  const free = a.incomeKurus - a.fixedKurus - a.savingKurus;
  const used = free > 0 ? Math.min(1, Math.max(0, a.spentKurus / free)) : 1;
  const elapsed = Math.min(1, (a.daysTotal - a.daysLeft + 1) / a.daysTotal);
  const until = hasPayday ? `Maaşa ${a.daysLeft} gün` : `Ay sonuna ${a.daysLeft} gün`;
  const tomorrow = a.daysLeft > 1 ? Math.floor(a.leftKurus / (a.daysLeft - 1)) : null;
  const sub = over
    ? `Bu dönem planın ${tl(-a.leftKurus)} üstündesin. ${until}.`
    : todayOver
      ? `Bugünkü hakkını ${tl(-a.todayLeftKurus)} aştın.${tomorrow !== null ? ` Yarından günlük ${tl(Math.max(0, tomorrow))}.` : ''}`
      : `Günlük hakkın ${tl(a.dailyKurus)} · ${until} · dönem için ${tl(a.leftKurus)}`;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${over ? 'Dönem planının üstündesin' : 'Bugün harcayabileceğin'} ${formatTL(Math.abs(value) / 100)}. ${sub} Planı aç`}
      onPress={() => router.push('/maas-gunu')}
      style={styles.allow}>
      <Glow color={color} x="100%" y="0%" r="70%" opacity={0.12} />
      <View style={styles.monthTop}>
        <AppText variant="label">{over ? 'PLANIN ÜSTÜNDESİN' : 'BUGÜN HARCAYABİLECEĞİN'}</AppText>
        <View style={styles.monthMore}>
          <AppText style={styles.monthMoreText}>{a.planned ? 'Plan' : 'Planla'}</AppText>
          <LineIcon d={IconPaths.sag} size={14} color={Colors.accent} />
        </View>
      </View>
      <AppText variant="amount" style={[styles.allowAmount, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {over ? `−${tl(-value)}` : tl(value)}
      </AppText>
      <View style={styles.paceTrack}>
        <View style={[styles.paceFill, { width: `${used * 100}%`, backgroundColor: used > elapsed + 0.08 ? Colors.warning : Colors.income }]} />
        <View style={[styles.paceMark, { left: `${elapsed * 100}%` }]} />
      </View>
      <AppText style={styles.cardSub}>{sub}</AppText>
      {a.incomeEstimated && <AppText style={[styles.cardSub, { fontSize: 12 }]}>Bu dönem gelir kaydı yok; son aylardaki gelirin ortalaması kullanıldı.</AppText>}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  allow: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 8, overflow: 'hidden' },
  allowAmount: { fontSize: 32, lineHeight: 40, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  paceTrack: { height: 8, borderRadius: 4, backgroundColor: Colors.line, overflow: 'visible', marginVertical: 2 },
  paceFill: { height: 8, borderRadius: 4 },
  paceMark: { position: 'absolute', top: -3, width: 2, height: 14, marginLeft: -1, borderRadius: 1, backgroundColor: Colors.text },
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  date: { fontSize: 13, color: Colors.textSecondary, fontFamily: Fonts.semibold },
  hero: { padding: 20, paddingBottom: 14, borderRadius: 26, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: alpha(Gold.light, 0.22), overflow: 'hidden', gap: 4 },
  heroAmount: { fontSize: 44, lineHeight: 52, letterSpacing: -1 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 26, borderRadius: 13 },
  pillText: { fontFamily: Fonts.bold, fontSize: 12, fontVariant: ['tabular-nums'] },
  review: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: Radius.card, overflow: 'hidden', borderWidth: 1, borderColor: alpha(Gold.light, 0.35) },
  real: { borderColor: alpha(Colors.expense, 0.3) },
  reviewIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: alpha(Gold.light, 0.14), alignItems: 'center', justifyContent: 'center' },
  reviewTitle: { fontFamily: Fonts.extrabold, fontSize: 17, color: Colors.text },
  reviewSub: { fontSize: 13, lineHeight: 18, color: alpha('#F2EFE8', 0.75) },
  monthTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthRow: { flexDirection: 'row', gap: 12 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  where: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1 },
  donutSmall: { fontSize: 11, color: Colors.textSecondary, fontFamily: Fonts.semibold },
  donutBig: { fontFamily: Fonts.bold, fontSize: 15, maxWidth: 88, fontVariant: ['tabular-nums'] },
  legendText: { flex: 1, fontSize: 14, fontFamily: Fonts.medium },
  legendPct: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBtn: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  netHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -10 },
  eye: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  devNote: { padding: 12, borderRadius: 12, borderWidth: 1, borderColor: Colors.warning },
  devNoteText: { fontSize: 12, lineHeight: 17, color: Colors.warning },
  card: { padding: 20, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 6 },
  cardSub: { fontSize: 13, color: Colors.textSecondary },
  month: { borderRadius: Radius.card, backgroundColor: Colors.surface1, padding: 16, gap: 12 },
  monthMore: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  monthMoreText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  monthCell: { flex: 1, gap: 4 },
  monthLabel: { fontSize: 13, color: Colors.textSecondary },
  monthValue: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
  cta: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  ctaButton: { height: 48, paddingHorizontal: 22, borderRadius: Radius.button, borderWidth: 1, borderColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.accent },
  section: { gap: 8 },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  payIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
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

/** "2026-07" → "2026-12" arası ay sayısı (5). */
function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}
