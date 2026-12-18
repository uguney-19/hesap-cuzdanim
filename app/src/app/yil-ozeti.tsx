import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bars, Donut, Glow, Gradient } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { CountUp, Rise } from '@/components/motion';
import { AppText, Button } from '@/components/ui';
import { categoryColor } from '@/constants/categories';
import { alpha, Colors, Fonts, Gold } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import { useMoney } from '@/hooks/use-money';
import { percentAccusative } from '@/lib/budget';
import { reviewYearFor, yearReview, type YearReview } from '@/lib/insights';
import { localDate, longDate, monthName } from '@/lib/ledger';
import { useAppState } from '@/state/app-state';

const SHORT = ['O', 'Ş', 'M', 'N', 'M', 'H', 'T', 'A', 'E', 'E', 'K', 'A'];

export default function YilOzetiScreen() {
  return (
    <RequireUnlocked>
      <YearStory />
    </RequireUnlocked>
  );
}

type Page = { key: string; tint: string; from: string; body: ReactNode };

/**
 * "Yılın özeti": hikâye gibi sayfa sayfa. Sağa dokun ileri, sola dokun geri. Her sayfada tek büyük sayı
 * ve tek cümle. Veriler cihazda hesaplanır; paylaşırken yalnızca özet cümleler gider.
 */
function YearStory() {
  const { accounts, transactions, allowLeave, prices } = useAppState();
  const { categoryById } = useCategories();
  const { tl, hidden } = useMoney();
  const reduced = useReducedMotion();
  const today = localDate();
  const year = reviewYearFor(today, transactions) ?? Number(today.slice(0, 4));
  const r = yearReview(accounts, transactions, year, today, prices);
  const [p, setP] = useState(0);

  const pages = buildPages(r, { tl, label: (c) => categoryById(c).label, hidden });
  const page = pages[Math.min(p, pages.length - 1)];
  const last = p >= pages.length - 1;
  const next = () => (last ? undefined : setP(p + 1));
  const prev = () => setP(Math.max(0, p - 1));

  const share = async () => {
    allowLeave();
    const lines = [
      `Akçe ile ${year}:`,
      `${r.txCount} kayıt`,
      r.savingRate !== null && r.savingRate > 0 ? `Gelirimin ${percentAccusative(r.savingRate)} cebimde kaldı` : null,
      r.topCategories[0] ? `En çok harcadığım: ${categoryById(r.topCategories[0].category).label}` : null,
      r.noSpendDays > 0 ? `${r.noSpendDays} gün hiç harcama yapmadım` : null,
    ].filter(Boolean);
    await Share.share({ message: lines.join('\n') }).catch(() => undefined);
  };

  return (
    <View style={styles.root}>
      <Gradient from={page.from} to={Colors.background} angle="down" />
      <Glow color={page.tint} x="80%" y="12%" r="75%" opacity={0.32} />
      <Glow color={page.tint} x="0%" y="100%" r="60%" opacity={0.1} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <View style={styles.progress}>
            {pages.map((pg, i) => (
              <View key={pg.key} style={[styles.seg, { backgroundColor: i <= p ? Colors.text : alpha(Colors.text, 0.22) }]} />
            ))}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => router.back()} hitSlop={12} style={styles.close}>
            <LineIcon d={IconPaths.kapat} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
        </View>

        <View style={{ flex: 1 }}>
          <Animated.View key={page.key} entering={reduced ? undefined : FadeIn.duration(350)} style={styles.page}>
            {page.body}
          </Animated.View>
          {!last && (
            <View style={StyleSheet.absoluteFill}>
              <View style={{ flex: 1, flexDirection: 'row' }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Önceki sayfa" onPress={prev} style={{ flex: 1 }} />
                <Pressable accessibilityRole="button" accessibilityLabel="Sonraki sayfa" onPress={next} style={{ flex: 2 }} />
              </View>
            </View>
          )}
        </View>

        <View style={styles.bottom}>
          {last ? (
            <Rise i={4} style={{ gap: 8 }}>
              <Button title="Paylaş" onPress={share} />
              <Button kind="ghost" title="Kapat" onPress={() => router.back()} />
            </Rise>
          ) : (
            <AppText style={styles.hint}>{p === 0 ? 'Devam etmek için dokun' : `${p + 1} / ${pages.length}`}</AppText>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

function buildPages(r: YearReview, f: { tl: (k: number) => string; label: (c: string) => string; hidden: boolean }): Page[] {
  const { tl, label } = f;
  const big = (k: number) => tl(Math.round(k / 100) * 100);
  const pages: Page[] = [];
  const done = r.months.filter((m) => m.kurus > 0 || m.month <= localDate().slice(0, 7)).length || 1;

  pages.push({
    key: 'giris',
    tint: Gold.mid,
    from: '#2B2112',
    body: (
      <>
        <Rise i={0}>
          <AppText style={styles.kicker}>AKÇE’DE BİR YIL</AppText>
        </Rise>
        <Rise i={1}>
          <AppText style={styles.year}>{r.year}</AppText>
        </Rise>
        <Rise i={2}>
          <AppText style={styles.lead}>
            {`${r.txCount} kayıt, ${r.activeDays} farklı gün. Paranın bu yıl nereden gelip nereye gittiğine birlikte bakalım.`}
          </AppText>
        </Rise>
      </>
    ),
  });

  if (r.incomeKurus > 0) {
    pages.push({
      key: 'gelir',
      tint: Colors.income,
      from: '#0E2A1F',
      body: (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>BU YIL KAZANDIN</AppText>
          </Rise>
          <Rise i={1}>
            <CountUp value={r.incomeKurus} format={big} animate={!f.hidden} duration={1400} style={[styles.huge, { color: Colors.income }]} adjustsFontSizeToFit numberOfLines={1} />
          </Rise>
          <Rise i={2}>
            <AppText style={styles.lead}>{`Ayda ortalama ${big(r.incomeKurus / done)}. Emeğinin karşılığı.`}</AppText>
          </Rise>
        </>
      ),
    });
  }

  pages.push({
    key: 'gider',
    tint: Colors.expense,
    from: '#2A1416',
    body: (
      <>
        <Rise i={0}>
          <AppText style={styles.kicker}>VE HARCADIN</AppText>
        </Rise>
        <Rise i={1}>
          <CountUp value={r.spentKurus} format={big} animate={!f.hidden} duration={1400} style={styles.huge} adjustsFontSizeToFit numberOfLines={1} />
        </Rise>
        <Rise i={2}>
          <AppText style={styles.lead}>{`Günde ortalama ${tl(r.perDayKurus)}.`}</AppText>
        </Rise>
        {r.noSpendDays > 0 && (
          <Rise i={3} style={styles.fact}>
            <AppText style={styles.factBig}>{r.noSpendDays}</AppText>
            <AppText style={styles.factText}>gün hiç harcama yapmadın. Bu da bir başarı.</AppText>
          </Rise>
        )}
      </>
    ),
  });

  if (r.savingRate !== null) {
    const ok = r.savedKurus > 0;
    pages.push({
      key: 'birikim',
      tint: ok ? Colors.info : Colors.warning,
      from: ok ? '#13213A' : '#2A2412',
      body: ok ? (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>CEBİNDE KALAN</AppText>
          </Rise>
          <Rise i={1} style={{ alignSelf: 'flex-start' }}>
            <Donut
              size={200}
              thickness={18}
              slices={[
                { key: 'kalan', value: r.savedKurus, color: Colors.info },
                { key: 'giden', value: r.spentKurus, color: alpha(Colors.text, 0.12) },
              ]}>
              <AppText style={styles.ringBig}>%{r.savingRate}</AppText>
            </Donut>
          </Rise>
          <Rise i={2}>
            <AppText style={styles.lead}>{`Kazandığının ${percentAccusative(r.savingRate)} cebinde kaldı: ${big(r.savedKurus)}. ${r.savingRate >= 20 ? 'Çoğu insanın hedefinin üstünde.' : 'Her biriken lira, gelecek yıl için bir adım.'}`}</AppText>
          </Rise>
        </>
      ) : (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>DENGE</AppText>
          </Rise>
          <Rise i={1}>
            <AppText style={[styles.huge, { color: Colors.warning }]} adjustsFontSizeToFit numberOfLines={1}>
              {big(-r.savedKurus)}
            </AppText>
          </Rise>
          <Rise i={2}>
            <AppText style={styles.lead}>Bu yıl gider, gelirden bu kadar fazla. Yeni yıl için bir aylık bütçe kurmak işini kolaylaştırır.</AppText>
          </Rise>
        </>
      ),
    });
  }

  if (r.topCategories.length > 0) {
    const first = r.topCategories[0];
    const max = first.kurus;
    pages.push({
      key: 'kategori',
      tint: categoryColor(first.category),
      from: '#221A33',
      body: (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>EN BÜYÜK KALEM</AppText>
          </Rise>
          <Rise i={1}>
            <AppText style={[styles.title, { color: categoryColor(first.category) }]} adjustsFontSizeToFit numberOfLines={1}>
              {label(first.category)}
            </AppText>
          </Rise>
          <Rise i={2}>
            <AppText style={styles.lead}>{`${big(first.kurus)}, giderinin ${percentAccusative(Math.round(first.share * 100))}.`}</AppText>
          </Rise>
          <View style={{ gap: 14, marginTop: 18 }}>
            {r.topCategories.map((c, i) => (
              <Rise key={c.category} i={3 + i} style={{ gap: 6 }}>
                <View style={styles.rankRow}>
                  <AppText style={styles.rank}>{i + 1}</AppText>
                  <AppText style={styles.rankName} numberOfLines={1}>
                    {label(c.category)}
                  </AppText>
                  <AppText style={styles.rankAmount}>{big(c.kurus)}</AppText>
                </View>
                <View style={styles.track}>
                  <View style={{ width: `${(c.kurus / max) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: categoryColor(c.category) }} />
                </View>
              </Rise>
            ))}
          </View>
        </>
      ),
    });
  }

  if (r.priciestMonth) {
    const hi = Number(r.priciestMonth.slice(5)) - 1;
    const maxKurus = r.months[hi].kurus;
    pages.push({
      key: 'aylar',
      tint: Gold.mid,
      from: '#2A2010',
      body: (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>AY AY</AppText>
          </Rise>
          <Rise i={1}>
            <AppText style={styles.title}>{`En pahalı ay ${monthName(r.priciestMonth)}`}</AppText>
          </Rise>
          <Rise i={2}>
            <AppText style={styles.lead}>
              {`${big(maxKurus)} harcadın.${r.thriftiestMonth ? ` En tutumlu ay ${monthName(r.thriftiestMonth)} oldu: ${big(r.months[Number(r.thriftiestMonth.slice(5)) - 1].kurus)}.` : ''}`}
            </AppText>
          </Rise>
          <Rise i={3} style={{ marginTop: 28 }}>
            <Bars values={r.months.map((m) => m.kurus)} labels={SHORT} highlight={hi} height={170} color={Gold.light} />
          </Rise>
        </>
      ),
    });
  }

  if (r.favoritePlace || r.biggest) {
    pages.push({
      key: 'aliskanlik',
      tint: '#4DD0E1',
      from: '#0F2A2E',
      body: (
        <>
          <Rise i={0}>
            <AppText style={styles.kicker}>ALIŞKANLIKLARIN</AppText>
          </Rise>
          {r.favoritePlace && (
            <Rise i={1} style={styles.block}>
              <AppText style={styles.blockLabel}>En sık uğradığın yer</AppText>
              <AppText style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
                {r.favoritePlace.name}
              </AppText>
              <AppText style={styles.lead}>{`${r.favoritePlace.count} kez, toplam ${big(r.favoritePlace.kurus)}`}</AppText>
            </Rise>
          )}
          {r.biggest && (
            <Rise i={2} style={styles.block}>
              <AppText style={styles.blockLabel}>Yılın en büyük harcaması</AppText>
              <AppText style={styles.title} numberOfLines={2} adjustsFontSizeToFit>
                {r.biggest.note || label(r.biggest.category)}
              </AppText>
              <AppText style={styles.lead}>{`${tl(r.biggest.kurus)} · ${longDate(r.biggest.date)}`}</AppText>
            </Rise>
          )}
        </>
      ),
    });
  }

  const change = r.worthEndKurus - r.worthStartKurus;
  pages.push({
    key: 'kapanis',
    tint: Gold.light,
    from: '#3A2A10',
    body: (
      <>
        <Rise i={0}>
          <AppText style={styles.kicker}>{`${r.year} KAPANIŞI`}</AppText>
        </Rise>
        <Rise i={1}>
          <AppText style={styles.lead}>Net durumun</AppText>
        </Rise>
        <Rise i={2}>
          <CountUp value={r.worthEndKurus} format={big} animate={!f.hidden} duration={1600} style={[styles.huge, { color: Gold.light }]} adjustsFontSizeToFit numberOfLines={1} />
        </Rise>
        {change !== 0 && (
          <Rise i={3} style={[styles.pill, { backgroundColor: alpha(change > 0 ? Colors.income : Colors.expense, 0.16) }]}>
            <LineIcon d={change > 0 ? IconPaths.artis : IconPaths.azalis} size={15} color={change > 0 ? Colors.income : Colors.expense} strokeWidth={2.2} />
            <AppText style={[styles.pillText, { color: change > 0 ? Colors.income : Colors.expense }]}>{`${change > 0 ? '+' : '−'}${big(Math.abs(change))} yıl başına göre`}</AppText>
          </Rise>
        )}
        <Rise i={4}>
          <AppText style={[styles.lead, { marginTop: 24 }]}>{`${r.year + 1}’de de yanındayım. Her kayıt, bir sonraki özeti daha doğru yapar.`}</AppText>
        </Rise>
      </>
    ),
  });

  return pages;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 10 },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 3, borderRadius: 2 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  page: { flex: 1, paddingHorizontal: 28, justifyContent: 'center', gap: 10 },
  bottom: { paddingHorizontal: 24, paddingBottom: 16, minHeight: 64, justifyContent: 'center' },
  hint: { textAlign: 'center', fontSize: 13, color: alpha(Colors.text, 0.55), fontFamily: Fonts.semibold },
  kicker: { fontFamily: Fonts.extrabold, fontSize: 13, letterSpacing: 2.2, color: alpha(Colors.text, 0.7) },
  year: { fontFamily: Fonts.extrabold, fontSize: 112, lineHeight: 120, letterSpacing: -4, color: Gold.light },
  huge: { fontFamily: Fonts.extrabold, fontSize: 54, lineHeight: 64, letterSpacing: -1.5, color: Colors.text, fontVariant: ['tabular-nums'] },
  title: { fontFamily: Fonts.extrabold, fontSize: 38, lineHeight: 46, letterSpacing: -0.8, color: Colors.text },
  lead: { fontFamily: Fonts.medium, fontSize: 19, lineHeight: 28, color: alpha(Colors.text, 0.86) },
  fact: { marginTop: 28, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 18, backgroundColor: alpha(Colors.text, 0.06) },
  factBig: { fontFamily: Fonts.extrabold, fontSize: 36, color: Gold.light },
  factText: { flex: 1, fontSize: 15, lineHeight: 21, color: alpha(Colors.text, 0.86) },
  ringBig: { fontFamily: Fonts.extrabold, fontSize: 44, color: Colors.text },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank: { width: 18, fontFamily: Fonts.extrabold, fontSize: 15, color: alpha(Colors.text, 0.5) },
  rankName: { flex: 1, fontFamily: Fonts.semibold, fontSize: 16 },
  rankAmount: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, marginLeft: 28, backgroundColor: alpha(Colors.text, 0.08), overflow: 'hidden' },
  block: { gap: 4, marginTop: 22 },
  blockLabel: { fontSize: 14, color: alpha(Colors.text, 0.6), fontFamily: Fonts.semibold },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, height: 32, borderRadius: 16 },
  pillText: { fontFamily: Fonts.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
});
