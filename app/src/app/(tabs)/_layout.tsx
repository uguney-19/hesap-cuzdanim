import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Gradient } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { alpha, Colors, Fonts, Gold } from '@/constants/theme';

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
        <View style={[styles.iconWrap, focused && { backgroundColor: alpha(Colors.accent, 0.14) }]}>
          <LineIcon d={meta.icon} size={22} color={color} strokeWidth={focused ? 2 : 1.7} />
        </View>
        <AppText style={[styles.label, { color }, focused && { fontFamily: Fonts.bold }]}>{meta.label}</AppText>
      </Pressable>
    );
  });

  return (
    <View style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View style={styles.bar}>
        {items.slice(0, 2)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="İşlem ekle"
          onPress={() => router.push('/islem-ekle')}
          style={({ pressed }) => [styles.add, pressed && { transform: [{ scale: 0.94 }] }]}>
          <View style={styles.addInner}>
            <Gradient from={Gold.light} to={Gold.deep} />
            <View style={styles.addIcon}>
              <LineIcon d={IconPaths.arti} size={26} color={Colors.onAccent} strokeWidth={2.4} />
            </View>
          </View>
        </Pressable>
        {items.slice(2)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { paddingHorizontal: 14, paddingTop: 6, backgroundColor: Colors.background },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 66,
    paddingHorizontal: 6,
    borderRadius: 24,
    backgroundColor: Colors.surface1,
    borderWidth: 1,
    borderColor: alpha('#FFFFFF', 0.06),
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
  },
  item: { width: 66, height: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconWrap: { width: 50, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 14, fontFamily: Fonts.semibold },
  add: { width: 60, height: 60, borderRadius: 30, marginTop: -26, boxShadow: '0 8px 22px rgba(214, 182, 118, 0.45)', borderWidth: 4, borderColor: Colors.background },
  addIcon: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  addInner: { flex: 1, borderRadius: 30, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
