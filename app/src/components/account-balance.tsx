import { StyleSheet, View, type TextStyle } from 'react-native';

import { AppText } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import type { Balance } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import type { Account } from '@/state/app-state';

/**
 * Hesap bakiyesi. Kartta borç kırmızı ve "−" ile, fazla ödeme yeşil ve "+" ile gösterilir;
 * renk tek başına anlam taşımaz (docs/04).
 */
export function AccountBalance({ account, balance, large }: { account: Account; balance: Balance; large?: boolean }) {
  const { formatTL } = useMoney();
  const kart = account.type === 'kart';
  const k = balance.kurus;
  const sign = kart ? (k > 0 ? '−' : k < 0 ? '+' : '') : '';
  const color = kart && k > 0 ? Colors.expense : kart && k < 0 ? Colors.income : Colors.text;
  const text: TextStyle = large ? styles.large : styles.small;
  return (
    <View style={{ alignItems: large ? 'flex-start' : 'flex-end' }}>
      <AppText style={[text, { color }]}>
        {sign}
        {formatTL((kart ? Math.abs(k) : k) / 100)}
      </AppText>
      {kart && !large && <AppText style={styles.sub}>{k < 0 ? 'fazla ödeme' : 'borç'}</AppText>}
    </View>
  );
}

/** Kartın limit doluluk çubuğu ve "Kullanılabilir · limit" satırı. */
export function CardLimit({ account, balance }: { account: Account; balance: Balance }) {
  const { formatTL } = useMoney();
  const limit = account.openingKurus;
  const used = Math.max(0, Math.min(balance.kurus, limit));
  const pct = limit > 0 ? used / limit : 0;
  return (
    <View style={{ gap: 6 }}>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct * 100)}
        accessibilityLabel="Kullanılan limit">
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: pct >= 0.8 ? Colors.warning : Colors.accent }]} />
      </View>
      <AppText style={styles.sub}>
        Kullanılabilir {formatTL((balance.availableKurus ?? 0) / 100)} · limit {formatTL(limit / 100, 0)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  small: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  large: { fontFamily: Fonts.light, fontSize: 36, lineHeight: 44, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  track: { height: 6, borderRadius: 3, backgroundColor: Colors.surface2, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
