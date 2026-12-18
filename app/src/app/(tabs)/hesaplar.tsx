import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountBalance } from '@/components/account-balance';
import { formatPct, pctColor, PriceStrip } from '@/components/asset-parts';
import { Glow, Gradient, SplitBar } from '@/components/charts';
import { CountUp, PressScale, Rise } from '@/components/motion';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { formatUnits, holding } from '@/lib/assets';
import { balances, worth, type AccountType, type Balance } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState, type Account } from '@/state/app-state';
import { usePremium } from '@/state/premium';

const TYPE_COLOR: Record<AccountType, string> = { banka: Colors.info, nakit: Colors.income, kart: Colors.accent, altin: Gold.light };

/** Kart yüzleri: koyu, birbirinden ayrılan degradeler; sırayla. */
const CARD_FACES: [string, string, string][] = [
  ['#2A3352', '#0F1426', '#6EA8FE'],
  ['#4A3716', '#15100A', '#E8CB8B'],
  ['#15433B', '#08181A', '#7FC8A9'],
  ['#47183A', '#160912', '#F48FB1'],
  ['#34343F', '#111116', '#C9CED8'],
];

const GROUPS: { type: AccountType; label: string }[] = [
  { type: 'banka', label: 'BANKA' },
  { type: 'nakit', label: 'NAKİT' },
  { type: 'kart', label: 'KARTLAR' },
  { type: 'altin', label: 'ALTIN, DÖVİZ VE FON' },
];

export default function Hesaplar() {
  const { formatTL, tl, hidden } = useMoney();
  let n = 0;
  const { accounts, transactions, prices } = useAppState();
  const premium = usePremium();
  // Kâr/zarar Premium'da; satın alınamıyorsa (Play yok) herkese açık.
  const showGain = !premium.canSell || premium.isPremium;
  const b = balances(accounts, transactions, prices);
  const w = worth(accounts, transactions, prices);
  const assetCodes = accounts.map((a) => a.asset).filter((c): c is string => !!c);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="heading" accessibilityRole="header">Hesaplar</AppText>
        <Rise i={n++}>
          <View style={styles.card}>
            <Glow x="100%" y="0%" r="90%" opacity={0.22} />
            <AppText variant="label">NET DURUM</AppText>
            <CountUp value={w.netKurus} format={(k) => formatTL(Math.round(k) / 100)} animate={!hidden} style={styles.net} numberOfLines={1} adjustsFontSizeToFit />
            {w.cardDebtKurus > 0 && w.assetsKurus > 0 && (
              <View style={{ gap: 8, marginTop: 6 }}>
                <SplitBar
                  height={8}
                  parts={[
                    { value: w.assetsKurus, color: Colors.income },
                    { value: w.cardDebtKurus, color: Colors.expense },
                  ]}
                />
                <View style={styles.legend}>
                  <View style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: Colors.income }]} />
                    <AppText style={styles.netSub}>{`Varlık ${tl(w.assetsKurus)}`}</AppText>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.dot, { backgroundColor: Colors.expense }]} />
                    <AppText style={styles.netSub}>{`Kart borcu ${tl(w.cardDebtKurus)}`}</AppText>
                  </View>
                </View>
              </View>
            )}
          </View>
        </Rise>

        {GROUPS.map((g) => {
          const items = accounts.filter((a) => a.type === g.type);
          if (items.length === 0) return null;
          if (g.type === 'kart') {
            return (
              <Rise key={g.type} i={n++} style={styles.group}>
                <AppText variant="label">{g.label}</AppText>
                {items.map((a, idx) => (
                  <CardFace key={a.id} account={a} balance={b[a.id]} face={CARD_FACES[idx % CARD_FACES.length]} />
                ))}
              </Rise>
            );
          }
          return (
            <Rise key={g.type} i={n++} style={styles.group}>
              <AppText variant="label">{g.label}</AppText>
              {g.type === 'altin' && assetCodes.length > 0 && <PriceStrip codes={assetCodes} />}
              <View style={styles.list}>
                {items.map((a) => {
                  const bal = b[a.id];
                  const h = a.asset ? holding(a, transactions, prices[a.asset]) : null;
                  return (
                    <Pressable
                      key={a.id}
                      accessibilityRole="button"
                      accessibilityHint="Hesap ayrıntısını açar"
                      onPress={() => router.push({ pathname: '/hesap/[id]', params: { id: a.id } })}
                      style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
                      <View style={[styles.icon, { backgroundColor: alpha(TYPE_COLOR[a.type], 0.14) }]}>
                        <LineIcon d={IconPaths[a.type]} color={TYPE_COLOR[a.type]} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <AppText style={styles.name}>{a.name}</AppText>
                        {a.type === 'kart' && (
                          <AppText style={styles.sub}>Kullanılabilir {formatTL((bal.availableKurus ?? 0) / 100)} · limit {formatTL(a.openingKurus / 100, 0)}</AppText>
                        )}
                        {h && (
                          <AppText style={styles.sub}>
                            {hidden ? 'Miktar gizli' : formatUnits(h.unitsMilli, a.asset)}
                            {showGain && !!h.gainPct && !hidden && (
                              <AppText style={[styles.sub, { color: pctColor(h.gainPct) }]}>{`  ${formatPct(h.gainPct)}`}</AppText>
                            )}
                          </AppText>
                        )}
                      </View>
                      <AccountBalance account={a} balance={bal} />
                      <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} />
                    </Pressable>
                  );
                })}
              </View>
            </Rise>
          );
        })}

        <Button kind="outline" title="Hesap ekle" onPress={() => router.push('/hesap-ekle')} />
      </ScrollView>
    </SafeAreaView>
  );
}

/** Kredi kartı, gerçek kart oranında: borç, kullanılabilir limit ve doluluk çubuğu. */
function CardFace({ account: a, balance, face }: { account: Account; balance: Balance; face: [string, string, string] }) {
  const { tl } = useMoney();
  const debt = Math.max(0, balance.kurus);
  const used = a.openingKurus > 0 ? Math.min(1, debt / a.openingKurus) : 0;
  const [from, to, tint] = face;
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${a.name}, borç ${tl(debt)}, kullanılabilir ${tl(balance.availableKurus ?? 0)}`}
      accessibilityHint="Kart ayrıntısını açar"
      onPress={() => router.push({ pathname: '/hesap/[id]', params: { id: a.id } })}
      style={styles.face}>
      <Gradient from={from} to={to} />
      <Glow color={tint} x="100%" y="0%" r="80%" opacity={0.28} />
      <View style={styles.faceTop}>
        <AppText style={styles.faceName} numberOfLines={1}>{a.name}</AppText>
        <LineIcon d={IconPaths.kart} size={22} color={alpha(tint, 0.9)} />
      </View>
      <View style={styles.chip}>
        <Gradient from={Gold.light} to={Gold.deep} />
        <View style={styles.chipLine} />
        <View style={[styles.chipLine, { top: 18 }]} />
      </View>
      <View style={{ gap: 2 }}>
        <AppText style={styles.faceLabel}>{balance.kurus < 0 ? 'FAZLA ÖDEME' : 'BORÇ'}</AppText>
        <AppText style={styles.faceDebt} numberOfLines={1} adjustsFontSizeToFit>
          {tl(Math.abs(balance.kurus))}
        </AppText>
      </View>
      <View style={{ gap: 7 }}>
        <View style={styles.faceTrack}>
          <View style={{ width: `${used * 100}%`, height: '100%', borderRadius: 3, backgroundColor: used > 0.8 ? Colors.expense : tint }} />
        </View>
        <View style={styles.faceBottom}>
          <AppText style={styles.faceSmall}>{`Kullanılabilir ${tl(balance.availableKurus ?? 0)}`}</AppText>
          <AppText style={styles.faceSmall}>{`Limit ${tl(a.openingKurus)}`}</AppText>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  card: { padding: 20, borderRadius: 26, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: alpha(Gold.light, 0.2), gap: 6, overflow: 'hidden' },
  net: { fontFamily: Fonts.light, fontSize: 38, lineHeight: 46, letterSpacing: -0.8, color: Colors.text, fontVariant: ['tabular-nums'] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  face: { aspectRatio: 1.62, borderRadius: 22, padding: 20, overflow: 'hidden', justifyContent: 'space-between', borderWidth: 1, borderColor: alpha('#FFFFFF', 0.08) },
  faceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  faceName: { flex: 1, fontFamily: Fonts.bold, fontSize: 17, color: Colors.text, letterSpacing: 0.2 },
  chip: { width: 40, height: 30, borderRadius: 7, overflow: 'hidden' },
  chipLine: { position: 'absolute', left: 0, right: 0, top: 10, height: 1, backgroundColor: alpha('#000000', 0.25) },
  faceLabel: { fontFamily: Fonts.bold, fontSize: 11, letterSpacing: 1.4, color: alpha(Colors.text, 0.6) },
  faceDebt: { fontFamily: Fonts.semibold, fontSize: 28, lineHeight: 34, color: Colors.text, fontVariant: ['tabular-nums'] },
  faceTrack: { height: 6, borderRadius: 3, backgroundColor: alpha('#FFFFFF', 0.12), overflow: 'hidden' },
  faceBottom: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  faceSmall: { fontSize: 12, color: alpha(Colors.text, 0.72), fontFamily: Fonts.medium, fontVariant: ['tabular-nums'] },
  netSub: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  group: { gap: 8 },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  icon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
});
