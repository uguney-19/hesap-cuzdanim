import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BudgetPlan } from '@/components/budget-plan';
import { GoalPlan } from '@/components/goal-plan';
import { InstallmentPlan } from '@/components/installment-plan';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { MonthCalendar } from '@/components/month-calendar';
import { EmptyState } from '@/components/tx-row';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { cardEvents, daysBetween, relativeDays } from '@/lib/card';
import { useCategories } from '@/hooks/use-categories';
import { dayText, upcomingInMonth } from '@/lib/recurring';
import { dayLabel, localDate, monthKey, monthName } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

type PlanView = 'odemeler' | 'taksitler' | 'butce' | 'hedefler';
const isView = (v: unknown): v is PlanView => v === 'odemeler' || v === 'taksitler' || v === 'butce' || v === 'hedefler';

const DOT = { 'son-odeme': Colors.expense, kesim: Colors.info, tekrar: Colors.accent } as const;

type Item = {
  key: string;
  date: string;
  kind: keyof typeof DOT;
  icon: string;
  title: string;
  /** Tarihten sonra eklenecek açıklama (ör. "ekstre", "otomatik"). */
  note: string | null;
  amount: string | null;
  amountColor?: string;
  onPress: () => void;
};

/** Planla (docs/03): ödeme takvimi, taksit takvimi, bütçe ve hedefler. `?gorunum=butce` ile doğrudan bütçe açılır. */
export default function Planla() {
  const { categoryById } = useCategories();
  const { formatTL } = useMoney();
  const { accounts, transactions, recurring } = useAppState();
  const today = localDate();
  const [month, setMonth] = useState(monthKey(today));
  const [day, setDay] = useState<string | null>(null);
  const { gorunum, t } = useLocalSearchParams<{ gorunum?: string; t?: string }>();
  const [view, setView] = useState<PlanView>(isView(gorunum) ? gorunum : 'odemeler');
  // Sekme zaten açıkken ana sayfadan gelen bağlantı da görünümü değiştirsin (`t` her bağlantıda yeni).
  const [seenLink, setSeenLink] = useState(t);
  if (t !== seenLink) {
    setSeenLink(t);
    if (isView(gorunum)) setView(gorunum);
  }

  const cards = accounts.filter((a) => a.type === 'kart');
  const configured = cards.filter((c) => c.statementDay && c.dueDay);
  const missing = cards.find((c) => !c.statementDay || !c.dueDay);
  const name = (id: string) => accounts.find((a) => a.id === id)?.name ?? '';

  const items: Item[] = [
    ...cardEvents(configured, transactions, month, today).map((e): Item => {
      const due = e.kind === 'son-odeme';
      const past = e.date < today;
      const showAmount = due && e.amountKurus !== null && !(past && e.amountKurus === 0);
      return {
        key: e.kind + e.accountId + e.date,
        date: e.date,
        kind: e.kind,
        icon: due ? IconPaths.kart : IconPaths.takvim,
        title: `${name(e.accountId)} · ${due ? 'son ödeme' : 'hesap kesim'}`,
        note: due && showAmount && !past ? (e.final ? 'ekstre' : 'tahmini') : null,
        amount: showAmount ? formatTL(e.amountKurus! / 100) : null,
        onPress: () => router.push({ pathname: '/hesap/[id]', params: { id: e.accountId } }),
      };
    }),
    ...upcomingInMonth(recurring, month, today).map(({ date, rule }): Item => ({
      key: 'r' + rule.id + date,
      date,
      kind: 'tekrar',
      icon: categoryById(rule.category).icon,
      title: rule.note || categoryById(rule.category).label,
      note: `${name(rule.accountId)} · otomatik`,
      amount: `${rule.kind === 'gelir' ? '+' : '−'}${formatTL(rule.amountKurus / 100)}`,
      amountColor: rule.kind === 'gelir' ? Colors.income : undefined,
      onPress: () => router.push({ pathname: '/duzenli/[id]', params: { id: rule.id } }),
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const marks: Record<string, string[]> = {};
  for (const e of items) (marks[e.date] ??= []).push(DOT[e.kind]);
  const shown = day ? items.filter((e) => e.date === day) : items;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Planla</AppText>
        <View style={styles.segment} accessibilityRole="tablist">
          {(
            [
              ['odemeler', 'Ödemeler'],
              ['taksitler', 'Taksitler'],
              ['butce', 'Bütçe'],
              ['hedefler', 'Hedefler'],
            ] as const
          ).map(([id, label]) => (
            <Pressable key={id} accessibilityRole="tab" aria-selected={view === id} onPress={() => setView(id)} style={[styles.segItem, view === id && styles.segOn]}>
              <AppText style={[styles.segText, view === id && styles.segTextOn]}>{label}</AppText>
            </Pressable>
          ))}
        </View>

        {view === 'hedefler' ? (
          <GoalPlan />
        ) : view === 'butce' ? (
          <BudgetPlan />
        ) : view === 'taksitler' ? (
          <InstallmentPlan />
        ) : configured.length === 0 && recurring.length === 0 ? (
          <>
            <EmptyState
              image={require('@/assets/images/illustrations/06-takvim.png')}
              title="Yaklaşan ödeme yok"
              text={
                cards.length === 0
                  ? 'Kredi kartı ekleyip kesim ve son ödeme gününü girince ya da kira, abonelik gibi bir işlemi "Tekrarla" ile ekleyince burada görünür.'
                  : 'Kartına hesap kesim ve son ödeme gününü ekle; ödemeler burada takvimde görünür.'
              }
            />
            {missing ? (
              <Button title="Kart günlerini ekle" onPress={() => router.push({ pathname: '/hesap-duzenle/[id]', params: { id: missing.id } })} />
            ) : (
              <Button kind="outline" title="Kredi kartı ekle" onPress={() => router.push('/hesap-ekle')} />
            )}
          </>
        ) : (
          <>
            <View style={styles.card}>
              <MonthCalendar
                value={day}
                onChange={(d) => setDay(d === day ? null : d)}
                marks={marks}
                onMonthChange={(m) => {
                  setMonth(m);
                  setDay(null);
                }}
              />
              <View style={styles.legend}>
                <Legend color={DOT['son-odeme']} label="Son ödeme" />
                <Legend color={DOT.kesim} label="Hesap kesim" />
                <Legend color={DOT.tekrar} label="Düzenli" />
              </View>
            </View>

            <View style={styles.sectionHead}>
              <AppText variant="label">{day ? dayLabel(day, today).toLocaleUpperCase('tr-TR') : `${monthName(month).toLocaleUpperCase('tr-TR')} ÖDEMELERİ`}</AppText>
              {day && (
                <Pressable accessibilityRole="button" onPress={() => setDay(null)} hitSlop={10}>
                  <AppText style={styles.link}>Tüm ay</AppText>
                </Pressable>
              )}
            </View>
            <View style={styles.list}>
              {shown.length === 0 ? (
                <AppText variant="secondary" style={{ paddingVertical: 14 }}>Bu tarihte ödeme yok.</AppText>
              ) : (
                shown.map((e) => <EventRow key={e.key} e={e} today={today} />)
              )}
            </View>
            {recurring.length > 0 && (
              <>
                <AppText variant="label" style={{ marginTop: 4 }}>DÜZENLİ İŞLEMLER</AppText>
                <View style={styles.list}>
                  {recurring.map((r) => {
                    const c = categoryById(r.category);
                    return (
                      <Pressable
                        key={r.id}
                        accessibilityRole="button"
                        onPress={() => router.push({ pathname: '/duzenli/[id]', params: { id: r.id } })}
                        style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
                        <View style={styles.icon}>
                          <LineIcon d={c.icon} color={Colors.accent} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <AppText style={styles.title} numberOfLines={1}>{r.note || c.label}</AppText>
                          <AppText style={styles.sub}>{name(r.accountId)} · {dayText(r.day)}</AppText>
                        </View>
                        <AppText style={[styles.amount, r.kind === 'gelir' && { color: Colors.income }]}>
                          {r.kind === 'gelir' ? '+' : '−'}
                          {formatTL(r.amountKurus / 100)}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            {missing && (
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/hesap-duzenle/[id]', params: { id: missing.id } })}>
                <AppText style={[styles.link, { textAlign: 'center' }]}>{missing.name} için kesim ve son ödeme gününü ekle</AppText>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText style={styles.legendText}>{label}</AppText>
    </View>
  );
}

function EventRow({ e, today }: { e: Item; today: string }) {
  const days = daysBetween(today, e.date);
  const past = days < 0;
  const sub = [dayLabel(e.date, today), e.kind !== 'kesim' && !past ? relativeDays(days) : null, e.note].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={e.onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }, past && { opacity: 0.55 }]}>
      <View style={[styles.icon, { borderColor: DOT[e.kind], borderWidth: 1 }]}>
        <LineIcon d={e.icon} color={DOT[e.kind]} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={styles.title} numberOfLines={1}>{e.title}</AppText>
        <AppText style={styles.sub}>{sub}</AppText>
      </View>
      {e.amount && <AppText style={[styles.amount, e.amountColor ? { color: e.amountColor } : null]}>{e.amount}</AppText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 32 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.button, backgroundColor: Colors.surface1, gap: 4 },
  segItem: { flex: 1, height: 38, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.surface2 },
  segText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  segTextOn: { color: Colors.text, fontFamily: Fonts.bold },
  card: { padding: 12, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 8 },
  legend: { flexDirection: 'row', gap: 16, justifyContent: 'center', paddingBottom: 4 },
  legendText: { fontSize: 12, color: Colors.textSecondary },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  link: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  amount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
});
