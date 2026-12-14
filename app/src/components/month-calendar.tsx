import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { localDate, longDate, monthGrid, monthKey, monthLabel, shiftMonth } from '@/lib/ledger';

const WEEKDAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];

/**
 * Ay takvimi; pazartesi başlar. `max` sonrası günler seçilemez.
 * `marks`: güne göre nokta renkleri (ör. son ödeme). Ay değişince `onMonthChange` çağrılır.
 */
export function MonthCalendar({
  value,
  onChange,
  max,
  marks,
  onMonthChange,
}: {
  value: string | null;
  onChange: (date: string) => void;
  max?: string;
  marks?: Record<string, string[]>;
  onMonthChange?: (month: string) => void;
}) {
  const [month, setMonthState] = useState(monthKey(value ?? localDate()));
  const setMonth = (m: string) => {
    setMonthState(m);
    onMonthChange?.(m);
  };
  const today = localDate();
  const canNext = !max || shiftMonth(month, 1) <= monthKey(max);

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Önceki ay" onPress={() => setMonth(shiftMonth(month, -1))} style={styles.nav}>
          <LineIcon d={IconPaths.geri} size={18} color={Colors.text} />
        </Pressable>
        <AppText style={styles.title} accessibilityRole="header">{monthLabel(month)}</AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sonraki ay"
          aria-disabled={!canNext}
          disabled={!canNext}
          onPress={() => setMonth(shiftMonth(month, 1))}
          style={styles.nav}>
          <LineIcon d={IconPaths.ileri} size={18} color={canNext ? Colors.text : Colors.line} />
        </Pressable>
      </View>
      <View style={styles.row}>
        {WEEKDAYS.map((w) => (
          <AppText key={w} style={styles.weekday}>{w}</AppText>
        ))}
      </View>
      {monthGrid(month).map((week, i) => (
        <View key={i} style={styles.row}>
          {week.map((d, j) => {
            if (!d) return <View key={j} style={styles.cell} />;
            const sel = d === value;
            const off = !!max && d > max;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={longDate(d)}
                aria-selected={sel}
                disabled={off}
                onPress={() => onChange(d)}
                style={styles.cell}>
                <View style={[styles.day, d === today && styles.today, sel && styles.sel]}>
                  <AppText style={[styles.dayText, off && { color: Colors.line }, sel && { color: Colors.onAccent, fontFamily: Fonts.bold }]}>
                    {Number(d.slice(8))}
                  </AppText>
                </View>
                {marks && (
                  <View style={styles.dots}>
                    {(marks[d] ?? []).slice(0, 3).map((c, k) => (
                      <View key={k} style={[styles.dot, { backgroundColor: c }]} />
                    ))}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 2 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.bold, fontSize: 15 },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, color: Colors.textSecondary, paddingVertical: 4 },
  cell: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 3, height: 6, marginTop: 1 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: Colors.line },
  sel: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  dayText: { fontFamily: Fonts.medium, fontSize: 15, fontVariant: ['tabular-nums'] },
});
