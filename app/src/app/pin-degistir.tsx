import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { PIN_LENGTH, PinDots, PinPad } from '@/components/pin-pad';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { useAppState } from '@/state/app-state';
import { lockedUntil as readLockedUntil } from '@/storage/pin';

export default function PinDegistirScreen() {
  return (
    <RequireUnlocked>
      <ChangePin />
    </RequireUnlocked>
  );
}

type Step = 'current' | 'new' | 'repeat' | 'done';

const TITLES: Record<Step, string> = {
  current: "Mevcut PIN'i gir",
  new: 'Yeni PIN belirle',
  repeat: "Yeni PIN'i tekrar gir",
  done: 'PIN değişti',
};

/** Önce mevcut PIN (yanlış deneme sayacı kilit ekranıyla ortak), sonra yeni PIN iki kez. */
function ChangePin() {
  const { checkPin, changePin } = useAppState();
  const [step, setStep] = useState<Step>('current');
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState('');
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  const waiting = until > now;

  useEffect(() => {
    readLockedUntil().then(setUntil);
  }, []);

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const press = async (d: string) => {
    if (busy || waiting || step === 'done' || pin.length >= PIN_LENGTH) return;
    const p = pin + d;
    setError('');
    setPin(p);
    if (p.length < PIN_LENGTH) return;

    if (step === 'current') {
      setBusy(true);
      const r = await checkPin(p);
      setBusy(false);
      setPin('');
      if (r.ok) return setStep('new');
      setNow(Date.now());
      setUntil(r.lockedUntil);
      setError(r.lockedUntil ? 'Çok fazla yanlış deneme.' : `Yanlış PIN. ${r.attemptsLeft} deneme hakkın kaldı.`);
    } else if (step === 'new') {
      setFirst(p);
      setPin('');
      setStep('repeat');
    } else if (p !== first) {
      setError("PIN'ler eşleşmedi. Yeni PIN'i baştan belirle.");
      setFirst('');
      setPin('');
      setStep('new');
    } else {
      setBusy(true);
      await changePin(p);
      setBusy(false);
      setStep('done');
    }
  };

  const hint = waiting ? `Çok fazla yanlış deneme. ${Math.ceil((until - now) / 1000)} sn sonra yeniden dene.` : error;

  return (
    <SafeAreaView style={styles.root}>
      <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
        <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
      </Pressable>
      <AppText variant="heading" accessibilityRole="header">
        {TITLES[step]}
      </AppText>
      <AppText variant="secondary">{step === 'done' ? "Bir dahaki açılışta yeni PIN'i kullan." : 'Parmak izi ayarın aynen kalır.'}</AppText>

      <View style={{ marginTop: 36 }}>
        <PinDots filled={step === 'done' ? PIN_LENGTH : pin.length} all={step === 'done'} />
      </View>
      <AppText style={[styles.hint, (error || waiting) && { color: Colors.expense }]} accessibilityLiveRegion="polite">
        {hint}
      </AppText>

      <View style={styles.spacer} />
      {step === 'done' ? (
        <Button title="Tamam" onPress={() => router.back()} />
      ) : (
        <PinPad onDigit={press} onDelete={() => setPin(pin.slice(0, -1))} disabled={waiting || busy} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 20, paddingBottom: 24, gap: 6 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  hint: { textAlign: 'center', marginTop: 12, minHeight: 20, fontSize: 13, color: Colors.textSecondary, fontFamily: Fonts.medium },
  spacer: { flex: 1 },
});
