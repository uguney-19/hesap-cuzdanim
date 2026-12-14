import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

const TABS: Record<string, { label: string; icon: string }> = {
  'ana-sayfa': { label: 'Ana Sayfa', icon: IconPaths.evim },
  islemler: { label: 'İşlemler', icon: IconPaths.liste },
  planla: { label: 'Planla', icon: IconPaths.takvim },
  hesaplar: { label: 'Hesaplar', icon: IconPaths.cuzdan },
};

export default function TabsLayout() {
  return (
    <RequireUnlocked>
      <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: Colors.background } }} tabBar={(p) => <TabBar {...p} />}>
        <Tabs.Screen name="ana-sayfa" />
        <Tabs.Screen name="islemler" />
        <Tabs.Screen name="planla" />
        <Tabs.Screen name="hesaplar" />
      </Tabs>
    </RequireUnlocked>
  );
}

/** Alt menü (docs/03): Ana Sayfa · İşlemler · (+) · Planla · Hesaplar. Ortadaki tuş hızlı işlem ekranını açar. */
function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const items = state.routes.map((route, index) => {
    const meta = TABS[route.name];
    const focused = state.index === index;
    const color = focused ? Colors.accent : Colors.textSecondary;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        aria-selected={focused}
        accessibilityLabel={meta.label}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !e.defaultPrevented) navigateToTab(route.key);
        }}
        style={styles.item}>
        <LineIcon d={meta.icon} size={22} color={color} />
        <AppText style={[styles.label, { color }, focused && { fontFamily: Fonts.bold }]}>{meta.label}</AppText>
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {items.slice(0, 2)}
      <Pressable accessibilityRole="button" accessibilityLabel="İşlem ekle" onPress={() => router.push('/islem-ekle')} style={styles.add}>
        <LineIcon d={IconPaths.arti} size={24} color={Colors.onAccent} strokeWidth={2.2} />
      </Pressable>
      {items.slice(2)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 8, paddingHorizontal: 12, backgroundColor: Colors.surface1, borderTopWidth: 1, borderTopColor: Colors.line },
  item: { width: 64, height: 52, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.semibold },
  add: { width: 54, height: 54, borderRadius: 18, backgroundColor: Colors.accent, alignItems: 'center', justifyContent: 'center' },
});
