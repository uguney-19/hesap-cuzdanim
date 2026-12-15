import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackupDate, PasswordField } from '@/components/backup-parts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { shareBackup } from '@/backup/io';
import { backupFileName, encryptBackup, passwordProblem } from '@/lib/backup';
import { localDate } from '@/lib/ledger';
import { useAppState } from '@/state/app-state';

export default function YedekAlScreen() {
  return (
    <RequireUnlocked>
      <YedekAl />
    </RequireUnlocked>
  );
}

type Phase = { kind: 'form' } | { kind: 'working'; progress: number } | { kind: 'done'; name: string; text: string };

/**
 * Şifreli yedek: bütün veriler tek dosyada, kullanıcının belirlediği parolayla (scrypt + AES-256-GCM).
 * Dosya paylaşım sayfasıyla Drive'a, Dosyalar'a ya da e-postaya gider; Akçe hiçbir sunucuya göndermez.
 */
function YedekAl() {
  const { backupPayload, markBackedUp, lastBackupAt, allowLeave } = useAppState();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [phase, setPhase] = useState<Phase>({ kind: 'form' });
  const [error, setError] = useState('');

  const problem = pw ? passwordProblem(pw) : null;
  const mismatch = pw2.length > 0 && pw2 !== pw;
  const canCreate = phase.kind === 'form' && !!pw && !problem && pw === pw2;

  const share = async (name: string, text: string) => {
    try {
      allowLeave();
      await shareBackup(name, text);
      await markBackedUp(new Date().toISOString());
    } catch (e) {
      setError(`Paylaşılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const create = async () => {
    if (!canCreate) return;
    setError('');
    setPhase({ kind: 'working', progress: 0 });
    try {
      const payload = await backupPayload();
      const text = await encryptBackup(
        payload,
        pw,
        (n) => Crypto.getRandomBytes(n),
        (p) => setPhase({ kind: 'working', progress: p }),
      );
      const name = backupFileName(localDate());
      setPw('');
      setPw2('');
      setPhase({ kind: 'done', name, text });
      await share(name, text);
    } catch (e) {
      setPhase({ kind: 'form' });
      setError(`Yedek oluşturulamadı: ${e instanceof Error ? e.message : String(e)}`);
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
            Şifreli yedek
          </AppText>

          {phase.kind === 'done' ? (
            <>
              <View style={styles.box}>
                <AppText style={styles.boxTitle}>Yedek hazır</AppText>
                <AppText style={styles.file}>{phase.name}</AppText>
                <AppText
                  style={
                    styles.boxText
                  }>{`Paylaşım ekranından Drive'a, Dosyalar'a ya da kendine e-postayla kaydet. Telefon kaybolursa ya da değişirse bu dosya ve parolanla verilerini geri yüklersin.`}</AppText>
              </View>
              {error ? <AppText style={styles.error}>{error}</AppText> : null}
              <View style={{ flex: 1, minHeight: 24 }} />
              <Button title="Tekrar paylaş" kind="outline" onPress={() => share(phase.name, phase.text)} />
              <Button title="Tamam" onPress={() => router.back()} />
            </>
          ) : (
            <>
              <AppText variant="secondary">
                Hesapların, işlemlerin, bütçen ve ayarların tek bir dosyaya, belirlediğin parolayla şifrelenerek yazılır. Dosya yalnızca
                senin seçtiğin yere gider.
              </AppText>
              {lastBackupAt ? <BackupDate label="Son yedek" iso={lastBackupAt} /> : null}

              <View style={styles.warn}>
                <AppText style={styles.boxTitle}>Parolayı unutma</AppText>
                <AppText
                  style={
                    styles.boxText
                  }>{`Parolayı unutursan yedek açılamaz; Akçe parolanı bilmez ve sıfırlayamaz. PIN'inden farklı, uzun bir parola seç (ör. birkaç kelime).`}</AppText>
              </View>

              <PasswordField label="YEDEK PAROLASI" value={pw} onChange={setPw} editable={phase.kind === 'form'} />
              {problem ? <AppText style={styles.hint}>{problem}</AppText> : null}
              <PasswordField label="PAROLA TEKRAR" value={pw2} onChange={setPw2} editable={phase.kind === 'form'} onSubmit={create} />
              {mismatch ? <AppText style={styles.error}>Parolalar aynı değil.</AppText> : null}
              {error ? <AppText style={styles.error}>{error}</AppText> : null}

              <View style={{ flex: 1, minHeight: 24 }} />
              <Button
                title={phase.kind === 'working' ? `Şifreleniyor… %${Math.round(phase.progress * 100)}` : 'Yedeği oluştur'}
                disabled={!canCreate}
                onPress={create}
              />
              <Button title="Vazgeç" kind="ghost" onPress={() => router.back()} />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, padding: 20, gap: 12 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  box: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 6, marginTop: 6 },
  warn: {
    padding: 16,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
    borderWidth: 1,
    borderColor: Colors.warning,
    gap: 6,
    marginTop: 6,
  },
  boxTitle: { fontFamily: Fonts.bold, fontSize: 15 },
  boxText: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  file: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  hint: { fontSize: 13, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
});
