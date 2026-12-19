import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppState as RNAppState, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { backupDateText } from '@/components/backup-parts';
import { RequireUnlocked } from '@/components/guards';
import { useCsvExport } from '@/hooks/use-csv-export';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Toggle } from '@/components/ui';
import { secureWindowAvailable } from '@/native/secure-window';
import { canPinWidget, pinWidget, widgetAvailable, widgetCount } from '@/native/widget';
import { fillAfterPin } from '@/components/widget-sync';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { CARD_HOUR, DAILY_HOUR } from '@/lib/reminders';
import { AUTO_LOCK_OPTIONS } from '@/storage/settings';
import { permission, requestPermission, type Permission } from '@/notify/notify';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

export default function AyarlarScreen() {
  return (
    <RequireUnlocked>
      <Settings />
    </RequireUnlocked>
  );
}

/**
 * Ayarlar (tasarım 15). Yalnızca çalışan ayarlar var.
 */
function Settings() {
  const { settings, setHideAmounts, updateSetting, biometric, biometricSupported, setBiometricEnabled, lastBackupAt, allowLeave } = useAppState();
  const premium = usePremium();
  const [bioError, setBioError] = useState('');
  const [widgetNote, setWidgetNote] = useState('');
  const widgetLocked = premium.canSell && !premium.isPremium;
  const addWidget = () => {
    if (widgetLocked) return router.push('/premium');
    setWidgetNote('');
    allowLeave();
    if (canPinWidget() && pinWidget()) {
      fillAfterPin();
      setWidgetNote(widgetCount() > 0 ? 'Bir tane daha eklemek için başlatıcının penceresini onayla.' : 'Başlatıcının penceresinde "Ekle"ye dokun.');
    } else {
      setWidgetNote('Ana ekranda boş bir yere uzun bas → Araçlar (Widget\'lar) → Akçe.');
    }
  };
  const { transactions } = useAppState();
  const exportCsv = useCsvExport();
  const [csvError, setCsvError] = useState('');
  const exportAll = async () => {
    setCsvError('');
    if (transactions.length === 0) return setCsvError('Aktarılacak işlem yok.');
    try {
      await exportCsv(transactions);
    } catch (e) {
      setCsvError(`Aktarılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const [perm, setPerm] = useState<{ status: Permission; canAskAgain: boolean } | null>(null);

  // İzin telefon ayarlarından değişmiş olabilir: ekrana her dönüşte yeniden bak.
  const refreshPerm = useCallback(() => {
    permission().then(setPerm);
  }, []);
  useEffect(() => {
    refreshPerm();
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && refreshPerm());
    return () => sub.remove();
  }, [refreshPerm]);

  const askPermission = async () => {
    allowLeave();
    if (perm?.canAskAgain) {
      await requestPermission();
      refreshPerm();
    } else {
      Linking.openSettings();
    }
  };
  const web = Platform.OS === 'web';

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <AppText variant="heading" accessibilityRole="header">
          Ayarlar
        </AppText>

        {premium.available && (
          <Section label="ABONELİK">
            <NavRow
              title="Akçe Premium"
              sub={
                premium.isPremium
                  ? 'Premium üyesin · aboneliği yönet'
                  : premium.status === 'beklemede'
                    ? 'Ödeme onay bekliyor'
                    : 'Son 12 ay, ana ekran aracı, yatırım kâr/zararı'
              }
              last
              onPress={() => router.push('/premium')}
            />
          </Section>
        )}

        <Section label="GÜVENLİK">
          <NavRow title="PIN'i değiştir" sub="4 haneli uygulama kilidi" onPress={() => router.push('/pin-degistir')} />
          <ChoiceRow
            title="Otomatik kilit"
            sub="Başka uygulamaya geçince bu süreden sonra kilitlenir. Dosya seçme ve paylaşım ekranlarında kilitlenmez."
            options={AUTO_LOCK_OPTIONS.map((m) => ({ value: m, label: m === 0 ? 'Hemen' : `${m} dk` }))}
            value={settings.autoLockMin}
            onChange={(m) => updateSetting('autoLockMin', m)}
          />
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
            last={!secureWindowAvailable}
          />
          {secureWindowAvailable && (
            <ToggleRow
              title="Ekran görüntüsünü engelle"
              sub="Akçe açıkken ekran görüntüsü ve ekran kaydı alınamaz; son uygulamalar listesinde içerik görünmez."
              value={settings.blockScreenshots}
              onChange={(v) => updateSetting('blockScreenshots', v)}
              last
            />
          )}
        </Section>

        <Section label="KATEGORİLER">
          <NavRow title="Kategorilerim" sub="Kendi kategorini ekle, adını ya da simgesini değiştir, gizle" last onPress={() => router.push('/kategoriler')} />
        </Section>

        <Section label="ANA SAYFA">
          <ToggleRow
            title="Kart borcunu net durumdan düş"
            sub={
              settings.netIncludesCards
                ? 'Net durum = varlıklar − kart borçları. Önerilen: kartla harcadığın para da senden çıkmış sayılır.'
                : 'Kapalı: ana sayfada "Eldeki para" (banka, nakit, altın) görünür; kart borcu ayrıca yazılır.'
            }
            value={settings.netIncludesCards}
            onChange={(v) => updateSetting('netIncludesCards', v)}
            last
          />
        </Section>

        {widgetAvailable && (
          <Section label="ANA EKRAN">
            <NavRow
              title={widgetLocked ? 'Ana ekran aracı · Premium' : 'Ana ekran aracını ekle'}
              sub={
                widgetNote ||
                (widgetLocked
                  ? 'Bu ayın harcaması, bütçende kalan ve sıradaki ödeme ana ekranında. Akçe Premium ile.'
                  : `Bu ayın harcaması, bütçende kalan, sıradaki ödeme ve tek dokunuşla işlem ekleme.${settings.hideAmounts ? ' Tutarları gizle açık: araçta ••• görünür.' : ''}`)
              }
              last
              onPress={addWidget}
            />
          </Section>
        )}

        <Section label="BİLDİRİMLER">
          {web ? (
            <InfoRow text="Web ön izlemesinde bildirim yok; telefonda çalışır." />
          ) : perm && perm.status !== 'granted' ? (
            <NavRow
              title="Bildirimlere izin ver"
              sub={perm.canAskAgain ? 'Hatırlatmalar için gerekli' : 'İzin kapalı. Telefon ayarlarından açabilirsin.'}
              onPress={askPermission}
            />
          ) : null}
          <ToggleRow
            title="Kart son ödeme"
            sub={`3 gün önce ve son gün, saat ${CARD_HOUR}:00`}
            value={settings.notifyPayments}
            onChange={(v) => updateSetting('notifyPayments', v)}
          />
          <ToggleRow
            title="Hesap kesimi"
            sub="Kesimden bir gün önce"
            value={settings.notifyStatement}
            onChange={(v) => updateSetting('notifyStatement', v)}
          />
          <ToggleRow
            title="Maaş günü"
            sub={`Maaş günü saat ${CARD_HOUR}:00; ayın planını yapmak için`}
            value={settings.notifyPayday}
            onChange={(v) => updateSetting('notifyPayday', v)}
          />
          <ToggleRow
            title="Bütçe uyarısı"
            sub="Kategori %80'e gelince ve aşınca"
            value={settings.notifyBudget}
            onChange={(v) => updateSetting('notifyBudget', v)}
          />
          <ToggleRow
            title="Günlük hatırlatma"
            sub={`Her akşam ${DAILY_HOUR}:00; o gün işlem eklediysen gelmez`}
            value={settings.notifyDaily}
            onChange={(v) => updateSetting('notifyDaily', v)}
            last
          />
        </Section>

        <Section label="VERİLER">
          <NavRow
            title="Şifreli yedek al"
            sub={lastBackupAt ? `Son yedek: ${backupDateText(lastBackupAt)}` : 'Henüz yedek yok. Telefon kaybolursa verilerin de gider.'}
            onPress={() => router.push('/yedek-al')}
          />
          <NavRow title="Yedekten geri yükle" sub="Bir .akce dosyasından" onPress={() => router.push('/yedek-yukle')} />
          <NavRow
            title="Tüm işlemleri Excel'e aktar"
            sub={csvError || `${transactions.length} işlem, CSV dosyası (şifresiz). Bir dönemi ya da aramayı İşlemler'deki aktar düğmesiyle.`}
            onPress={exportAll}
          />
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

function ChoiceRow<T extends number>(props: {
  title: string;
  sub?: string;
  options: { value: T; label: string }[];
  value: number;
  onChange: (v: T) => void;
}) {
  const { title, sub, options, value, onChange } = props;
  return (
    <View style={[styles.row, styles.divider, { flexDirection: 'column', alignItems: 'stretch' }]}>
      <View style={styles.rowText}>
        <AppText style={styles.title}>{title}</AppText>
        {sub ? <AppText style={styles.sub}>{sub}</AppText> : null}
      </View>
      <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${title}: ${o.label}`}
              onPress={() => onChange(o.value)}
              style={[styles.segItem, on && styles.segOn]}>
              <AppText style={[styles.segText, on && styles.segTextOn]}>{o.label}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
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

function InfoRow({ text }: { text: string }) {
  return (
    <View style={[styles.row, styles.divider]}>
      <AppText style={[styles.sub, { flex: 1 }]}>{text}</AppText>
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
  segment: { flexDirection: 'row', padding: 3, borderRadius: Radius.button, backgroundColor: Colors.surface2, gap: 2, marginTop: 4 },
  segItem: { flex: 1, height: 34, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.accent },
  segText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.textSecondary },
  segTextOn: { color: Colors.onAccent, fontFamily: Fonts.bold },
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
