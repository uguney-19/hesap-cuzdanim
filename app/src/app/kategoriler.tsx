import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { CATEGORIES, type Category } from '@/constants/categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import type { EntryKind } from '@/lib/ledger';

export default function KategorilerScreen() {
  return (
    <RequireUnlocked>
      <Kategoriler />
    </RequireUnlocked>
  );
}

/** Kullanıcı kategorileri: ekle, düzenle, gizle. Hazır kategoriler yalnızca listelenir. */
function Kategoriler() {
  const { custom } = useCategories();
  const [kind, setKind] = useState<EntryKind>('gider');
  const mine = custom.filter((c) => c.kind === kind);
  const builtin = CATEGORIES.filter((c) => c.kind === kind);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <AppText variant="heading" accessibilityRole="header">
          Kategoriler
        </AppText>

        <View style={styles.segment} accessibilityRole="radiogroup">
          {(['gider', 'gelir'] as const).map((k) => (
            <Pressable key={k} accessibilityRole="radio" aria-checked={kind === k} onPress={() => setKind(k)} style={[styles.segItem, kind === k && styles.segOn]}>
              <AppText style={[styles.segText, kind === k && styles.segTextOn]}>{k === 'gider' ? 'Gider' : 'Gelir'}</AppText>
            </Pressable>
          ))}
        </View>

        <AppText variant="label" style={{ paddingLeft: 4 }}>
          KENDİ KATEGORİLERİN
        </AppText>
        {mine.length === 0 ? (
          <View style={styles.group}>
            <AppText style={[styles.sub, { paddingVertical: 14 }]}>
              {kind === 'gider' ? 'Henüz yok. Örneğin: Kedi maması, Spor salonu, Kreş.' : 'Henüz yok. Örneğin: Serbest iş, Burs, Temettü.'}
            </AppText>
          </View>
        ) : (
          <View style={styles.group}>
            {mine.map((c, i) => (
              <CatRow key={c.id} c={c} last={i === mine.length - 1} onPress={() => router.push({ pathname: '/kategori-duzenle', params: { id: c.id } })} />
            ))}
          </View>
        )}
        <Button title="Kategori ekle" kind="outline" onPress={() => router.push({ pathname: '/kategori-duzenle', params: { kind } })} />

        <AppText variant="label" style={{ paddingLeft: 4, marginTop: 8 }}>
          HAZIR KATEGORİLER
        </AppText>
        <View style={styles.group}>
          {builtin.map((c, i) => (
            <CatRow key={c.id} c={c} last={i === builtin.length - 1} />
          ))}
        </View>
        <AppText style={styles.sub}>Hazır kategoriler değiştirilemez. Kendi kategorilerin işlem eklerken &quot;Tüm kategoriler&quot;de, Diğer&apos;in önünde çıkar.</AppText>
      </ScrollView>
    </SafeAreaView>
  );
}

function CatRow({ c, last, onPress }: { c: Category; last: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && { opacity: 0.6 }]}>
      <View style={styles.icon}>
        <LineIcon d={c.icon} size={18} color={c.archived ? Colors.textSecondary : Colors.accent} />
      </View>
      <AppText style={[styles.title, c.archived && { color: Colors.textSecondary }]} numberOfLines={1}>
        {c.label}
      </AppText>
      {c.archived ? <AppText style={styles.tag}>Gizli</AppText> : null}
      {onPress ? <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 12, paddingBottom: 40 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.button, backgroundColor: Colors.surface1, gap: 2 },
  segItem: { flex: 1, height: 38, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.surface2 },
  segText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  segTextOn: { color: Colors.text, fontFamily: Fonts.bold },
  group: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 16 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.surface2 },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: Fonts.semibold, fontSize: 15 },
  tag: { fontSize: 12, color: Colors.textSecondary, fontFamily: Fonts.semibold },
  sub: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
});
