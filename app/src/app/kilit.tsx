import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { PIN_LENGTH, PinDots, PinPad } from '@/components/pin-pad';
import { AppText, Button, Toggle } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { useAppState } from '@/state/app-state';
import { biometricAvailable } from '@/storage/biometric';

export default function Kilit() {
  const { status, completeSetup } = useAppState();
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPinInput] = useState('');
  const [error, setError] = useState('');
  const [bio, setBio] = useState(true);
  const [bioSupported, setBioSupported] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    biometricAvailable().then(setBioSupported);
  }, []);

  const confirming = first !== null;
  const done = confirming && pin.length === PIN_LENGTH && pin === first;

  const press = (k: string) => {
    if (pin.length >= PIN_LENGTH) return;
    const p = pin + k;
    setError('');
    setPinInput(p);
    if (p.length < PIN_LENGTH) return;
    if (!confirming) {
      setFirst(p);
      setPinInput('');
    } else if (p !== first) {
      setError('PIN\'ler eşleşmedi. Yeniden belirle.');
      setFirst(null);
      setPinInput('');
    }
  };

  if (status === 'locked') return <Redirect href="/kilit-ac" />;

  const hint = error || (done ? 'PIN hazır. Devam ile onayla.' : confirming ? 'PIN\'i tekrar gir' : 'PIN belirle');

  return (
    <SafeAreaView style={styles.root}>
      <Glow x="50%" y="12%" r="70%" opacity={0.2} />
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

      <View style={{ marginTop: 22 }}>
        <PinDots filled={pin.length} all={done} />
      </View>
      <AppText style={[styles.hint, error ? { color: Colors.expense } : null]} accessibilityLiveRegion="polite">{hint}</AppText>

      <View style={{ marginTop: 12 }}>
        <PinPad onDigit={press} onDelete={() => setPinInput(pin.slice(0, -1))} disabled={done} />
      </View>

      <View style={styles.spacer} />

      {bioSupported && (
      <View style={styles.bio}>
        <View style={{ flex: 1 }}>
          <AppText style={styles.bioTitle}>Parmak iziyle aç</AppText>
          <AppText style={styles.bioSub}>PIN yedek olarak kalır</AppText>
        </View>
        <Toggle value={bio} onChange={setBio} label="Parmak iziyle aç" />
      </View>
      )}

      <Button
        title="Devam"
        disabled={!done || saving}
        onPress={async () => {
          setSaving(true);
          await completeSetup(pin, bio && bioSupported);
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
  hint: { textAlign: 'center', marginTop: 10, minHeight: 20, fontSize: 13, color: Colors.textSecondary, fontFamily: Fonts.medium },
  spacer: { flex: 1, minHeight: 12 },
  bio: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line },
  bioTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  bioSub: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
});
