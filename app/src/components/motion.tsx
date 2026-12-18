import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { AppText } from '@/components/ui';

/** Ekrana girişte aşağıdan hafifçe süzülme; `i` sırası kadar gecikmeli (kartlar art arda gelir). */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.delay(60 + i * 70).duration(520).springify().damping(18)} style={style}>
      {children}
    </Animated.View>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Basınca hafifçe küçülen dokunma alanı (kartlar, satırlar). */
export function PressScale({ style, children, scaleTo = 0.97, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode }) {
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        s.set(withTiming(scaleTo, { duration: 90 }));
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.set(withSpring(1, { damping: 14, stiffness: 260 }));
        rest.onPressOut?.(e);
      }}
      style={[style, a]}>
      {children}
    </AnimatedPressable>
  );
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Sayaç gibi akan tutar: ilk açılışta sıfırdan, sonra eski değerden yeniye. `format` gizli modda
 * maskeyi döndürür; o zaman ve "hareketi azalt" açıkken doğrudan son değer yazılır.
 */
export function CountUp({ value, format, duration = 1100, animate = true, ...text }: TextProps & { value: number; format: (v: number) => string; duration?: number; animate?: boolean; variant?: 'amount' | 'body' }) {
  const reduced = useReducedMotion();
  const still = reduced || !animate;
  const [shown, setShown] = useState(still ? value : 0);
  const from = useRef(still ? value : 0);
  useEffect(() => {
    if (still) {
      const id = requestAnimationFrame(() => setShown(value));
      from.current = value;
      return () => cancelAnimationFrame(id);
    }
    const start = from.current;
    const t0 = Date.now();
    let id = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - t0) / duration);
      const v = start + (value - start) * easeOut(t);
      setShown(v);
      from.current = v;
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [value, still, duration]);
  return (
    <AppText {...text} accessibilityLabel={format(value)}>
      {format(shown)}
    </AppText>
  );
}
