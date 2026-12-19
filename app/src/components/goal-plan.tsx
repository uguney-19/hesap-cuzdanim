import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LineIcon } from '@/components/line-icon';
import { PressScale } from '@/components/motion';
import { EmptyState } from '@/components/tx-row';
import { AppText, Button } from '@/components/ui';
import { goalIcon } from '@/constants/goals';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { usePlan, type GoalItem } from '@/hooks/use-plan';
import { useMoney } from '@/hooks/use-money';
import { FREE_GOALS, monthsText } from '@/lib/goals';
import { longDate } from '@/lib/ledger';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

/** Planla › Hedefler: birikim hedefleri ve bu ay ayrılması gereken. Ücretsiz sürümde aynı anda 2 açık hedef. */
export function GoalPlan() {
  const { tl } = useMoney();
  const { goals, goalsNeedKurus } = usePlan();
  const premium = usePremium();
  const locked = premium.canSell && !premium.isPremium;
  const open = goals.filter((g) => !g.goal.doneAt);
  const done = goals.filter((g) => g.goal.doneAt);
  const canAdd = !locked || open.length < FREE_GOALS;
  const add = () => router.push(canAdd ? '/hedef-ekle' : '/premium');

  if (goals.length === 0) {
    return (
      <>
        <EmptyState
          image={require('@/assets/images/illustrations/08-kupa.png')}
          title="Bir hedef koy"
          text="Tatil, acil durum fonu, ev peşinatı… Ne kadar, ne zamana? Akçe her ay ne kadar ayırman gerektiğini söyler, maaş gününde de hatırlatır."
        />
        <Button title="Hedef ekle" onPress={add} />
      </>
    );
  }

  return (
    <View style={{ gap: 14 }}>
      {goalsNeedKurus > 0 && (
        <View style={styles.need}>
          <AppText variant="label">BU AY HEDEFLERİN İÇİN</AppText>
          <AppText style={styles.needAmount}>{tl(goalsNeedKurus)}</AppText>
          <AppText style={styles.sub}>Tarihi olan hedeflere zamanında yetişmek için ayırman gereken.</AppText>
        </View>
      )}
      {open.map((g) => (
        <GoalCard key={g.goal.id} item={g} />
      ))}
      <Button kind="outline" title={canAdd ? 'Hedef ekle' : `Ücretsiz sürümde ${FREE_GOALS} hedef · Premium ile sınırsız`} onPress={add} />
      {done.length > 0 && (
        <>
          <AppText variant="label" style={{ marginTop: 6 }}>ULAŞILAN HEDEFLER</AppText>
          {done.map((g) => (
            <GoalCard key={g.goal.id} item={g} />
          ))}
        </>
      )}
    </View>
  );
}

export function GoalCard({ item: { goal, progress: p } }: { item: GoalItem }) {
  const { tl, formatTL } = useMoney();
  const { accounts } = useAppState();
  const account = goal.accountId ? accounts.find((a) => a.id === goal.accountId) : null;
  const color = goal.doneAt || p.reached ? Colors.income : p.overdue ? Colors.warning : Gold.light;
  const line = goal.doneAt
    ? `Ulaşıldı · ${longDate(goal.doneAt.slice(0, 10))}`
    : p.reached
      ? 'Hedefe ulaştın!'
      : p.overdue
        ? `Tarihi geçti · ${tl(p.remainingKurus)} kaldı`
        : p.monthlyKurus && p.monthsLeft
          ? `Ayda ${tl(p.monthlyKurus)} · ${monthsText(p.monthsLeft)}`
          : `${tl(p.remainingKurus)} kaldı`;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${goal.name}: ${formatTL(p.savedKurus / 100)} / ${formatTL(goal.targetKurus / 100)}. ${line}`}
      onPress={() => router.push({ pathname: '/hedef/[id]', params: { id: goal.id } })}
      style={[styles.card, goal.doneAt && { opacity: 0.7 }]}>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: alpha(color, 0.14) }]}>
          <LineIcon d={goalIcon(goal.icon)} size={22} color={color} strokeWidth={1.7} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText style={styles.name} numberOfLines={1}>{goal.name}</AppText>
          <AppText style={styles.sub} numberOfLines={1}>
            {account ? `${account.name} bakiyesi` : goal.dueDate ? longDate(goal.dueDate) : 'Tarih yok'}
          </AppText>
        </View>
        <AppText style={[styles.pct, { color }]}>{`%${Math.floor(p.ratio * 100)}`}</AppText>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${p.ratio * 100}%`, backgroundColor: color }]} />
      </View>
      <View style={styles.bottom}>
        <AppText style={styles.amounts}>
          <AppText style={styles.saved}>{tl(p.savedKurus)}</AppText>
          {` / ${tl(goal.targetKurus)}`}
        </AppText>
        <AppText style={[styles.sub, { flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>{line}</AppText>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  need: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: alpha(Gold.light, 0.3), gap: 4 },
  needAmount: { fontFamily: Fonts.extrabold, fontSize: 26, lineHeight: 32, color: Gold.light, fontVariant: ['tabular-nums'] },
  card: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Fonts.bold, fontSize: 16 },
  sub: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  pct: { fontFamily: Fonts.extrabold, fontSize: 16, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.line, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  amounts: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  saved: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.text, fontVariant: ['tabular-nums'] },
});
