import {
  Manrope_300Light,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { WidgetSync } from '@/components/widget-sync';
import { Colors } from '@/constants/theme';
import { AppStateProvider, useAppState } from '@/state/app-state';
import { PremiumProvider } from '@/state/premium';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });
  return (
    <AppStateProvider>
      <PremiumProvider>
        <StatusBar style="light" />
        <WidgetSync />
        <Gate fontsReady={fontsLoaded || !!fontError} />
      </PremiumProvider>
    </AppStateProvider>
  );
}

/** Yazı tipi ve veritabanı hazır olana kadar açılış ekranı kalır. */
function Gate({ fontsReady }: { fontsReady: boolean }) {
  const { status, error } = useAppState();
  const ready = fontsReady && status !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  if (status === 'error') {
    return (
      <View style={styles.error}>
        <AppText variant="heading">Veriler açılamadı</AppText>
        <AppText variant="secondary">{error}</AppText>
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background }, animation: 'fade' }}>
      <Stack.Screen name="islem-ekle" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="islem/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="hesap-ekle" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="hesap/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="hesap-duzenle/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="duzenli/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="butce" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="raporlar" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="gercek-deger" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="maas-gunu" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="hedef-ekle" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="hedef/[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="ayarlar" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="premium" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="pin-degistir" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="verileri-sil" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="yedek-al" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="yedek-yukle" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="kategoriler" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="kategori-duzenle" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: Colors.background, padding: 24, justifyContent: 'center', gap: 12 },
});
