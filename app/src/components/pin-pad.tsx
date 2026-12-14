import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';

export const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'extra', '0', 'sil'] as const;

export function PinDots({ filled, all }: { filled: number; all?: boolean }) {
  return (
    <View style={styles.dots} accessibilityLabel={`${filled} / ${PIN_LENGTH} hane girildi`}>
      {Array.from({ length: PIN_LENGTH }, (_, i) => (
        <View key={i} style={[styles.dot, (all || i < filled) && styles.dotOn]} />
      ))}
    </View>
  );
}

type Props = {
  onDigit: (d: string) => void;
  onDelete: () => void;
  disabled?: boolean;
  /** Sol alt köşe (ör. parmak izi tuşu); yoksa boş kalır. */
  extra?: React.ReactNode;
};

export function PinPad({ onDigit, onDelete, disabled, extra }: Props) {
  return (
    <View style={styles.pad}>
      {KEYS.map((k) => {
        if (k === 'extra') return <View key={k} style={styles.key}>{extra}</View>;
        const del = k === 'sil';
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={del ? 'Sil' : k}
            onPress={() => (del ? onDelete() : onDigit(k))}
            disabled={disabled && !del}
            style={({ pressed }) => [styles.key, !del && styles.keyFill, pressed && { opacity: 0.6 }, disabled && !del && { opacity: 0.35 }]}>
            <AppText style={del ? styles.del : styles.digit}>{del ? '⌫' : k}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 18 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: Colors.line },
  dotOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, paddingHorizontal: 18 },
  key: { width: '30%', height: 56, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center' },
  keyFill: { backgroundColor: Colors.surface1 },
  digit: { fontFamily: Fonts.semibold, fontSize: 24, color: Colors.text },
  del: { fontSize: 22, color: Colors.textSecondary },
});
