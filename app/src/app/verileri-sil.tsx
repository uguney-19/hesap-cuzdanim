import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAppState } from '@/state/app-state';

const WORD = 'SİL';
const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/**
 * Bütün verileri silip baştan başlama. Ayarlardan ve kilit ekranındaki "PIN'imi unuttum"dan açılır;
 * bu yüzden kilitliyken de çalışır. PIN kurtarmanın başka yolu yok (PIN'i bilmeyen biri verileri görmesin);
 * veritabanı anahtarı da silinir. Kazara dokunmaya karşı "SİL" yazmak gerekir.
 */
export default function VerileriSil() {
  const { status, wipeAll } = useAppState();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const forgot = status === 'locked';
  const ok = text.trim().toLocaleUpperCase('tr-TR') === WORD;

  const wipe = async () => {
    setBusy(true);
    try {
      await wipeAll();
      // Geri yığınında kilitli ekran kalmasın; tanıtıma temiz dönülür.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    } catch (e) {
      setBusy(false);
      setError(`Silinemedi: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
          <AppText variant="heading" accessibilityRole="header">
            {forgot ? "PIN'imi unuttum" : 'Tüm verilerimi sil'}
          </AppText>
          <AppText variant="secondary">
            {forgot
              ? "Güvenlik için PIN sıfırlanamaz: PIN'i bilmeyen biri verilerini görmesin diye tek yol, verileri silip baştan başlamak."
              : 'Uygulama ilk açıldığı hâle döner.'}
          </AppText>

          <View style={styles.box}>
            <AppText style={styles.boxTitle}>Silinecekler</AppText>
            <AppText style={styles.boxText}>Hesaplar, işlemler, taksitler, düzenli işlemler, bütçe, ayarlar ve PIN.</AppText>
            <AppText style={[styles.boxText, { color: Colors.expense, fontFamily: Fonts.semibold }]}>Bu işlem geri alınamaz.</AppText>
          </View>

          <AppText style={styles.label}>Onaylamak için {WORD} yaz</AppText>
          <TextInput
            value={text}
            onChangeText={setText}
            autoCapitalize="characters"
            autoCorrect={false}
            accessibilityLabel={`Onaylamak için ${WORD} yaz`}
            placeholder={WORD}
            placeholderTextColor={Colors.line}
            style={[styles.input, noWebOutline]}
          />
          {error ? <AppText style={styles.error}>{error}</AppText> : null}

          <View style={{ flex: 1, minHeight: 24 }} />
          <Button title="Verileri sil ve baştan başla" disabled={!ok || busy} onPress={wipe} style={{ backgroundColor: Colors.expense }} />
          <Button title="Vazgeç" kind="ghost" onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, padding: 20, gap: 12 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  box: {
    padding: 16,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
    borderWidth: 1,
    borderColor: Colors.expense,
    gap: 6,
    marginTop: 6,
  },
  boxTitle: { fontFamily: Fonts.bold, fontSize: 15 },
  boxText: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  label: { fontFamily: Fonts.semibold, fontSize: 14, marginTop: 8 },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: Radius.button,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.line,
    color: Colors.text,
    fontFamily: Fonts.bold,
    fontSize: 18,
    letterSpacing: 2,
  },
  error: { fontSize: 13, color: Colors.expense },
});
