import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { useCategories } from '@/hooks/use-categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { localDate, longDate } from '@/lib/ledger';
import { formatPlain, parseTL } from '@/lib/money';
import { dayText, nextDate } from '@/lib/recurring';
import { useAppState, type RecurringRule } from '@/state/app-state';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export default function DuzenliScreen() {
  return (
    <RequireUnlocked>
      <Edit />
    </RequireUnlocked>
  );
}

function Edit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recurring } = useAppState();
  const [rule] = useState(() => recurring.find((r) => r.id === id));
  if (!rule) return <Redirect href="/planla" />;
  return <RuleForm rule={rule} />;
}

/** Tekrar kuralı: tutar, gün ve hesap değişir; geçmiş işlemler olduğu gibi kalır. */
function RuleForm({ rule }: { rule: RecurringRule }) {
  const { categoryById } = useCategories();
  const { accounts, updateRecurring, deleteRecurring } = useAppState();
  const [amount, setAmount] = useState(formatPlain(rule.amountKurus / 100));
  const [day, setDay] = useState(String(rule.day));
  const [accountId, setAccountId] = useState(rule.accountId);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const value = parseTL(amount);
  const d = Number(day);
  const dayOk = Number.isInteger(d) && d >= 1 && d <= 31;
  const valid = value !== null && value > 0 && dayOk;
  const c = categoryById(rule.category);
  const gelir = rule.kind === 'gelir';
  const preview: RecurringRule = { ...rule, day: dayOk ? d : rule.day };
  // Yalnız kartla gider; gelir karta yazılmaz.
  const choices = accounts.filter((a) => !gelir || a.type !== 'kart' || a.id === rule.accountId);

  const save = async () => {
    if (!valid) return;
    setBusy(true);
    await updateRecurring({ ...rule, amountKurus: Math.round(value! * 100), day: d, accountId });
    router.back();
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
          <View style={styles.titleRow}>
            <View style={styles.icon}>
              <LineIcon d={c.icon} size={22} color={Colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <AppText variant="heading" accessibilityRole="header" numberOfLines={1}>{rule.note || c.label}</AppText>
              <AppText variant="secondary">
                Düzenli {gelir ? 'gelir' : 'gider'} · {dayText(preview.day)}
              </AppText>
            </View>
          </View>

          <View style={styles.field}>
            <AppText variant="label" nativeID="tutar">TUTAR</AppText>
            <View style={[styles.input, styles.amountBox]}>
              <TextInput
                accessibilityLabelledBy="tutar"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                selectionColor={Colors.accent}
                style={[styles.amountInput, noWebOutline]}
              />
              <AppText style={styles.currency}>₺</AppText>
            </View>
            {amount !== '' && value === null && <AppText style={styles.error}>Tutarı 12.450,75 biçiminde gir.</AppText>}
            <AppText style={styles.hint}>Fatura gibi her ay değişen tutarlarda, eklenen işlemi sonradan düzeltebilirsin.</AppText>
          </View>

          <View style={styles.field}>
            <AppText variant="label" nativeID="gun">AYIN GÜNÜ</AppText>
            <TextInput
              accessibilityLabelledBy="gun"
              value={day}
              onChangeText={setDay}
              keyboardType="number-pad"
              maxLength={2}
              selectionColor={Colors.accent}
              style={[styles.input, noWebOutline]}
            />
            {!dayOk ? (
              <AppText style={styles.error}>1 ile 31 arasında bir gün gir.</AppText>
            ) : (
              <AppText style={styles.hint}>Sıradaki: {longDate(nextDate(preview, localDate()))}. Kısa aylarda ayın son günü.</AppText>
            )}
          </View>

          <View style={styles.field}>
            <AppText variant="label">HESAP</AppText>
            <View style={styles.chips}>
              {choices.map((a) => {
                const sel = a.id === accountId;
                return (
                  <Pressable key={a.id} accessibilityRole="radio" aria-checked={sel} onPress={() => setAccountId(a.id)} style={[styles.chip, sel && styles.chipOn]}>
                    <LineIcon d={IconPaths[a.type]} size={15} color={sel ? Colors.onAccent : Colors.accent} />
                    <AppText style={[styles.chipText, sel && { color: Colors.onAccent }]}>{a.name}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ marginTop: 24, gap: 12 }}>
            {confirm ? (
              <>
                <AppText style={{ textAlign: 'center' }}>Tekrar durdurulsun mu? Şimdiye kadar eklenenler silinmez.</AppText>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button kind="outline" title="Vazgeç" style={styles.half} onPress={() => setConfirm(false)} />
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={async () => {
                      setBusy(true);
                      router.back();
                      await deleteRecurring(rule.id);
                    }}
                    style={styles.deleteBtn}>
                    <AppText style={styles.deleteText}>Durdur</AppText>
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setConfirm(true)} style={styles.deleteLink}>
                <LineIcon d={IconPaths.cop} size={18} color={Colors.expense} />
                <AppText style={{ color: Colors.expense, fontFamily: Fonts.semibold }}>Tekrarı durdur</AppText>
              </Pressable>
            )}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Button title="Kaydet" disabled={!valid || busy} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 6 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  field: { marginTop: 18, gap: 6 },
  input: { height: 50, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, height: 48, color: Colors.text, fontFamily: Fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  currency: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
  hint: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 13 },
  deleteLink: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12 },
  half: { flex: 1, height: 48 },
  deleteBtn: { flex: 1, height: 48, borderRadius: Radius.button, backgroundColor: Colors.expense, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
  footer: { paddingHorizontal: 20, paddingBottom: 8 },
});
