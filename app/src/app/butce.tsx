import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { useCategories } from '@/hooks/use-categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { spentByCategory, suggestBudgets } from '@/lib/budget';
import { localDate, monthKey, shiftMonth } from '@/lib/ledger';
import { formatPlain, parseTL } from '@/lib/money';
import { useMoney } from '@/hooks/use-money';
import { useAppState } from '@/state/app-state';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
/** Girdi kutusu için: 550000 → "5.500", kuruş varsa "5.500,50". */
const inputText = (kurus: number) => formatPlain(kurus / 100, kurus % 100 ? 2 : 0);

export default function ButceScreen() {
  return (
    <RequireUnlocked>
      <BudgetForm />
    </RequireUnlocked>
  );
}

/** Kategori bazlı aylık limitler. Boş bırakılan kategorinin bütçesi yok; toplam, limitlerin toplamı. */
function BudgetForm() {
  const { of: categoriesOf } = useCategories();
  const { tl } = useMoney();
  const { budgets, transactions, saveBudgets } = useAppState();
  const month = monthKey(localDate());
  const suggestion = Object.fromEntries(suggestBudgets(transactions, month).map((b) => [b.category, b.limitKurus]));
  const lastMonth = spentByCategory(transactions, shiftMonth(month, -1));
  // Gizlenmiş kategorinin bütçesi varsa o da listede kalır (kaldırılabilsin).
  const cats = categoriesOf('gider', { includeArchived: true }).filter((c) => !c.archived || budgets.some((b) => b.category === c.id));

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(budgets.map((b) => [b.category, inputText(b.limitKurus)])),
  );
  const [busy, setBusy] = useState(false);

  const parsed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim() === '' ? 0 : parseTL(v)]));
  const invalid = Object.entries(parsed).filter(([, v]) => v === null || v! < 0).map(([k]) => k);
  const totalKurus = Object.values(parsed).reduce<number>((s, v) => s + (v && v > 0 ? Math.round(v * 100) : 0), 0);
  const canSuggest = cats.some((c) => suggestion[c.id] && !values[c.id]?.trim());

  const save = async () => {
    if (invalid.length) return;
    setBusy(true);
    await saveBudgets(
      Object.entries(parsed)
        .filter(([, v]) => v && v > 0)
        .map(([category, v]) => ({ category, limitKurus: Math.round(v! * 100) })),
    );
    router.back();
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
          <AppText variant="heading" accessibilityRole="header">Aylık bütçe</AppText>
          <AppText variant="secondary">Her ay geçerli. Boş bıraktığın kategorinin bütçesi olmaz.</AppText>

          {canSuggest && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setValues((prev) => {
                  const next = { ...prev };
                  for (const c of cats) if (suggestion[c.id] && !next[c.id]?.trim()) next[c.id] = inputText(suggestion[c.id]);
                  return next;
                })
              }
              style={styles.suggest}>
              <LineIcon d={IconPaths.tekrar} size={18} color={Colors.accent} />
              <AppText style={styles.suggestText}>Boş olanları son 3 ayın ortalamasıyla doldur</AppText>
            </Pressable>
          )}

          <View style={styles.list}>
            {cats.map((c, i) => {
              const hint = [
                suggestion[c.id] ? `Öneri ${tl(suggestion[c.id])}` : null,
                lastMonth[c.id] ? `geçen ay ${tl(lastMonth[c.id])}` : null,
              ]
                .filter(Boolean)
                .join(' · ');
              const bad = invalid.includes(c.id);
              return (
                <View key={c.id} style={[styles.row, i < cats.length - 1 && styles.rowLine]}>
                  <View style={styles.icon}>
                    <LineIcon d={c.icon} color={Colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText style={styles.title}>{c.label}</AppText>
                    {hint !== '' && <AppText style={styles.hint}>{hint}</AppText>}
                    {bad && <AppText style={styles.error}>12.450 biçiminde gir.</AppText>}
                  </View>
                  <View style={[styles.inputBox, bad && { borderColor: Colors.expense }]}>
                    <TextInput
                      accessibilityLabel={`${c.label} aylık limit`}
                      value={values[c.id] ?? ''}
                      onChangeText={(v) => setValues((prev) => ({ ...prev, [c.id]: v }))}
                      keyboardType="decimal-pad"
                      placeholder="—"
                      placeholderTextColor={Colors.line}
                      selectionColor={Colors.accent}
                      style={[styles.input, noWebOutline]}
                    />
                    <AppText style={styles.currency}>₺</AppText>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <View style={styles.totalRow}>
            <AppText variant="label">AYLIK TOPLAM</AppText>
            <AppText style={styles.total}>{tl(totalKurus)}</AppText>
          </View>
          <Button title="Kaydet" disabled={busy || invalid.length > 0} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 6 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  suggest: { marginTop: 12, minHeight: 48, paddingHorizontal: 14, borderRadius: Radius.button, borderWidth: 1, borderColor: Colors.accent, flexDirection: 'row', alignItems: 'center', gap: 10 },
  suggestText: { flex: 1, fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  list: { marginTop: 12, borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: Colors.surface2 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.semibold, fontSize: 15 },
  hint: { fontSize: 12, lineHeight: 16, color: Colors.textSecondary },
  error: { fontSize: 12, lineHeight: 16, color: Colors.expense },
  inputBox: { width: 118, height: 44, paddingHorizontal: 10, borderRadius: 12, backgroundColor: Colors.surface2, borderWidth: 1, borderColor: Colors.line, flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: { flex: 1, minWidth: 0, height: 42, color: Colors.text, fontFamily: Fonts.bold, fontSize: 16, textAlign: 'right', fontVariant: ['tabular-nums'] },
  currency: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 10, borderTopWidth: 1, borderTopColor: Colors.surface1 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  total: { fontFamily: Fonts.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
});
