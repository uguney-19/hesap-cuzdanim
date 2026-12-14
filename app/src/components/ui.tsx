import { Pressable, StyleSheet, Text, View, type PressableProps, type TextProps, type TextStyle } from 'react-native';

import { Colors, Fonts, MinTouch, Radius } from '@/constants/theme';

type Variant = 'title' | 'heading' | 'body' | 'secondary' | 'label' | 'amount';

const variants: Record<Variant, TextStyle> = {
  title: { fontFamily: Fonts.bold, fontSize: 30, lineHeight: 35, letterSpacing: -0.4, color: Colors.text },
  heading: { fontFamily: Fonts.bold, fontSize: 26, lineHeight: 31, color: Colors.text },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 24, color: Colors.text },
  secondary: { fontFamily: Fonts.regular, fontSize: 15, lineHeight: 22, color: Colors.textSecondary },
  label: { fontFamily: Fonts.bold, fontSize: 12, letterSpacing: 0.7, color: Colors.textSecondary },
  amount: { fontFamily: Fonts.light, fontSize: 40, lineHeight: 46, color: Colors.text, fontVariant: ['tabular-nums'] },
};

export function AppText({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  return <Text {...rest} style={[variants[variant], style]} />;
}

type ButtonProps = Omit<PressableProps, 'children'> & { title: string; kind?: 'primary' | 'outline' | 'ghost' };

export function Button({ title, kind = 'primary', style, disabled, ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      {...rest}
      style={(state) => [
        styles.button,
        kind === 'primary' && styles.primary,
        kind === 'outline' && styles.outline,
        kind === 'ghost' && styles.ghost,
        disabled && styles.disabled,
        state.pressed && styles.pressed,
        typeof style === 'function' ? style(state) : style,
      ]}>
      <Text style={[styles.buttonText, kind !== 'primary' && { color: kind === 'outline' ? Colors.accent : Colors.textSecondary }]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: MinTouch, height: 54, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primary: { backgroundColor: Colors.accent },
  outline: { borderWidth: 1, borderColor: Colors.accent, height: 48 },
  ghost: { height: 44 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
});

/** Tasarımdaki altın anahtar; platformdan bağımsız aynı görünür. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[toggle.track, { backgroundColor: value ? Colors.accent : Colors.line, justifyContent: value ? 'flex-end' : 'flex-start' }]}>
      <View style={[toggle.knob, { backgroundColor: value ? Colors.onAccent : Colors.textSecondary }]} />
    </Pressable>
  );
}

const toggle = StyleSheet.create({
  track: { width: 46, height: 28, borderRadius: 14, padding: 3, flexDirection: 'row', alignItems: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11 },
});
