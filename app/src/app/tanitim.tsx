import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

const PAGES = [
  {
    image: require('@/assets/images/illustrations/02-kasa.png'),
    title: 'Tüm paran tek yerde',
    body: 'Banka hesapların, kartların ve nakdin tek ekranda. Net durumunu bir bakışta gör.',
  },
  {
    image: require('@/assets/images/illustrations/03-kartlar.png'),
    title: 'Kartların ve taksitlerin kontrolünde',
    body: 'Son ödeme günlerini ve kalan taksitlerini Akçe hatırlar. Sürpriz ekstre yok.',
  },
  {
    image: require('@/assets/images/illustrations/04-grafik.png'),
    title: 'Geleceğini planla',
    body: 'Bütçeni kur, harcamanı ay ay izle, önümüzdeki ödemeleri şimdiden gör.',
  },
];

export default function Tanitim() {
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));

  const next = () => {
    if (last) return router.replace('/kilit');
    scroller.current?.scrollTo({ x: width * (page + 1), animated: true });
    setPage(page + 1);
  };

  return (
    <SafeAreaView style={styles.root}>
      <Glow x="50%" y="25%" r="75%" opacity={0.18} />
      <View style={styles.header}>
        <AppText style={styles.brand}>Akçe</AppText>
        {!last && <Button kind="ghost" title="Atla" onPress={() => router.replace('/kilit')} style={styles.skip} />}
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.pager}>
        {PAGES.map((p) => (
          <View key={p.title} style={[styles.page, { width }]}>
            <View style={styles.art}>
              <Image source={p.image} style={styles.image} contentFit="contain" accessibilityIgnoresInvertColors />
            </View>
            <AppText variant="title" accessibilityRole="header">{p.title}</AppText>
            <AppText variant="secondary" style={styles.body}>{p.body}</AppText>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Tanıtım ${page + 1} / ${PAGES.length}`}>
          {PAGES.map((p, i) => (
            <View key={p.title} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
        <Button title={last ? 'Başla' : 'Devam'} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: { height: 52, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: Fonts.extrabold, fontSize: 15, letterSpacing: 0.3, color: Colors.accent },
  skip: { marginRight: -20 },
  pager: { flex: 1 },
  page: { flex: 1, paddingHorizontal: 24, paddingBottom: 8, gap: 12 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: 280, height: 280 },
  body: { fontSize: 16, lineHeight: 24 },
  footer: { paddingHorizontal: 24, paddingBottom: 16, paddingTop: 20, gap: 24 },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.line },
  dotOn: { width: 24, backgroundColor: Colors.accent },
});
