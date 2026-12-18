import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState } from '@/components/tx-row';
import { AppText } from '@/components/ui';
import { YearView } from '@/components/year-view';
import { categoryColor } from '@/constants/categories';
import { useCategories } from '@/hooks/use-categories';
import { alpha, Colors, Fonts, Radius } from '@/constants/theme';
import { installmentLoad } from '@/lib/card';
import { localDate, monthKey, monthLabel, monthName, shiftMonth } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import {
  balanceInsight,
  biggestIncrease,
  categoryBreakdown,
  categoryInsight,
  monthBalance,
  spendTrend,
  trendAverage,
  trendInsight,
} from '@/lib/report';
import { useAppState } from '@/state/app-state';

const SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const CHART_H = 132;
const WINDOW = 6;

export default function RaporlarScreen() {
  return (
    <RequireUnlocked>
      <Reports />
    </RequireUnlocked>
  );
}

/**
 * Raporlar (docs/03): 6 aylık gider trendi, seçili ayın kategori dağılımı, gelir-gider dengesi.
 * Her kartın altında tek cümlelik içgörü. Kategoriler kendi renginde; ama kimlik renkle değil,
 * ikon ve adla taşınır (renk yalnızca yardımcı).
 */
function Reports() {
  const { categoryById } = useCategories();
  const { tl, kurus } = useMoney();
  const { accounts, transactions } = useAppState();
  const today = localDate();
  const current = monthKey(today);
  const [sel, setSel] = useState(current);
  // Pencere seçili ayı içerecek kadar kayar; ok tuşlarıyla 6 aydan geriye de gidilir.
  const [end, setEnd] = useState(current);

  const hasData = transactions.some((t) => t.kind === 'gider');
  const back = (
    <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
      <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
    </Pressable>
  );

  if (!hasData) {
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView contentContainerStyle={styles.content}>
          {back}
          <AppText variant="heading" accessibilityRole="header">
            Raporlar
          </AppText>
          <EmptyState
            image={require('@/assets/images/illustrations/04-grafik.png')}
            title="Rapor için biraz veri lazım"
            text="Birkaç harcama ekleyince paranın nereye gittiğini, aydan aya nasıl değiştiğini burada görürsün."
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  const pick = (m: string) => {
    setSel(m);
    if (m > end) setEnd(m);
    else if (m <= shiftMonth(end, -WINDOW)) setEnd(shiftMonth(m, WINDOW - 1));
  };

  const trend = spendTrend(transactions, end, WINDOW);
  const avg = trendAverage(spendTrend(transactions, current, WINDOW), current);
  const point = trend.find((p) => p.month === sel) ?? { month: sel, kurus: 0 };
  const max = Math.max(1, avg ?? 0, ...trend.map((p) => p.kurus));

  const shares = categoryBreakdown(transactions, sel);
  const increase = biggestIncrease(transactions, sel);
  const label = (c: string) => categoryById(c).label;
  const top = shares[0]?.share ?? 1;

  const bal = monthBalance(transactions, sel);
  const balMax = Math.max(1, bal.gelirKurus, bal.giderKurus);

  const cards = accounts.filter((a) => a.type === 'kart');
  const upcomingInstallments = installmentLoad(cards, transactions, today, 6).reduce((s, m) => s + m.totalKurus, 0);

  const isCurrent = sel === current;
  const name = monthName(sel);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        {back}
        <AppText variant="heading" accessibilityRole="header">
          Raporlar
        </AppText>

        <View style={styles.monthRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Önceki ay"
            onPress={() => pick(shiftMonth(sel, -1))}
            style={styles.arrow}>
            <LineIcon d={IconPaths.geri} size={20} color={Colors.textSecondary} strokeWidth={1.8} />
          </Pressable>
          <AppText style={styles.monthText}>{monthLabel(sel)}</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sonraki ay"
            disabled={isCurrent}
            onPress={() => pick(shiftMonth(sel, 1))}
            style={[styles.arrow, isCurrent && { opacity: 0.3 }]}>
            <LineIcon d={IconPaths.ileri} size={20} color={Colors.textSecondary} strokeWidth={1.8} />
          </Pressable>
        </View>

        {/* Trend */}
        <View style={styles.card}>
          <View style={styles.headRow}>
            <View style={{ gap: 2, flex: 1 }}>
              <AppText variant="label">{`${name.toLocaleUpperCase('tr-TR')} GİDERİ`}</AppText>
              <AppText style={styles.big}>{tl(point.kurus)}</AppText>
            </View>
            {avg !== null && (
              <AppText style={styles.side}>
                Aylık ortalama{'\n'}
                <AppText style={[styles.side, { color: Colors.text, fontFamily: Fonts.semibold }]}>{tl(avg)}</AppText>
              </AppText>
            )}
          </View>

          <View style={styles.chart}>
            {avg !== null && (
              <View pointerEvents="none" style={[styles.avgLine, { bottom: 22 + Math.round((avg / max) * CHART_H) }]}>
                {Array.from({ length: 40 }, (_, i) => (
                  <View key={i} style={styles.dash} />
                ))}
              </View>
            )}
            {trend.map((p) => {
              const on = p.month === sel;
              const future = p.month > current;
              const h = p.kurus === 0 ? 0 : Math.max(4, Math.round((p.kurus / max) * CHART_H));
              return (
                <Pressable
                  key={p.month}
                  accessibilityRole="button"
                  aria-selected={on}
                  accessibilityLabel={`${monthLabel(p.month)} gideri ${tl(p.kurus)}`}
                  disabled={future}
                  onPress={() => pick(p.month)}
                  style={styles.col}>
                  <View style={styles.barArea}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: h,
                          backgroundColor: on ? Colors.accent : Colors.line,
                        },
                      ]}
                    />
                  </View>
                  <AppText style={[styles.barLabel, on && { color: Colors.text, fontFamily: Fonts.bold }]}>
                    {SHORT[Number(p.month.slice(5)) - 1]}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          {avg !== null && <AppText style={styles.note}>Kesikli çizgi: bitmiş ayların ortalaması.</AppText>}
          <Insight text={trendInsight(point, avg, current, kurus)} />
        </View>

        {point.kurus === 0 && bal.gelirKurus === 0 ? null : (
          <>
            {/* Kategoriler */}
            <View style={styles.card}>
              <View style={styles.headRow}>
                <AppText style={styles.cardTitle}>{name} · kategoriler</AppText>
                <AppText style={styles.side}>{tl(point.kurus)}</AppText>
              </View>
              {shares.length === 0 ? (
                <AppText style={styles.note}>{name} ayında gider yok.</AppText>
              ) : (
                <>
                  <View style={{ gap: 12 }}>
                    {shares.map((s) => {
                      const c = categoryById(s.category);
                      return (
                        <View
                          key={s.category}
                          style={styles.catRow}
                          accessible
                          accessibilityLabel={`${c.label}: ${tl(s.kurus)}, yüzde ${Math.round(s.share * 100)}`}>
                          <View style={[styles.icon, { backgroundColor: alpha(categoryColor(s.category), 0.14) }]}>
                            <LineIcon d={c.icon} size={18} color={categoryColor(s.category)} />
                          </View>
                          <View style={{ flex: 1, gap: 6 }}>
                            <View style={styles.catTop}>
                              <AppText style={styles.catName} numberOfLines={1}>
                                {c.label}
                              </AppText>
                              <AppText style={styles.pct}>%{Math.round(s.share * 100)}</AppText>
                              <AppText style={styles.catAmt}>{tl(s.kurus)}</AppText>
                            </View>
                            <View style={styles.track}>
                              {/* En büyük kategori dolu çizgi; ötekiler ona göre. */}
                              <View style={[styles.fill, { width: `${(s.share / top) * 100}%`, backgroundColor: categoryColor(s.category) }]} />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                  <Insight text={categoryInsight(shares, increase, label, kurus)} />
                </>
              )}
            </View>

            {/* Gelir-gider */}
            <View style={styles.card}>
              <AppText style={styles.cardTitle}>{name} · gelir ve gider</AppText>
              <BalanceRow label="Gelir" kurus={bal.gelirKurus} ratio={bal.gelirKurus / balMax} color={Colors.income} />
              <BalanceRow label="Gider" kurus={bal.giderKurus} ratio={bal.giderKurus / balMax} color={Colors.expense} />
              <View style={styles.netRow}>
                <AppText style={styles.netLabel}>{bal.netKurus >= 0 ? 'Kalan' : 'Açık'}</AppText>
                <AppText
                  style={[
                    styles.netValue,
                    {
                      color: bal.netKurus >= 0 ? Colors.income : Colors.expense,
                    },
                  ]}>
                  {bal.netKurus >= 0 ? '+' : '−'}
                  {tl(Math.abs(bal.netKurus))}
                </AppText>
              </View>
              <Insight text={balanceInsight(bal, kurus)} />
            </View>
          </>
        )}

        <YearView />

        {upcomingInstallments > 0 && (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.navigate({
                pathname: '/planla',
                params: { gorunum: 'taksitler', t: String(Date.now()) },
              })
            }
            style={({ pressed }) => [styles.linkCard, pressed && { opacity: 0.7 }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText style={styles.note}>Önümüzdeki 6 ay taksit</AppText>
              <AppText style={styles.linkAmt}>{tl(upcomingInstallments)}</AppText>
            </View>
            <AppText style={styles.link}>Taksitlere git</AppText>
            <LineIcon d={IconPaths.sag} size={16} color={Colors.accent} />
          </Pressable>
        )}

        <AppText style={styles.note}>
          Taksitli harcamalar her ay kendi taksit payı kadar sayılır; transferler gelir ya da gider değildir.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function Insight({ text }: { text: string }) {
  if (!text) return null;
  return (
    <View style={styles.insight}>
      <LineIcon d={IconPaths.bilgi} size={18} color={Colors.accent} />
      <AppText style={styles.insightText}>{text}</AppText>
    </View>
  );
}

function BalanceRow({ label, kurus, ratio, color }: { label: string; kurus: number; ratio: number; color: string }) {
  const { tl } = useMoney();
  return (
    <View style={{ gap: 6 }} accessible accessibilityLabel={`${label} ${tl(kurus)}`}>
      <View style={styles.catTop}>
        <AppText style={styles.catName}>{label}</AppText>
        <AppText style={styles.catAmt}>{tl(kurus)}</AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, ratio * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  back: {
    width: 44,
    height: 44,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: { fontFamily: Fonts.bold, fontSize: 16 },
  card: {
    padding: 18,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
    gap: 14,
  },
  headRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  big: {
    fontFamily: Fonts.extrabold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  side: {
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  cardTitle: { fontFamily: Fonts.bold, fontSize: 17 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  col: { flex: 1 },
  barArea: { height: CHART_H, justifyContent: 'flex-end' },
  bar: {
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  barLabel: {
    textAlign: 'center',
    fontSize: 12,
    color: Colors.textSecondary,
    paddingTop: 6,
    height: 22,
  },
  avgLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    overflow: 'hidden',
    zIndex: 1,
  },
  dash: { width: 4, height: 1, backgroundColor: Colors.textSecondary },
  note: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  insight: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.surface2,
  },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20 },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  catName: { flex: 1, fontFamily: Fonts.semibold, fontSize: 14 },
  pct: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  catAmt: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    minWidth: 72,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surface2,
    overflow: 'hidden',
  },
  fill: { height: 6, borderRadius: 3, backgroundColor: Colors.accent },
  netRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.line,
  },
  netLabel: {
    fontFamily: Fonts.semibold,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  netValue: {
    fontFamily: Fonts.extrabold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  linkCard: {
    minHeight: 64,
    padding: 16,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkAmt: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
  },
  link: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
});
