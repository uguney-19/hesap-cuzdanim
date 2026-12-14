import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Toggle } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAppState } from '@/state/app-state';

export default function AyarlarScreen() {
  return (
    <RequireUnlocked>
      <Settings />
    </RequireUnlocked>
  );
}

/**
 * Ayarlar (tasarım 15). Yalnızca çalışan ayarlar var; bildirimler, dışa aktarma ve yedek
 * kendi dilimleriyle gelecek.
 */
function Settings() {
  const { settings, setHideAmounts, biometric, biometricSupported, setBiometricEnabled } = useAppState();
  const [bioError, setBioError] = useState('');

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <AppText variant="heading" accessibilityRole="header">
          Ayarlar
        </AppText>

        <Section label="GÜVENLİK">
          <NavRow title="PIN'i değiştir" sub="4 haneli uygulama kilidi" onPress={() => router.push('/pin-degistir')} />
          {biometricSupported && (
            <ToggleRow
              title="Parmak iziyle aç"
              sub={bioError || 'PIN yedek olarak kalır'}
              subError={!!bioError}
              value={biometric}
              onChange={async (v) => {
                setBioError('');
                if (!(await setBiometricEnabled(v))) setBioError('Doğrulama yapılamadı; ayar değişmedi.');
              }}
            />
          )}
          <ToggleRow
            title="Tutarları gizle"
            sub="Bakiyeler ve tutarlar ••• görünür. Ana sayfadaki göz simgesiyle de açılıp kapanır."
            value={settings.hideAmounts}
            onChange={setHideAmounts}
            last
          />
        </Section>

        <Section label="VERİLER">
          <NavRow
            title="Tüm verilerimi sil"
            sub="Hesaplar, işlemler, bütçe ve PIN silinir. Geri alınamaz."
            danger
            last
            onPress={() => router.push('/verileri-sil')}
          />
        </Section>

        <View style={styles.footer}>
          <AppText style={styles.footerText}>Verilerin yalnızca bu cihazda, şifreli saklanır. Banka şifren hiçbir zaman istenmez.</AppText>
          <AppText style={styles.footerText}>Akçe · Sürüm {Constants.expoConfig?.version ?? '—'}</AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label" style={{ paddingLeft: 4 }}>
        {label}
      </AppText>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

function NavRow({
  title,
  sub,
  onPress,
  danger,
  last,
}: {
  title: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { opacity: 0.6 }]}>
      <View style={styles.rowText}>
        <AppText style={[styles.title, danger && { color: Colors.expense }]}>{title}</AppText>
        {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
      </View>
      <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} />
    </Pressable>
  );
}

function ToggleRow(props: {
  title: string;
  sub?: string;
  subError?: boolean;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const { title, sub, subError, value, onChange, last } = props;
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <View style={styles.rowText}>
        <AppText style={styles.title}>{title}</AppText>
        {sub ? <AppText style={[styles.sub, subError && { color: Colors.expense }]}>{sub}</AppText> : null}
      </View>
      <Toggle value={value} onChange={onChange} label={title} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 18, paddingBottom: 40 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 16 },
  row: { minHeight: 60, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.surface2 },
  rowText: { flex: 1, gap: 2 },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  sub: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  footer: { alignItems: 'center', gap: 6, paddingTop: 4 },
  footerText: { fontSize: 12, lineHeight: 18, color: Colors.textSecondary, textAlign: 'center', maxWidth: 300 },
});
