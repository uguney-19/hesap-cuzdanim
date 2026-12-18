import { Image } from 'expo-image';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { goAfterUnlock } from '@/components/guards';
import { LineIcon } from '@/components/line-icon';
import { PIN_LENGTH, PinDots, PinPad } from '@/components/pin-pad';
import { AppText } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { useAppState } from '@/state/app-state';
import { lockedUntil as readLockedUntil } from '@/storage/pin';

/** Kendiliğinden parmak izi sorulan son kilit; ekran yeniden çizilse ya da yeniden açılsa da ikinci kez sorulmaz. */
let autoPromptedFor = -1;

const FINGERPRINT =
  'M6.5 6.5A7.5 7.5 0 0 1 19.5 11v1M4.5 10.5a7.5 7.5 0 0 1 1-2.5M8 18.5a12 12 0 0 0 1-6.5 3 3 0 0 1 6 0c0 2.5-.3 4.8-1.2 7M12 12c0 3-.6 5.6-1.8 8M17.8 15.5c-.2 1.5-.6 2.9-1.1 4.2M5 14.5c.6 0 1-.5 1-1.5';

export default function KilitAc() {
  const { status, biometric, lockId, unlockWithPin, unlockWithBiometric } = useAppState();
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('PIN gir');
  const [isError, setIsError] = useState(false);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  const waiting = until > now;
  const secondsLeft = Math.ceil((until - now) / 1000);

  // Açılışta bekleme süresi devam ediyorsa göster; biyometri açıksa hemen sor.
  const tryBiometric = useCallback(async () => {
    if (await unlockWithBiometric()) goAfterUnlock();
  }, [unlockWithBiometric]);

  useEffect(() => {
    readLockedUntil().then(setUntil);
  }, []);

  useEffect(() => {
    if (!biometric || autoPromptedFor === lockId) return;
    autoPromptedFor = lockId;
    tryBiometric();
  }, [biometric, lockId, tryBiometric]);

  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  if (status === 'unlocked') return <Redirect href="/ana-sayfa" />;
  if (status !== 'locked') return <Redirect href="/" />;

  const press = async (d: string) => {
    if (busy || waiting || pin.length >= PIN_LENGTH) return;
    const p = pin + d;
    setPin(p);
    if (p.length < PIN_LENGTH) return;
    setBusy(true);
    const r = await unlockWithPin(p);
    setBusy(false);
    if (r.ok) return goAfterUnlock();
    setPin('');
    setIsError(true);
    setNow(Date.now());
    setUntil(r.lockedUntil);
    setMessage(r.lockedUntil ? 'Çok fazla yanlış deneme.' : `Yanlış PIN. ${r.attemptsLeft} deneme hakkın kaldı.`);
  };

  const hint = waiting ? `Çok fazla yanlış deneme. ${secondsLeft} sn sonra yeniden dene.` : message;

  return (
    <SafeAreaView style={styles.root}>
      <Glow x="50%" y="12%" r="70%" opacity={0.2} />
      <View style={styles.intro}>
        <Image source={require('@/assets/images/illustrations/07-kilit.png')} style={styles.image} contentFit="contain" />
        <AppText variant="heading" accessibilityRole="header">Akçe kilitli</AppText>
      </View>

      <View style={{ marginTop: 28 }}>
        <PinDots filled={pin.length} />
      </View>
      <AppText style={[styles.hint, isError && { color: Colors.expense }]} accessibilityLiveRegion="polite">{hint}</AppText>

      <View style={styles.spacer} />

      <PinPad
        onDigit={press}
        onDelete={() => setPin(pin.slice(0, -1))}
        disabled={waiting || busy}
        extra={
          biometric ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Parmak iziyle aç" onPress={tryBiometric} style={styles.bioKey}>
              <LineIcon d={FINGERPRINT} size={28} color={Colors.accent} strokeWidth={1.6} />
            </Pressable>
          ) : null
        }
      />
      <Pressable accessibilityRole="button" onPress={() => router.push('/verileri-sil')} style={styles.forgot} hitSlop={6}>
        <AppText style={styles.forgotText}>{"PIN'imi unuttum"}</AppText>
      </Pressable>
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background, paddingHorizontal: 20, paddingBottom: 24 },
  intro: { alignItems: 'center', gap: 10, marginTop: 48 },
  image: { width: 120, height: 120 },
  hint: { textAlign: 'center', marginTop: 12, minHeight: 20, fontSize: 13, color: Colors.textSecondary, fontFamily: Fonts.medium },
  spacer: { flex: 1 },
  forgot: { alignSelf: 'center', minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', marginTop: 8 },
  forgotText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  bioKey: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
});
