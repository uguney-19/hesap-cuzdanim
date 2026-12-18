import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AreaLine, Glow } from '@/components/charts';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { percentAccusative } from '@/lib/budget';
import { worthHistory } from '@/lib/insights';
import { localDate, monthKey, monthLocative, shiftMonth } from '@/lib/ledger';
import { monthBalance } from '@/lib/report';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

const LETTER = ['O', 'Ş', 'M', 'N', 'M', 'H', 'T', 'A', 'E', 'E', 'K', 'A'];
const BAR_H = 96;

/**
 * Gelişmiş rapor (Premium): son 12 ayda net durumun seyri, ay ay gelir ve gider, birikim oranı.
 * Premium satın alınabiliyor ve kullanıcı üye değilse içerik soluk görünür, üstünde davet çıkar.
 * Google Play yoksa (web, mağaza dışı kurulum) kimse engellenmez.
 */
export function YearView() {
  const { accounts, transactions, prices } = useAppState();
  const premium = usePremium();
  const { tl } = useMoney();
  const today = localDate();
  const current = monthKey(today);
  const locked = premium.canSell && !premium.isPremium;

  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(current, i - 11));
  const rows = months.map((m) => ({ month: m, ...monthBalance(transactions, m) }));
  const history = worthHistory(accounts, transactions, current, 12, today, prices);
  const max = Math.max(1, ...rows.map((r) => Math.max(r.gelirKurus, r.giderKurus)));
  const income = rows.reduce((s, r) => s + r.gelirKurus, 0);
  const spent = rows.reduce((s, r) => s + r.giderKurus, 0);
  const rate = income > 0 ? Math.round(((income - spent) / income) * 100) : null;
  const best = rows.filter((r) => r.gelirKurus > 0).sort((a, b) => b.netKurus - a.netKurus)[0];
  const change = history[11].kurus - history[0].kurus;

  return (
    <View style={styles.card}>
      <Glow x="100%" y="0%" r="80%" opacity={0.16} />
      <View style={styles.head}>
        <AppText style={styles.title}>Son 12 ay</AppText>
        <View style={styles.badge}>
          <LineIcon d={IconPaths.parilti} size={12} color={Gold.light} strokeWidth={2} />
          <AppText style={styles.badgeText}>PREMIUM</AppText>
        </View>
      </View>

      <View style={locked ? styles.dim : undefined} pointerEvents={locked ? 'none' : 'auto'} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        <View style={{ gap: 16 }}>
          <View style={{ gap: 4 }}>
            <AppText variant="label">NET DURUM</AppText>
            <AppText style={styles.big}>{tl(history[11].kurus)}</AppText>
            {change !== 0 && (
              <AppText style={[styles.sub, { color: change > 0 ? Colors.income : Colors.expense }]}>
                {`${change > 0 ? '+' : '−'}${tl(Math.abs(change))} bir yılda`}
              </AppText>
            )}
            <View style={{ marginTop: 8 }}>
              <AreaLine values={history.map((h) => h.kurus)} labels={months.map((m) => LETTER[Number(m.slice(5)) - 1])} height={80} />
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <View style={styles.legendRow}>
              <AppText variant="label" style={{ flex: 1 }}>
                AY AY
              </AppText>
              <View style={[styles.dot, { backgroundColor: Colors.income }]} />
              <AppText style={styles.legend}>Gelir</AppText>
              <View style={[styles.dot, { backgroundColor: Colors.expense, marginLeft: 8 }]} />
              <AppText style={styles.legend}>Gider</AppText>
            </View>
            <View style={styles.bars} accessible accessibilityLabel={`Son 12 ayda gelir ${tl(income)}, gider ${tl(spent)}`}>
              {rows.map((r) => (
                <View key={r.month} style={styles.col}>
                  <View style={styles.pair}>
                    <View style={[styles.bar, { height: Math.max(2, (r.gelirKurus / max) * BAR_H), backgroundColor: Colors.income }]} />
                    <View style={[styles.bar, { height: Math.max(2, (r.giderKurus / max) * BAR_H), backgroundColor: Colors.expense }]} />
                  </View>
                  <AppText style={[styles.letter, r.month === current && { color: Colors.text, fontFamily: Fonts.bold }]}>{LETTER[Number(r.month.slice(5)) - 1]}</AppText>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.stats}>
            <Stat label="Gelir" value={tl(income)} color={Colors.income} />
            <Stat label="Gider" value={tl(spent)} />
            <Stat label="Birikim" value={rate === null ? '—' : `%${rate}`} color={Gold.light} />
          </View>

          {best && best.netKurus > 0 && (
            <View style={styles.insight}>
              <LineIcon d={IconPaths.bilgi} size={18} color={Colors.accent} />
              <AppText style={styles.insightText}>
                {`En çok ${monthLocative(best.month)} biriktirdin: ${tl(best.netKurus)}.${rate !== null && rate > 0 ? ` Bir yılda gelirinin ${percentAccusative(rate)} cebinde kaldı.` : ''}`}
              </AppText>
            </View>
          )}
        </View>
      </View>

      {locked && (
        <View style={styles.lock}>
          <View style={styles.lockIcon}>
            <LineIcon d={IconPaths.kilit} size={22} color={Gold.light} />
          </View>
          <AppText style={styles.lockTitle}>Bir yılın tamamı, tek bakışta</AppText>
          <AppText style={styles.lockText}>Net durumunun seyri, ay ay gelir ve gider, birikim oranın. Akçe Premium ile.</AppText>
          <Button title="Premium’a bak" onPress={() => router.push('/premium')} style={{ alignSelf: 'stretch', marginTop: 6 }} />
        </View>
      )}
    </View>
  );
}

function Stat({ label, value, color = Colors.text }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <AppText style={styles.statLabel}>{label}</AppText>
      <AppText style={[styles.statValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 18, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: alpha(Gold.light, 0.22), overflow: 'hidden', gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: Fonts.bold, fontSize: 18 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: alpha(Gold.light, 0.12) },
  badgeText: { fontFamily: Fonts.extrabold, fontSize: 10, letterSpacing: 1, color: Gold.light },
  dim: { opacity: 0.16 },
  big: { fontFamily: Fonts.light, fontSize: 30, lineHeight: 36, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 13, fontFamily: Fonts.semibold, fontVariant: ['tabular-nums'] },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legend: { fontSize: 12, color: Colors.textSecondary },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bars: { flexDirection: 'row', gap: 4 },
  col: { flex: 1, gap: 5, alignItems: 'center' },
  pair: { height: BAR_H, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 6, borderRadius: 3 },
  letter: { fontSize: 10, color: Colors.textSecondary },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 12, borderRadius: 14, backgroundColor: Colors.surface2, gap: 2 },
  statLabel: { fontSize: 12, color: Colors.textSecondary },
  statValue: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  insight: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  lock: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 50, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  lockIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: alpha(Gold.light, 0.14), alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontFamily: Fonts.bold, fontSize: 18, textAlign: 'center' },
  lockText: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center', maxWidth: 280 },
});
