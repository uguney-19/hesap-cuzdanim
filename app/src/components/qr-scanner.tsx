import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

/** Geliştirmede web'de kamera yok: `globalThis.__akceQrFake` varsa bir düğmeyle o okunur. */
const webFake = () => (Platform.OS === 'web' && __DEV__ ? (globalThis as { __akceQrFake?: string }).__akceQrFake : undefined);

/**
 * Fatura karekodunu canlı okur. onRead karekodu kabul ederse null, etmezse kullanıcıya gösterilecek mesajı döner
 * (tarama sürer). Görüntü yalnızca ekranda işlenir, kaydedilmez.
 */
export function QrScanner({
  visible,
  onClose,
  onRead,
  beforePermission,
}: {
  visible: boolean;
  onClose: () => void;
  onRead: (raw: string) => string | null;
  /** İzin penceresi uygulamayı arka plana atabilir: kilit ekranı çıkmasın diye. */
  beforePermission: () => void;
}) {
  const [perm, requestPerm] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const last = useRef<{ data: string; at: number } | null>(null);

  const onScanned = ({ data }: BarcodeScanningResult) => {
    const now = Date.now();
    // Aynı karekod saniyede onlarca kez gelir: aynısını 2,5 sn içinde yeniden işleme.
    if (last.current && last.current.data === data && now - last.current.at < 2500) return;
    last.current = { data, at: now };
    const err = onRead(data);
    setMsg(err);
  };

  const close = () => {
    setMsg(null);
    setTorch(false);
    last.current = null;
    onClose();
  };

  const ask = async () => {
    beforePermission();
    await requestPerm();
  };

  const granted = !!perm?.granted;
  const showCamera = visible && granted && !webFake();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={close} style={styles.iconBtn}>
              <LineIcon d={IconPaths.kapat} size={22} color={Colors.text} strokeWidth={1.8} />
            </Pressable>
            <AppText style={styles.title}>Karekod okut</AppText>
            {granted ? (
              <Pressable
                accessibilityRole="switch"
                aria-checked={torch}
                accessibilityLabel="Fener"
                onPress={() => setTorch(!torch)}
                style={[styles.iconBtn, torch && styles.iconOn]}>
                <LineIcon d="M9 2h6l-1 7h4l-8 13 1-9H7z" size={20} color={torch ? Colors.onAccent : Colors.text} />
              </Pressable>
            ) : (
              <View style={styles.iconBtn} />
            )}
          </View>

          {granted || webFake() ? (
            <View style={styles.cameraWrap}>
              {showCamera && (
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  enableTorch={torch}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={onScanned}
                />
              )}
              <View style={styles.frame} pointerEvents="none" />
              {!showCamera && webFake() && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onScanned({ data: webFake()! } as BarcodeScanningResult)}
                  style={styles.fakeBtn}>
                  <AppText>Deneme karekodunu okut</AppText>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.permBox}>
              <AppText variant="heading" style={{ textAlign: 'center' }}>
                Kamera izni gerekli
              </AppText>
              <AppText variant="secondary" style={{ textAlign: 'center' }}>
                Faturadaki karekodu okumak için. Görüntü kaydedilmez, hiçbir yere gönderilmez.
              </AppText>
              {perm && !perm.canAskAgain ? (
                <Button title="Ayarları aç" onPress={() => Linking.openSettings()} style={{ alignSelf: 'stretch' }} />
              ) : (
                <Button title="Kameraya izin ver" onPress={ask} style={{ alignSelf: 'stretch' }} />
              )}
            </View>
          )}

          <View style={styles.footer}>
            {msg ? (
              <AppText style={styles.msg} accessibilityLiveRegion="polite">
                {msg}
              </AppText>
            ) : (
              <AppText variant="secondary" style={{ textAlign: 'center' }}>
                e-Arşiv, e-Fatura ya da e-Adisyon karekodunu çerçeveye getir. Tutar ve tarih karekoddan okunur.
              </AppText>
            )}
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 8 },
  title: { fontFamily: Fonts.semibold, fontSize: 17 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  iconOn: { backgroundColor: Colors.accent },
  cameraWrap: {
    flex: 1,
    marginHorizontal: 16,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: { width: 240, height: 240, borderRadius: 18, borderWidth: 3, borderColor: Colors.accent },
  fakeBtn: { position: 'absolute', bottom: 24, padding: 12, borderRadius: 12, backgroundColor: Colors.surface2 },
  permBox: { flex: 1, gap: 14, padding: 24, justifyContent: 'center' },
  footer: { minHeight: 96, paddingHorizontal: 24, paddingVertical: 16, justifyContent: 'center' },
  msg: { textAlign: 'center', color: Colors.warning, fontSize: 15 },
});
