import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Button, Toggle } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAppState } from '@/state/app-state';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'sil'];

export default function Kilit() {
  const { setPin } = useAppState();
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(true);

  const confirming = first !== null;
  const done = confirming && pin.length === 4 && pin === first;

  const press = (k: string) => {
    if (k === 'sil') return setPinInput(pin.slice(0, -1));
    if (pin.length >= 4) return;
    const p = pin + k;
    setError('');
    setPinInput(p);
    if (p.length < 4) return;
    if (!confirming) {
      setFirst(p);
      setPinInput('');
    } else if (p !== first) {
      setError('PIN\'ler eşleşmedi. Yeniden belirle.');
      setFirst(null);
      setPinInput('');
    }
  };

  const hint = error || (done ? 'PIN hazır. Devam ile onayla.' : confirming ? 'PIN\'i tekrar gir' : 'PIN belirle');

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.progress}>
        <View style={[styles.bar, styles.barOn]} />
        <View style={styles.bar} />
        <AppText style={styles.step}>Adım 1 / 2</AppText>
      </View>

      <View style={styles.intro}>
        <Image source={require('@/assets/images/illustrations/07-kilit.png')} style={styles.image} contentFit="contain" />
        <AppText variant="heading" accessibilityRole="header" style={styles.center}>Uygulama kilidini kur</AppText>
        <AppText variant="secondary" style={[styles.center, styles.introText]}>
          Verilerin yalnızca bu cihazda, şifreli saklanır. {'Akçe\'yi 4 haneli PIN ya da parmak izinle açarsın.'}
        </AppText>
      </View>

      <View style={styles.dots} accessibilityLabel={`${pin.length} / 4 hane girildi`}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, (done || i < pin.length) && styles.dotOn]} />
        ))}
      </View>
      <AppText style={[styles.hint, error ? { color: Colors.expense } : null]} accessibilityLiveRegion="polite">{hint}</AppText>

      <View style={styles.pad}>
        {KEYS.map((k, i) =>
          k === '' ? (
            <View key={i} style={styles.key} />
          ) : (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={k === 'sil' ? 'Sil' : k}
              onPress={() => press(k)}
              disabled={done && k !== 'sil'}
              style={({ pressed }) => [styles.key, k !== 'sil' && styles.keyFill, pressed && { opacity: 0.6 }]}>
              <AppText style={k === 'sil' ? styles.del : styles.digit}>{k === 'sil' ? '⌫' : k}</AppText>
            </Pressable>
          ),
        )}
      </View>

      <View style={styles.spacer} />

      <View style={styles.bio}>
        <View style={{ flex: 1 }}>
          <AppText style={styles.bioTitle}>Parmak iziyle aç</AppText>
          <AppText style={styles.bioSub}>PIN yedek olarak kalır</AppText>
        </View>
        <Toggle value={bio} onChange={setBio} label="Parmak iziyle aç" />
      </View>

      <Button
        title="Devam"
        disabled={!done}
        onPress={() => {
          setPin(pin, bio);
          router.replace('/ilk-hesap');
        }}
        style={{ marginTop: 14 }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 20, paddingBottom: 16 },
  progress: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bar: { width: 24, height: 4, borderRadius: 2, backgroundColor: Colors.line },
  barOn: { backgroundColor: Colors.accent },
  step: { marginLeft: 'auto', fontFamily: Fonts.semibold, fontSize: 13, color: Colors.textSecondary },
  intro: { alignItems: 'center', gap: 8 },
  image: { width: 104, height: 104 },
  center: { textAlign: 'center' },
  introText: { maxWidth: 310 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 22 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: Colors.line },
  dotOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  hint: { textAlign: 'center', marginTop: 10, minHeight: 20, fontSize: 13, color: Colors.textSecondary, fontFamily: Fonts.medium },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 12, paddingHorizontal: 18 },
  key: { width: '30%', height: 56, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center' },
  keyFill: { backgroundColor: Colors.surface1 },
  digit: { fontFamily: Fonts.semibold, fontSize: 24, color: Colors.text },
  del: { fontSize: 22, color: Colors.textSecondary },
  spacer: { flex: 1, minHeight: 12 },
  bio: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line },
  bioTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  bioSub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
});
