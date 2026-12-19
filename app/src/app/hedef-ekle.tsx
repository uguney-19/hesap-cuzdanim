import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { GOAL_ICONS, GOAL_PRESETS, goalIcon, type GoalIcon } from '@/constants/goals';
import { alpha, Colors, Fonts, Radius } from '@/constants/theme';
import { useMoney } from '@/hooks/use-money';
import { addMonths } from '@/lib/card';
import { FREE_GOALS, GOAL_NAME_MAX, goalProgress, monthsUntil, type Goal } from '@/lib/goals';
import { localDate, longDate } from '@/lib/ledger';
import { formatPlain, parseTL } from '@/lib/money';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
const SPANS = [3, 6, 12, 24, 36] as const;
const spanText = (n: number) => (n < 12 ? `${n} ay` : `${n / 12} yıl`);

export default function HedefEkleScreen() {
  return (
    <RequireUnlocked>
      <GoalForm />
    </RequireUnlocked>
  );
}

/** Hedef ekle / düzenle (`?id=`). Ad, simge, tutar, tarih ve isteğe bağlı bağlı hesap. */
function GoalForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { goals, accounts, addGoal, updateGoal } = useAppState();
  const { tl } = useMoney();
  const premium = usePremium();
  const editing = id ? goals.find((g) => g.id === id) ?? null : null;
  const today = localDate();
  const [name, setName] = useState(editing?.name ?? '');
  const [icon, setIcon] = useState<string>(editing?.icon ?? 'hedef');
  const [amount, setAmount] = useState(editing ? formatPlain(editing.targetKurus / 100, editing.targetKurus % 100 ? 2 : 0) : '');
  const [due, setDue] = useState<string | null>(editing ? editing.dueDate : addMonths(today, 12));
  const [accountId, setAccountId] = useState<string | null>(editing?.accountId ?? null);
  const [busy, setBusy] = useState(false);
  const value = parseTL(amount);
  const trimmed = name.trim();
  const valid = trimmed.length >= 1 && trimmed.length <= GOAL_NAME_MAX && value !== null && value > 0;
  const linkable = accounts.filter((a) => a.type !== 'kart');
  const openCount = goals.filter((g) => !g.doneAt).length;
  const blocked = !editing && premium.canSell && !premium.isPremium && openCount >= FREE_GOALS;
  const target = valid ? Math.round(value! * 100) : 0;
  const preview = target > 0 ? goalProgress({ id: '', name: '', icon, targetKurus: target, dueDate: due, accountId: null, doneAt: null, createdAt: '' }, 0, today) : null;

  const save = async () => {
    if (!valid || busy) return;
    if (blocked) return router.replace('/premium');
    setBusy(true);
    const input = { name: trimmed, icon, targetKurus: target, dueDate: due, accountId };
    if (editing) {
      const g: Goal = { ...editing, ...input };
      await updateGoal(g);
      router.back();
    } else {
      const g = await addGoal(input);
      if (g) router.replace({ pathname: '/hedef/[id]', params: { id: g.id } });
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
          <AppText variant="heading" accessibilityRole="header">
            {editing ? 'Hedefi düzenle' : 'Yeni hedef'}
          </AppText>

          {!editing && (
            <View style={styles.chips}>
              {GOAL_PRESETS.map((p) => (
                <Pressable
                  key={p.name}
                  accessibilityRole="button"
                  onPress={() => {
                    setName(p.name);
                    setIcon(p.icon);
                  }}
                  style={[styles.chip, name === p.name && styles.chipOn]}>
                  <LineIcon d={GOAL_ICONS[p.icon]} size={15} color={name === p.name ? Colors.onAccent : Colors.accent} />
                  <AppText style={[styles.chipText, name === p.name && { color: Colors.onAccent }]}>{p.name}</AppText>
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.field}>
            <AppText variant="label" nativeID="ad">AD</AppText>
            <TextInput
              accessibilityLabelledBy="ad"
              value={name}
              onChangeText={setName}
              maxLength={GOAL_NAME_MAX}
              placeholder="Ör. Yaz tatili"
              placeholderTextColor={Colors.textSecondary}
              selectionColor={Colors.accent}
              style={[styles.input, noWebOutline]}
            />
          </View>

          <View style={styles.field}>
            <AppText variant="label">SİMGE</AppText>
            <View style={styles.icons}>
              {(Object.keys(GOAL_ICONS) as GoalIcon[]).map((k) => {
                const sel = icon === k;
                return (
                  <Pressable key={k} accessibilityRole="radio" accessibilityLabel={k} aria-checked={sel} onPress={() => setIcon(k)} style={[styles.iconBtn, sel && styles.iconOn]}>
                    <LineIcon d={goalIcon(k)} size={22} color={sel ? Colors.onAccent : Colors.accent} strokeWidth={1.7} />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <AppText variant="label" nativeID="tutar">HEDEF TUTAR</AppText>
            <View style={[styles.input, styles.amountBox]}>
              <TextInput
                accessibilityLabelledBy="tutar"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={Colors.textSecondary}
                selectionColor={Colors.accent}
                style={[styles.amountInput, noWebOutline]}
              />
              <AppText style={styles.currency}>₺</AppText>
            </View>
            {amount !== '' && value === null && <AppText style={styles.error}>Tutarı 60.000 biçiminde gir.</AppText>}
          </View>

          <View style={styles.field}>
            <AppText variant="label">NE ZAMANA?</AppText>
            <View style={styles.chips}>
              <Pressable accessibilityRole="radio" aria-checked={due === null} onPress={() => setDue(null)} style={[styles.chip, due === null && styles.chipOn]}>
                <AppText style={[styles.chipText, due === null && { color: Colors.onAccent }]}>Tarih yok</AppText>
              </Pressable>
              {SPANS.map((n) => {
                const d = addMonths(today, n);
                const sel = due === d;
                return (
                  <Pressable key={n} accessibilityRole="radio" aria-checked={sel} onPress={() => setDue(d)} style={[styles.chip, sel && styles.chipOn]}>
                    <AppText style={[styles.chipText, sel && { color: Colors.onAccent }]}>{spanText(n)}</AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppText style={styles.hint}>
              {due
                ? `${longDate(due)}${preview?.monthlyKurus ? ` · ayda ${tl(preview.monthlyKurus)} ayırman gerekir (${monthsUntil(today, due)} ay)` : ''}`
                : 'Tarihsiz hedefe, maaş gününde birikimden artan pay eklenir.'}
            </AppText>
          </View>

          {linkable.length > 0 && (
            <View style={styles.field}>
              <AppText variant="label">PARA NEREDE BİRİKİYOR?</AppText>
              <View style={styles.chips}>
                <Pressable accessibilityRole="radio" aria-checked={accountId === null} onPress={() => setAccountId(null)} style={[styles.chip, accountId === null && styles.chipOn]}>
                  <AppText style={[styles.chipText, accountId === null && { color: Colors.onAccent }]}>Elle eklerim</AppText>
                </Pressable>
                {linkable.map((a) => {
                  const sel = a.id === accountId;
                  return (
                    <Pressable key={a.id} accessibilityRole="radio" aria-checked={sel} onPress={() => setAccountId(a.id)} style={[styles.chip, sel && styles.chipOn]}>
                      <LineIcon d={IconPaths[a.type]} size={15} color={sel ? Colors.onAccent : Colors.accent} />
                      <AppText style={[styles.chipText, sel && { color: Colors.onAccent }]}>{a.name}</AppText>
                    </Pressable>
                  );
                })}
              </View>
              <AppText style={styles.hint}>
                {accountId
                  ? 'Hesabın bakiyesi hedefe sayılır; altın ve dövizde güncel değeriyle.'
                  : 'Maaş gününde ya da hedef ekranından para ekledikçe ilerler.'}
              </AppText>
            </View>
          )}
        </ScrollView>
        <View style={styles.footer}>
          {blocked && <AppText style={[styles.hint, { textAlign: 'center' }]}>{`Ücretsiz sürümde aynı anda ${FREE_GOALS} hedef. Premium ile sınırsız.`}</AppText>}
          <Button title={blocked ? "Premium'a geç" : editing ? 'Kaydet' : 'Hedefi oluştur'} disabled={(!valid && !blocked) || busy} onPress={save} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  field: { marginTop: 12, gap: 8 },
  input: { height: 50, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, height: 48, color: Colors.text, fontFamily: Fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  currency: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
  hint: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { height: 38, paddingHorizontal: 12, borderRadius: 19, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 13 },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconBtn: { width: 48, height: 48, borderRadius: 14, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  footer: { paddingHorizontal: 20, paddingBottom: 8, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: alpha(Colors.line, 0.6), paddingTop: 10 },
});
