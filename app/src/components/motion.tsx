import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui';

/** Telefonda "Animasyonları kaldır / hareketi azalt" açık mı. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => alive && setReduced(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

/**
 * Görünme hareketi: yalnızca opaklık ve dönüşüm (`translateY`, `scale`), React Native'in kendi Animated'ı ile ve
 * native sürücüde. Yerleşim (konum, boy) hiç canlandırılmaz.
 *
 * Neden Reanimated değil: yeni mimaride Reanimated, animasyonlu görünümün özelliklerini UI iş parçacığından gölge
 * ağaca yazıyor; aynı anda React içerik değiştirince (grafik ölçülünce, fiyatlar gelince, kart eklenince) Android'de
 * kartların yeri zaman zaman eski hâlinde kalıyor ve alttaki kart üsttekinin üstüne biniyordu. Native sürücü
 * yalnızca görünümün çizim özelliklerini değiştirir, gölge ağaca ve yerleşime dokunmaz.
 */
export function Appear({
  delay = 0,
  duration = 520,
  from = 0,
  zoom = false,
  children,
  style,
}: {
  delay?: number;
  duration?: number;
  /** Başlangıçta kaç piksel aşağıda. */
  from?: number;
  /** Hafif büyüyerek gelsin. */
  zoom?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [p] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      p.setValue(1);
      return;
    }
    const anim = Animated.timing(p, { toValue: 1, delay, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [reduced, delay, duration, p]);
  const transform = [
    { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
    { scale: zoom ? p.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) : 1 },
  ];
  return <Animated.View style={[style, { opacity: p, transform }]}>{children}</Animated.View>;
}

/** Ekrana girişte aşağıdan hafifçe süzülme; `i` sırası kadar gecikmeli (kartlar art arda gelir). */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Appear delay={60 + i * 70} from={24} style={style}>
      {children}
    </Appear>
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Basınca hafifçe küçülen dokunma alanı (kartlar, satırlar). */
export function PressScale({ style, children, scaleTo = 0.97, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode }) {
  const [s] = useState(() => new Animated.Value(1));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        Animated.timing(s, { toValue: scaleTo, duration: 90, useNativeDriver: true }).start();
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        Animated.spring(s, { toValue: 1, damping: 14, stiffness: 260, mass: 1, useNativeDriver: true }).start();
        rest.onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale: s }] }]}>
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
