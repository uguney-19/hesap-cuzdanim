import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { Rise } from '@/components/motion';
import { AppText, Button } from '@/components/ui';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import { useMoney } from '@/hooks/use-money';
import { localDate, longDate, monthLabel, monthName } from '@/lib/ledger';
import { CPI_UNTIL } from '@/lib/market-history';
import { cashErosion, latestAnnualCpi, priceHistory, realValue, spendVsPrices, type PeriodKey, type RealPeriod } from '@/lib/real-value';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

export default function GercekDegerScreen() {
  return (
    <RequireUnlocked>
      <RealValue />
    </RequireUnlocked>
  );
}

/** "%30,1"; `signed`: "+%30,1" / "−%5,2". */
function pct(rate: number, signed = false, digits = 1): string {
  const v = Math.abs(rate * 100).toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (!signed) return `${rate < 0 ? '−' : ''}%${v}`;
  return `${rate > 0 ? '+' : rate < 0 ? '−' : ''}%${v}`;
}

/**
 * Paranın gerçek değeri: enflasyon karşısında nakit, birikim ve harcama.
 * Hesaplar cihazda; geçmiş TÜFE ve kurlar uygulamanın içinde. Ekran açılınca yalnızca güncel altın ve dolar fiyatı istenir
 * (istekte kullanıcıya ait hiçbir bilgi yok). Nakdin erimesi herkese açık; dönem karşılaştırmaları Premium.
 */
function RealValue() {
  const { accounts, transactions, priceCache, priceMonths, refreshPrices, pricesLoading } = useAppState();
  const { categoryById } = useCategories();
  const { tl } = useMoney();
  const premium = usePremium();
  const locked = premium.canSell && !premium.isPremium;
  const today = localDate();
  const hasAccounts = accounts.length > 0;

  useEffect(() => {
    if (hasAccounts) refreshPrices({ codes: ['gram', 'USD'] });
  }, [hasAccounts, refreshPrices]);

  const raw = priceCache.raw;
  const liveDate = raw ? localDate(new Date(raw.at)) : today;
  const history = priceHistory(priceMonths, raw, liveDate <= today ? liveDate : today);
  const periods = realValue(accounts, transactions, today, history);
  const [sel, setSel] = useState<PeriodKey>('yil');
  const period = periods.find((p) => p.key === sel) ?? periods[0] ?? null;
  const cash = cashErosion(accounts, transactions, today);
  const spend = spendVsPrices(transactions, today);
  const annual = latestAnnualCpi();
  const per100 = 100 / (1 + annual.rate);

  const signed = (k: number) => `${k > 0 ? '+' : k < 0 ? '−' : ''}${tl(Math.abs(k))}`;
  let i = 0;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <View style={{ gap: 4 }}>
          <AppText variant="heading" accessibilityRole="header">
            Paranın gerçek değeri
          </AppText>
          <AppText style={styles.lead}>Fiyatlar artarken paran yerinde mi sayıyor? Enflasyon karşısında nakdin, birikimin ve harcaman.</AppText>
        </View>

        <Rise i={i++}>
          <View style={[styles.card, styles.hero]}>
            <Glow color={Colors.expense} x="100%" y="0%" r="90%" opacity={0.18} />
            <AppText variant="label">{`YILLIK ENFLASYON · ${monthLabel(annual.month).toLocaleUpperCase('tr-TR')}`}</AppText>
            <AppText style={styles.huge}>{pct(annual.rate)}</AppText>
            <AppText style={styles.body}>
              {`Bugün 100 ₺ ile, bir yıl önce ${per100.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺’ye alınanı alabiliyorsun.`}
            </AppText>
            {cash && (
              <View style={styles.erosion}>
                <View style={styles.erosionIcon}>
                  <LineIcon d={IconPaths.azalis} size={18} color={Colors.expense} strokeWidth={2} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText style={styles.erosionTitle}>{`Banka ve nakitte ${tl(cash.cashKurus)}`}</AppText>
                  <AppText style={styles.body}>
                    {'Faiz getirmiyorsa enflasyon böyle giderse ayda yaklaşık '}
                    <AppText style={styles.loss}>{tl(cash.monthlyKurus)}</AppText>
                    {', bir yılda '}
                    <AppText style={styles.loss}>{tl(cash.yearlyKurus)}</AppText>
                    {' alım gücü kaybeder.'}
                  </AppText>
                </View>
              </View>
            )}
          </View>
        </Rise>

        {locked && (
          <Rise i={i++}>
            <View style={[styles.card, styles.lockCard]}>
              <Glow x="100%" y="0%" r="80%" opacity={0.2} />
              <View style={styles.lockIcon}>
                <LineIcon d={IconPaths.kilit} size={22} color={Gold.light} />
              </View>
              <AppText style={styles.lockTitle}>Birikimin enflasyonu yendi mi?</AppText>
              <AppText style={styles.lockText}>
                Bu yıl, son 12 ay ve başından beri: bugünün parasıyla gerçek kazancın ya da kaybın, aynı para altında ya da dolarda olsaydı ne olurdu, harcaman ve gelirin fiyatlara göre nerede. Akçe Premium ile.
              </AppText>
              <Button title="Premium’a bak" onPress={() => router.push('/premium')} style={{ alignSelf: 'stretch', marginTop: 6 }} />
            </View>
          </Rise>
        )}

        <View style={locked ? styles.dim : styles.stack} pointerEvents={locked ? 'none' : 'auto'} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
          <Rise i={i++}>
            <View style={styles.card}>
              <View style={styles.head}>
                <AppText style={styles.title}>Birikimin ve enflasyon</AppText>
                <Badge />
              </View>
              {!period ? (
                <AppText style={styles.body}>
                  {hasAccounts
                    ? 'Karşılaştırma için en az bir aylık kayıt gerekiyor. Geçmiş işlemlerini girersen hemen hesaplarız.'
                    : 'Hesaplarını ekleyince birikimini enflasyonla karşılaştırırız.'}
                </AppText>
              ) : (
                <>
                  {periods.length > 1 && (
                    <View style={styles.chips} accessibilityRole="radiogroup">
                      {periods.map((p) => (
                        <Pressable key={p.key} accessibilityRole="radio" aria-checked={p.key === period.key} onPress={() => setSel(p.key)} style={[styles.chip, p.key === period.key && styles.chipSel]}>
                          <AppText style={[styles.chipText, p.key === period.key && { color: Colors.text }]}>{p.label}</AppText>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  <PeriodView p={period} tl={tl} signed={signed} />
                </>
              )}
            </View>
          </Rise>

          {period?.scenarios && (
            <Rise i={i++}>
              <View style={styles.card}>
                <View style={styles.head}>
                  <AppText style={styles.title}>Aynı para nerede olsaydı?</AppText>
                  <Badge />
                </View>
                <AppText style={styles.body}>
                  {`${longDate(period.startDate)} günkü net durumun ve o günden beri eklediğin her kuruş bunlarda dursaydı, bugün:`}
                </AppText>
                <Scenarios p={period} tl={tl} />
                <AppText style={styles.note}>Faizsiz TL: para hiç değerlendirilmeseydi. Mevduat faizi ve alım-satım farkı dahil değil.</AppText>
              </View>
            </Rise>
          )}

          <Rise i={i++}>
            <View style={styles.card}>
              <View style={styles.head}>
                <AppText style={styles.title}>Harcaman ve fiyatlar</AppText>
                <Badge />
              </View>
              {!spend ? (
                <AppText style={styles.body}>Geçen yılın aynı aylarına ait kayıtların olunca, harcamanı ve gelirini fiyat artışıyla karşılaştırırız.</AppText>
              ) : (
                <>
                  <AppText style={styles.body}>
                    {`${monthName(spend.months[0])}–${monthLabel(spend.months[2])}, geçen yılın aynı aylarıyla:`}
                  </AppText>
                  <View style={{ gap: 10 }}>
                    <Row label="Fiyatlar (TÜFE)" value={pct(spend.cpi, true)} color={Colors.warning} />
                    <Row label="Harcaman" value={pct(spend.spend.change, true)} color={spend.spend.change > spend.cpi ? Colors.expense : Colors.income} sub={`${tl(spend.spend.prevKurus)} → ${tl(spend.spend.nowKurus)}`} />
                    {spend.income && (
                      <Row label="Gelirin" value={pct(spend.income.change, true)} color={spend.income.real >= 0 ? Colors.income : Colors.expense} sub={`${tl(spend.income.prevKurus)} → ${tl(spend.income.nowKurus)}`} />
                    )}
                  </View>
                  {spend.income && (
                    <View style={styles.insight}>
                      <LineIcon d={IconPaths.bilgi} size={18} color={Gold.light} />
                      <AppText style={styles.insightText}>
                        {spend.income.real >= 0
                          ? `Gelirin fiyatlardan hızlı arttı: alım gücün ${pct(spend.income.real)} yükseldi.`
                          : `Gelirin fiyatların gerisinde kaldı: alım gücün ${pct(-spend.income.real)} düştü.`}
                      </AppText>
                    </View>
                  )}
                  {spend.categories.length > 0 && (
                    <View style={{ gap: 8 }}>
                      <AppText variant="label">KATEGORİ KATEGORİ</AppText>
                      {spend.categories.map((c) => (
                        <Row key={c.category} label={categoryById(c.category).label} value={pct(c.change, true)} color={c.change > spend.cpi ? Colors.expense : Colors.textSecondary} small />
                      ))}
                    </View>
                  )}
                  <AppText style={styles.note}>Harcamadaki artış, fiyatla birlikte ne kadar aldığını da içerir. Taksitler aylık payıyla sayılır.</AppText>
                </>
              )}
            </View>
          </Rise>
        </View>

        <AppText style={styles.source}>
          {`TÜFE: TÜİK (TCMB yayını), son açıklanan ay ${monthLabel(CPI_UNTIL)}; sonrası son üç ayın ortalamasıyla tahmin edilir. Kurlar: TCMB döviz alış. Altın ve gümüş: ons fiyatı × dolar kuru. Geçmiş aylar ay sonu fiyatıyla, ay içi aradan hesaplanır. Fonun geçmiş fiyatı yalnızca uygulamanın gördüğü günlerden bilinir. Hesaplar telefonunda yapılır. Yatırım tavsiyesi değildir.${pricesLoading ? ' Güncel fiyatlar alınıyor…' : ''}`}
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function PeriodView({ p, tl, signed }: { p: RealPeriod; tl: (k: number) => string; signed: (k: number) => string }) {
  const ahead = p.realKurus >= 0;
  const color = ahead ? Colors.income : Colors.expense;
  let sentence: string;
  if (ahead) sentence = `Bugünün parasıyla ${tl(p.realKurus)} öndesin: birikimin fiyatlardan hızlı büyüdü.`;
  else {
    sentence = `Bugünün parasıyla ${tl(-p.realKurus)} geridesin.`;
    if (p.erosionKurus > 0) sentence += ` Enflasyon, paranın alım gücünden ${tl(p.erosionKurus)} götürdü`;
    if (p.erosionKurus > 0) sentence += p.marketKurus > 0 ? `; altın, döviz ve fonun ${tl(p.marketKurus)} kazandırdı.` : '.';
  }
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <AppText variant="label">{ahead ? 'GERÇEK KAZANÇ' : 'GERÇEK KAYIP'}</AppText>
        <AppText style={[styles.big, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {signed(p.realKurus)}
        </AppText>
        <AppText style={styles.sub}>{`Başlangıç ${longDate(p.startDate)} · enflasyon ${pct(p.inflation)}${p.estimated ? ' (tahmini)' : ''}`}</AppText>
      </View>
      <View style={{ gap: 10 }}>
        <Row label="Başlangıçta net durum" value={tl(p.startKurus)} />
        <Row label="Eklediğin para (gelir − gider)" value={signed(p.savedKurus)} />
        {p.marketKurus !== 0 && <Row label="Altın, döviz ve fon kazancı" value={signed(p.marketKurus)} color={p.marketKurus > 0 ? Colors.income : Colors.expense} />}
        <View style={styles.rule} />
        <Row label="Bugün net durum" value={tl(p.nowKurus)} strong />
        <Row label="Alım gücünü korumak için gereken" value={tl(p.targetKurus)} color={Colors.warning} />
      </View>
      <View style={styles.insight}>
        <LineIcon d={IconPaths.bilgi} size={18} color={Gold.light} />
        <AppText style={styles.insightText}>{sentence}</AppText>
      </View>
    </View>
  );
}

const SCENARIO_COLOR: Record<string, string> = { sen: Colors.accent, altin: Gold.deep, dolar: Colors.info, tl: Colors.textSecondary, enf: Colors.warning };

function Scenarios({ p, tl }: { p: RealPeriod; tl: (k: number) => string }) {
  const rows = [
    { key: 'sen', label: 'Senin bugünkü', kurus: p.nowKurus },
    ...(p.scenarios ?? []).map((s) => ({ key: s.key as string, label: s.label, kurus: s.kurus })),
    { key: 'enf', label: 'Enflasyon kadar', kurus: p.targetKurus },
  ].sort((a, b) => b.kurus - a.kurus);
  const max = Math.max(1, ...rows.map((r) => r.kurus));
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r) => (
        <View key={r.key} style={{ gap: 5 }} accessible accessibilityLabel={`${r.label}: ${tl(r.kurus)}`}>
          <View style={styles.rowLine}>
            <AppText style={[styles.rowLabel, r.key === 'sen' && { color: Colors.text, fontFamily: Fonts.bold }]}>{r.label}</AppText>
            <AppText style={[styles.rowValue, r.key === 'sen' && { color: Colors.accent }]}>{tl(r.kurus)}</AppText>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(2, (Math.max(0, r.kurus) / max) * 100)}%`, backgroundColor: SCENARIO_COLOR[r.key] }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Row({ label, value, color = Colors.text, sub, strong, small }: { label: string; value: string; color?: string; sub?: string; strong?: boolean; small?: boolean }) {
  return (
    <View style={styles.rowLine} accessible accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}`}>
      <View style={{ flex: 1, gap: 1 }}>
        <AppText style={[styles.rowLabel, strong && { color: Colors.text, fontFamily: Fonts.bold }, small && { fontSize: 14 }]}>{label}</AppText>
        {sub && <AppText style={styles.rowSub}>{sub}</AppText>}
      </View>
      <AppText style={[styles.rowValue, { color }, strong && { fontFamily: Fonts.extrabold }]}>{value}</AppText>
    </View>
  );
}

function Badge() {
  return (
    <View style={styles.badge}>
      <LineIcon d={IconPaths.parilti} size={12} color={Gold.light} strokeWidth={2} />
      <AppText style={styles.badgeText}>PREMIUM</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  lead: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  stack: { gap: 14 },
  dim: { gap: 14, opacity: 0.22 },
  card: { padding: 18, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 14, overflow: 'hidden' },
  hero: { borderWidth: 1, borderColor: alpha(Colors.expense, 0.28), gap: 8 },
  huge: { fontFamily: Fonts.light, fontSize: 44, lineHeight: 52, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  erosion: { flexDirection: 'row', gap: 12, marginTop: 8, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.line },
  erosionIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: alpha(Colors.expense, 0.14), alignItems: 'center', justifyContent: 'center' },
  erosionTitle: { fontFamily: Fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  loss: { fontFamily: Fonts.bold, color: Colors.expense, fontVariant: ['tabular-nums'] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: Fonts.bold, fontSize: 18, flexShrink: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: alpha(Gold.light, 0.12) },
  badgeText: { fontFamily: Fonts.extrabold, fontSize: 10, letterSpacing: 1, color: Gold.light },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 20, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line },
  chipSel: { backgroundColor: Colors.surface2, borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  big: { fontFamily: Fonts.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: -0.4, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.line },
  rowLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: 15, color: Colors.textSecondary, flexShrink: 1 },
  rowSub: { fontSize: 12, color: Colors.textSecondary, opacity: 0.8, fontVariant: ['tabular-nums'] },
  rowValue: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.surface2, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  insight: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 14, backgroundColor: alpha(Gold.light, 0.06) },
  insightText: { flex: 1, fontSize: 14, lineHeight: 20, color: Colors.text },
  note: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  lockCard: { alignItems: 'center', borderWidth: 1, borderColor: alpha(Gold.light, 0.3), gap: 8, padding: 22 },
  lockIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: alpha(Gold.light, 0.14), alignItems: 'center', justifyContent: 'center' },
  lockTitle: { fontFamily: Fonts.bold, fontSize: 18, textAlign: 'center' },
  lockText: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary, textAlign: 'center' },
  source: { fontSize: 11, lineHeight: 16, color: Colors.textSecondary, opacity: 0.8, marginTop: 4 },
});
