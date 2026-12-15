import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { backupDateText, PasswordField } from '@/components/backup-parts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { pickBackup } from '@/backup/io';
import { backupSummary, decryptBackup, readEnvelope, type BackupPayload } from '@/lib/backup';
import { requestPermission } from '@/notify/notify';
import { useAppState } from '@/state/app-state';

export default function YedekYukleScreen() {
  return (
    <RequireUnlocked>
      <YedekYukle />
    </RequireUnlocked>
  );
}

type Envelope = ReturnType<typeof readEnvelope>;
type Phase =
  | { kind: 'pick' }
  | { kind: 'password'; name: string; env: Envelope; progress: number | null }
  | { kind: 'confirm'; payload: BackupPayload }
  | { kind: 'restoring' }
  | { kind: 'done' };

/**
 * Yedekten geri yükleme: dosya seç → parola → özet ve onay → bu cihazdaki veriler yedektekiyle değişir.
 * Ayarlardan ve ilk kurulumdaki hesap ekranından ("Yedeğim var") açılır. PIN değişmez.
 */
function YedekYukle() {
  const { accounts, transactions, schemaVersion, restoreBackup, allowLeave } = useAppState();
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const hasData = accounts.length > 0 || transactions.length > 0;

  const pick = async () => {
    setError('');
    try {
      allowLeave();
      const f = await pickBackup();
      if (!f) return;
      setPhase({ kind: 'password', name: f.name, env: readEnvelope(f.text), progress: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const open = async () => {
    if (phase.kind !== 'password' || !pw || phase.progress !== null) return;
    setError('');
    const { env, name } = phase;
    setPhase({ kind: 'password', name, env, progress: 0 });
    try {
      const payload = await decryptBackup(env, pw, schemaVersion, (p) => setPhase({ kind: 'password', name, env, progress: p }));
      setPw('');
      setPhase({ kind: 'confirm', payload });
    } catch (e) {
      setPhase({ kind: 'password', name, env, progress: null });
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const restore = async () => {
    if (phase.kind !== 'confirm') return;
    const { payload } = phase;
    setError('');
    setPhase({ kind: 'restoring' });
    try {
      await restoreBackup(payload);
      setPhase({ kind: 'done' });
    } catch (e) {
      setPhase({ kind: 'confirm', payload });
      setError(`Geri yüklenemedi, veriler değişmedi: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const finish = async () => {
    allowLeave();
    await requestPermission().catch(() => {});
    if (router.canDismiss()) router.dismissAll();
    router.replace('/ana-sayfa');
  };

  const s = phase.kind === 'confirm' ? backupSummary(phase.payload) : null;

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {phase.kind !== 'done' && phase.kind !== 'restoring' && (
            <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
              <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
            </Pressable>
          )}
          <AppText variant="heading" accessibilityRole="header">
            Yedekten geri yükle
          </AppText>

          {phase.kind === 'pick' && (
            <>
              <AppText variant="secondary">{`Akçe'nin oluşturduğu .akce dosyasını seç. Sonra yedeği alırken belirlediğin parolayı soracağız.`}</AppText>
              {error ? <AppText style={styles.error}>{error}</AppText> : null}
              <View style={{ flex: 1, minHeight: 24 }} />
              <Button title="Yedek dosyasını seç" onPress={pick} />
              <Button title="Vazgeç" kind="ghost" onPress={() => router.back()} />
            </>
          )}

          {phase.kind === 'password' && (
            <>
              <View style={styles.box}>
                <AppText style={styles.file}>{phase.name}</AppText>
              </View>
              <PasswordField label="YEDEK PAROLASI" value={pw} onChange={setPw} editable={phase.progress === null} onSubmit={open} />
              {error ? <AppText style={styles.error}>{error}</AppText> : null}
              <View style={{ flex: 1, minHeight: 24 }} />
              <Button
                title={phase.progress !== null ? `Açılıyor… %${Math.round(phase.progress * 100)}` : 'Yedeği aç'}
                disabled={!pw || phase.progress !== null}
                onPress={open}
              />
              <Button
                title="Başka dosya seç"
                kind="ghost"
                onPress={() => {
                  setPw('');
                  setError('');
                  setPhase({ kind: 'pick' });
                }}
              />
            </>
          )}

          {phase.kind === 'confirm' && s !== null && (
            <>
              <View style={styles.box}>
                <AppText style={styles.boxTitle}>{backupDateText(s.createdAt)} tarihli yedek</AppText>
                <AppText style={styles.boxText}>
                  {[
                    `${s.accounts} hesap`,
                    `${s.transactions} işlem`,
                    s.budgets ? `${s.budgets} bütçe` : null,
                    s.recurring ? `${s.recurring} düzenli işlem` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </AppText>
              </View>
              {hasData ? (
                <View style={styles.warn}>
                  <AppText style={styles.boxTitle}>Bu cihazdaki veriler değişecek</AppText>
                  <AppText style={styles.boxText}>
                    {`Şu anki ${accounts.length} hesap ve ${transactions.length} işlem silinir, yerine yedektekiler gelir. PIN'in değişmez.`}
                  </AppText>
                </View>
              ) : null}
              {error ? <AppText style={styles.error}>{error}</AppText> : null}
              <View style={{ flex: 1, minHeight: 24 }} />
              <Button title="Geri yükle" onPress={restore} />
              <Button title="Vazgeç" kind="ghost" onPress={() => router.back()} />
            </>
          )}

          {phase.kind === 'restoring' && <AppText variant="secondary">Geri yükleniyor…</AppText>}

          {phase.kind === 'done' && (
            <>
              <View style={styles.box}>
                <AppText style={styles.boxTitle}>Verilerin geri yüklendi</AppText>
                <AppText style={styles.boxText}>
                  Hesapların, işlemlerin, bütçen ve ayarların yedekteki hâliyle geri geldi. Hatırlatmalar yeniden kuruldu.
                </AppText>
              </View>
              <View style={{ flex: 1, minHeight: 24 }} />
              <Button title="Ana sayfaya git" onPress={finish} />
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
  warn: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.expense, gap: 6 },
  boxTitle: { fontFamily: Fonts.bold, fontSize: 15 },
  boxText: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  file: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  error: { fontSize: 13, color: Colors.expense },
});
