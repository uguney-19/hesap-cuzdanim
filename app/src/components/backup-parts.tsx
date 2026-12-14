import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { localDate, longDate } from '@/lib/ledger';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** Yedek parolası alanı; göz düğmesiyle görünür yapılabilir. */
export function PasswordField({
  label,
  value,
  onChange,
  editable = true,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  editable?: boolean;
  onSubmit?: () => void;
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label">{label}</AppText>
      <View style={styles.wrap}>
        <TextInput
          value={value}
          onChangeText={onChange}
          editable={editable}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          textContentType="none"
          importantForAutofill="no"
          accessibilityLabel={label.toLocaleLowerCase('tr-TR')}
          onSubmitEditing={onSubmit}
          selectionColor={Colors.accent}
          style={[styles.input, noWebOutline]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={show ? 'Parolayı gizle' : 'Parolayı göster'}
          onPress={() => setShow(!show)}
          style={styles.eye}>
          <LineIcon d={show ? IconPaths.gozKapali : IconPaths.goz} size={20} color={Colors.textSecondary} />
        </Pressable>
      </View>
    </View>
  );
}

/** "Son yedek: 14 Aralık 2026, 21:30" */
export function BackupDate({ label, iso }: { label: string; iso: string }) {
  return (
    <AppText style={styles.date}>
      {label}: {backupDateText(iso)}
    </AppText>
  );
}

export function backupDateText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${longDate(localDate(d))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.button,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  input: { flex: 1, height: 52, paddingHorizontal: 16, color: Colors.text, fontFamily: Fonts.semibold, fontSize: 16 },
  eye: { width: 48, height: 52, alignItems: 'center', justifyContent: 'center' },
  date: { fontSize: 13, color: Colors.textSecondary },
});
