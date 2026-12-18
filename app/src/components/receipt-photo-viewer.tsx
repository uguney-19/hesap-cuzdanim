import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import type { ReceiptPhoto } from '@/storage/receipt-photos';

const ZOOMS = [1, 2, 3];

export const photoUri = (p: ReceiptPhoto) => `data:image/jpeg;base64,${p.data}`;

/**
 * Kayıtlı fiş görüntüsü, tam ekran. Büyüt/küçült düğmeleri ya da görüntüye dokunarak yakınlaştırılır;
 * büyütülünce iki yönde kaydırılır. onDelete verilirse görüntü silinebilir (işlem kalır).
 */
export function ReceiptPhotoViewer({
  visible,
  photo,
  onClose,
  onDelete,
  deleteLabel = 'Fiş görüntüsünü sil',
}: {
  visible: boolean;
  /** null: yükleniyor ya da bulunamadı. */
  photo: ReceiptPhoto | null;
  onClose: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
}) {
  const { width: screenW } = useWindowDimensions();
  const [zoom, setZoom] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const close = () => {
    setZoom(0);
    setConfirm(false);
    onClose();
  };
  const w = Math.round(Math.min(screenW, 720) * ZOOMS[zoom]);
  const h = photo ? Math.round((w * photo.height) / photo.width) : 0;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={close} statusBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView style={styles.root}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={close} style={styles.iconBtn}>
              <LineIcon d={IconPaths.kapat} size={22} color={Colors.text} strokeWidth={1.8} />
            </Pressable>
            <AppText style={styles.title}>Fiş</AppText>
            <View style={styles.zoomRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Küçült"
                disabled={zoom === 0}
                onPress={() => setZoom(Math.max(0, zoom - 1))}
                style={[styles.zoomBtn, zoom === 0 && { opacity: 0.35 }]}>
                <AppText style={styles.zoomText}>−</AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Büyüt"
                disabled={zoom === ZOOMS.length - 1}
                onPress={() => setZoom(Math.min(ZOOMS.length - 1, zoom + 1))}
                style={[styles.zoomBtn, zoom === ZOOMS.length - 1 && { opacity: 0.35 }]}>
                <AppText style={styles.zoomText}>+</AppText>
              </Pressable>
            </View>
          </View>

          {photo ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll}>
              <ScrollView horizontal contentContainerStyle={{ minWidth: '100%', justifyContent: 'center' }}>
                <Pressable
                  accessibilityRole="imagebutton"
                  accessibilityLabel={
                    zoom === ZOOMS.length - 1 ? 'Fiş görüntüsü, küçültmek için dokun' : 'Fiş görüntüsü, büyütmek için dokun'
                  }
                  onPress={() => setZoom((zoom + 1) % ZOOMS.length)}>
                  <Image source={{ uri: photoUri(photo) }} style={{ width: w, height: h }} resizeMode="contain" />
                </Pressable>
              </ScrollView>
            </ScrollView>
          ) : (
            <View style={styles.empty}>
              <AppText variant="secondary">Yükleniyor…</AppText>
            </View>
          )}

          {onDelete && photo && (
            <View style={styles.footer}>
              {confirm ? (
                <View style={styles.confirm}>
                  <AppText style={{ flex: 1 }}>Görüntü silinsin mi? İşlem kalır.</AppText>
                  <Button kind="ghost" title="Vazgeç" onPress={() => setConfirm(false)} />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setConfirm(false);
                      setZoom(0);
                      onDelete();
                    }}
                    style={styles.deleteBtn}>
                    <AppText style={styles.deleteText}>Sil</AppText>
                  </Pressable>
                </View>
              ) : (
                <Button kind="ghost" title={deleteLabel} onPress={() => setConfirm(true)} />
              )}
            </View>
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

/** Formda küçük önizleme: dokununca tam ekran açılır. */
export function ReceiptPhotoThumb({ photo, label, onPress }: { photo: ReceiptPhoto | null; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.thumbRow}>
      {photo ? (
        <Image source={{ uri: photoUri(photo) }} style={styles.thumb} resizeMode="cover" />
      ) : (
        <View style={[styles.thumb, styles.thumbIcon]}>
          <LineIcon d={IconPaths.fis} size={18} color={Colors.accent} />
        </View>
      )}
      <AppText style={styles.thumbText} numberOfLines={2}>
        {label}
      </AppText>
      <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 17 },
  zoomRow: { flexDirection: 'row', gap: 4 },
  zoomBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: Colors.surface1 },
  zoomText: { fontFamily: Fonts.semibold, fontSize: 22, lineHeight: 26 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 8 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 8 },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 },
  deleteBtn: {
    height: 48,
    paddingHorizontal: 22,
    borderRadius: Radius.button,
    backgroundColor: Colors.expense,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
  thumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radius.card,
    backgroundColor: Colors.surface1,
  },
  thumb: { width: 40, height: 52, borderRadius: 6, backgroundColor: Colors.surface2 },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  thumbText: { flex: 1, fontFamily: Fonts.semibold, fontSize: 14 },
});
