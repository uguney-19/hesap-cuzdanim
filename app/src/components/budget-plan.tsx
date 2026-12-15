import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState } from '@/components/tx-row';
import { AppText, Button } from '@/components/ui';
import { useCategories } from '@/hooks/use-categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { budgetInsight, suggestBudgets, summarize, type BudgetState } from '@/lib/budget';
import { localDate, monthKey, monthLabel, shiftMonth } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

/** Renk tek başına anlam taşımaz: yüzde ve kalan tutar her satırda yazılı. */
const STATE_COLOR: Record<BudgetState, string> = { rahat: Colors.accent, yaklasti: Colors.warning, asti: Colors.expense };

/**
 * Bütçe (docs/03): kategori limitleri, ilerleme çubukları, gün başına harcanabilir tutar, tek cümlelik içgörü.
 * Taksitli harcamalar her ay kendi payı kadar sayılır (`src/lib/budget.ts`).
 */
export function BudgetPlan() {
  const { categoryById } = useCategories();
  const { tl, kurus } = useMoney();
  const { budgets, transactions, saveBudgets } = useAppState();
  const today = localDate();
  const [month, setMonth] = useState(monthKey(today));
  const [busy, setBusy] = useState(false);

  if (budgets.length === 0) {
    const suggestion = suggestBudgets(transactions, monthKey(today));
    const total = suggestion.reduce((s, b) => s + b.limitKurus, 0);
    return (
      <View style={{ gap: 12 }}>
        <EmptyState
          image={require('@/assets/images/illustrations/08-kupa.png')}
          title="Bütçe kur"
          text={
            suggestion.length > 0
              ? `Son aylardaki harcamana göre ${suggestion.length} kategori için aylık toplam ${tl(total)} öneriyoruz. İstersen tek tek değiştirebilirsin.`
              : "Kategorilere aylık limit koy; %80'e gelince haber verelim. Birkaç hafta harcama girdikten sonra senin için bir öneri de hazırlarız."
          }
        />
        {suggestion.length > 0 && (
          <Button
            title="Öneriyi kullan"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              await saveBudgets(suggestion);
              setBusy(false);
            }}
          />
        )}
        <Button kind={suggestion.length > 0 ? 'ghost' : 'primary'} title="Kendim belirleyeyim" onPress={() => router.push('/butce')} />
      </View>
    );
  }

  const s = summarize(budgets, transactions, month, today);
  const current = month === monthKey(today);
  const totalRatio = s.limitKurus ? s.spentKurus / s.limitKurus : 0;
  const label = (c: string) => categoryById(c).label;

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Önceki ay" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.arrow}>
          <LineIcon d={IconPaths.geri} size={20} color={Colors.textSecondary} strokeWidth={1.8} />
        </Pressable>
        <AppText style={styles.monthText}>{monthLabel(month)}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki ay"
          disabled={current}
          onPress={() => setMonth(shiftMonth(month, 1))}
          style={[styles.arrow, current && { opacity: 0.3 }]}>
          <LineIcon d={IconPaths.ileri} size={20} color={Colors.textSecondary} strokeWidth={1.8} />
        </Pressable>
      </View>

      <View style={styles.card}>
        <AppText variant="label">{current ? 'BU AY' : monthLabel(month).toLocaleUpperCase('tr-TR')}</AppText>
        <View style={styles.totalRow}>
          <AppText style={styles.total}>{tl(s.spentKurus)}</AppText>
          <AppText style={styles.totalOf}>/ {tl(s.limitKurus)}</AppText>
        </View>
        <Bar ratio={totalRatio} color={STATE_COLOR[s.state]} height={8} />
        <AppText style={styles.meta}>
          {s.spentKurus <= s.limitKurus ? `Kalan ${tl(s.limitKurus - s.spentKurus)}` : `Plan ${tl(s.spentKurus - s.limitKurus)} aşıldı`}
          {s.daysLeft !== null && ` · ${s.daysLeft} gün`}
          {s.perDayKurus !== null && s.perDayKurus > 0 && ` · günde ${tl(s.perDayKurus)}`}
        </AppText>
      </View>

      <View style={[styles.insight, s.state !== 'rahat' && { borderColor: STATE_COLOR[s.state] }]}>
        <LineIcon d={IconPaths.bilgi} size={18} color={STATE_COLOR[s.state]} />
        <AppText style={styles.insightText}>{budgetInsight(s, label, kurus)}</AppText>
      </View>

      <View style={styles.sectionHead}>
        <AppText variant="label">KATEGORİLER</AppText>
        <Pressable accessibilityRole="button" onPress={() => router.push('/butce')} hitSlop={10}>
          <AppText style={styles.link}>Düzenle</AppText>
        </Pressable>
      </View>
      <View style={styles.list}>
        {s.rows.map((r, i) => {
          const c = categoryById(r.category);
          const color = STATE_COLOR[r.state];
          const pct = Math.floor(r.ratio * 100);
          return (
            <Pressable
              key={r.category}
              accessibilityRole="button"
              accessibilityLabel={`${c.label}: ${tl(r.spentKurus)} / ${tl(r.limitKurus)}, yüzde ${pct}`}
              onPress={() => router.push('/butce')}
              style={({ pressed }) => [styles.row, i < s.rows.length - 1 && styles.rowLine, pressed && { opacity: 0.6 }]}>
              <View style={styles.icon}>
                <LineIcon d={c.icon} color={Colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={styles.rowTop}>
                  <AppText style={styles.title} numberOfLines={1}>{c.label}</AppText>
                  <AppText style={styles.amounts}>
                    <AppText style={styles.spent}>{tl(r.spentKurus)}</AppText> / {tl(r.limitKurus)}
                  </AppText>
                </View>
                <View style={styles.barRow}>
                  <View style={{ flex: 1 }}>
                    <Bar ratio={r.ratio} color={color} height={6} />
                  </View>
                  <AppText style={[styles.pct, { color }]}>%{pct}</AppText>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      {s.unbudgetedKurus > 0 && (
        <AppText style={styles.note}>Bütçesi olmayan kategorilerde bu ay {tl(s.unbudgetedKurus)} harcandı.</AppText>
      )}
      <AppText style={styles.note}>Taksitli harcamalar her ay kendi taksit payı kadar sayılır.</AppText>
    </View>
  );
}

function Bar({ ratio, color, height }: { ratio: number; color: string; height: number }) {
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: Colors.line, overflow: 'hidden' }}>
      <View style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  monthText: { fontFamily: Fonts.bold, fontSize: 16 },
  card: { padding: 18, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10 },
  totalRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  total: { fontFamily: Fonts.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  totalOf: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  meta: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary },
  insight: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: Colors.surface2, borderWidth: 1, borderColor: 'transparent' },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  link: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: Colors.surface2 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  title: { fontFamily: Fonts.semibold, fontSize: 15, flexShrink: 1 },
  amounts: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  spent: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.text },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pct: { width: 44, textAlign: 'right', fontFamily: Fonts.bold, fontSize: 12 },
  note: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary, textAlign: 'center' },
});
