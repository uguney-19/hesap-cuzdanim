import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { Rise } from '@/components/motion';
import { AppText, Button } from '@/components/ui';
import { goalIcon } from '@/constants/goals';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { usePlan } from '@/hooks/use-plan';
import { useMoney } from '@/hooks/use-money';
import { monthsText } from '@/lib/goals';
import { localDate, longDate } from '@/lib/ledger';
import { parseTL } from '@/lib/money';
import { useAppState } from '@/state/app-state';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export default function HedefScreen() {
  return (
    <RequireUnlocked>
      <GoalDetail />
    </RequireUnlocked>
  );
}

/** Hedef: ilerleme, aylık gereken, para ekle/çıkar ve geçmiş. */
function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { goalMoves, accounts, addGoalMoves, deleteGoalMove, updateGoal, deleteGoal } = useAppState();
  const { tl, formatTL } = useMoney();
  const today = localDate();
  const { goals } = usePlan(today);
  const item = goals.find((g) => g.goal.id === id);
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!item) return <Redirect href="/planla" />;
  const { goal, progress: p } = item;
  const account = goal.accountId ? accounts.find((a) => a.id === goal.accountId) : null;
  const moves = goalMoves.filter((m) => m.goalId === goal.id);
  const parsed = text.trim() === '' ? null : parseTL(text);
  const amountKurus = parsed && parsed > 0 ? Math.round(parsed * 100) : 0;
  const color = goal.doneAt || p.reached ? Colors.income : p.overdue ? Colors.warning : Gold.light;

  const move = async (sign: 1 | -1) => {
    if (!amountKurus || busy) return;
    setBusy(true);
    try {
      await addGoalMoves([{ goalId: goal.id, amountKurus: sign * amountKurus, date: today }]);
      setText('');
    } finally {
      setBusy(false);
    }
  };

  const status = goal.doneAt
    ? `${longDate(goal.doneAt.slice(0, 10))} tarihinde ulaşıldı.`
    : p.reached
      ? 'Hedefe ulaştın! Tamamlandı olarak işaretleyebilirsin.'
      : p.overdue
        ? `Tarih geçti; ${tl(p.remainingKurus)} kaldı. Yeni bir tarih seçebilirsin.`
        : p.monthlyKurus && p.monthsLeft
          ? `${longDate(goal.dueDate!)} için ${monthsText(p.monthsLeft)} boyunca ayda ${tl(p.monthlyKurus)} ayır.`
          : `${tl(p.remainingKurus)} kaldı.`;
  let i = 0;

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
              <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Hedefi düzenle" onPress={() => router.push({ pathname: '/hedef-ekle', params: { id: goal.id } })} style={styles.back}>
              <LineIcon d={IconPaths.kalem} size={20} color={Colors.text} />
            </Pressable>
          </View>

          <Rise i={i++}>
            <View style={[styles.hero, { borderColor: alpha(color, 0.35) }]}>
              <Glow color={color} x="100%" y="0%" r="85%" opacity={0.22} />
              <View style={styles.heroTop}>
                <View style={[styles.icon, { backgroundColor: alpha(color, 0.14) }]}>
                  <LineIcon d={goalIcon(goal.icon)} size={26} color={color} strokeWidth={1.7} />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="heading" accessibilityRole="header" numberOfLines={2}>{goal.name}</AppText>
                  <AppText style={styles.sub}>{account ? `${account.name} bakiyesi` : goal.dueDate ? longDate(goal.dueDate) : 'Tarih yok'}</AppText>
                </View>
              </View>
              <AppText style={[styles.huge, { color }]} accessibilityLabel={`Biriken ${formatTL(p.savedKurus / 100)}`}>{tl(p.savedKurus)}</AppText>
              <AppText style={styles.sub}>{`Hedef ${tl(goal.targetKurus)} · %${Math.floor(p.ratio * 100)}`}</AppText>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${p.ratio * 100}%`, backgroundColor: color }]} />
              </View>
              <AppText style={styles.body}>{status}</AppText>
            </View>
          </Rise>

          {!goal.doneAt && !account && (
            <Rise i={i++}>
              <View style={styles.card}>
                <AppText variant="label">PARA EKLE YA DA ÇIKAR</AppText>
                <View style={styles.inputBox}>
                  <TextInput
                    accessibilityLabel="Tutar"
                    value={text}
                    onChangeText={setText}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    selectionColor={Colors.accent}
                    style={[styles.input, noWebOutline]}
                  />
                  <AppText style={styles.currency}>₺</AppText>
                </View>
                {text !== '' && parsed === null && <AppText style={styles.error}>Tutarı 2.500 biçiminde gir.</AppText>}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button kind="outline" title="Çıkar" style={{ flex: 1 }} disabled={!amountKurus || busy} onPress={() => move(-1)} />
                  <Button title="Ekle" style={{ flex: 1 }} disabled={!amountKurus || busy} onPress={() => move(1)} />
                </View>
                <AppText style={styles.hint}>Buradaki tutarlar hesap bakiyelerini değiştirmez; parayı nereye ayırdığını işaretler.</AppText>
              </View>
            </Rise>
          )}

          {account && (
            <AppText style={styles.hint}>
              {`Bu hedef ${account.name} hesabına bağlı: hesaba para girdikçe ilerler. Elle eklemek için hedefi düzenleyip "Elle eklerim"i seç.`}
            </AppText>
          )}

          {moves.length > 0 && !account && (
            <Rise i={i++}>
              <View style={styles.card}>
                <AppText variant="label">GEÇMİŞ</AppText>
                {moves.map((m) => (
                  <View key={m.id} style={styles.moveRow}>
                    <AppText style={styles.moveDate}>{longDate(m.date)}</AppText>
                    <AppText style={[styles.moveValue, { color: m.amountKurus > 0 ? Colors.income : Colors.expense }]}>
                      {`${m.amountKurus > 0 ? '+' : '−'}${tl(Math.abs(m.amountKurus))}`}
                    </AppText>
                    <Pressable accessibilityRole="button" accessibilityLabel="Bu kaydı sil" hitSlop={8} onPress={() => deleteGoalMove(m.id)} style={styles.del}>
                      <LineIcon d={IconPaths.kapat} size={16} color={Colors.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </Rise>
          )}

          <View style={{ marginTop: 8, gap: 10 }}>
            {!goal.doneAt ? (
              <Button
                kind={p.reached ? 'primary' : 'ghost'}
                title="Hedefe ulaştım"
                onPress={() => updateGoal({ ...goal, doneAt: new Date().toISOString() })}
              />
            ) : (
              <Button kind="ghost" title="Yeniden aç" onPress={() => updateGoal({ ...goal, doneAt: null })} />
            )}
            {confirm ? (
              <>
                <AppText style={{ textAlign: 'center' }}>Hedef ve geçmişi silinsin mi? Hesap bakiyelerin değişmez.</AppText>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button kind="outline" title="Vazgeç" style={{ flex: 1 }} onPress={() => setConfirm(false)} />
                  <Pressable
                    accessibilityRole="button"
                    onPress={async () => {
                      router.back();
                      await deleteGoal(goal.id);
                    }}
                    style={styles.deleteBtn}>
                    <AppText style={styles.deleteText}>Sil</AppText>
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setConfirm(true)} style={styles.deleteLink}>
                <LineIcon d={IconPaths.cop} size={18} color={Colors.expense} />
                <AppText style={{ color: Colors.expense, fontFamily: Fonts.semibold }}>Hedefi sil</AppText>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, paddingTop: 0, gap: 14, paddingBottom: 40 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -10 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  hero: { padding: 18, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, gap: 8, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  huge: { fontFamily: Fonts.light, fontSize: 40, lineHeight: 48, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 13, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  hint: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  track: { height: 10, borderRadius: 5, backgroundColor: Colors.line, overflow: 'hidden', marginVertical: 4 },
  fill: { height: 10, borderRadius: 5 },
  card: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10 },
  inputBox: { height: 52, paddingHorizontal: 14, borderRadius: 14, backgroundColor: Colors.surface2, borderWidth: 1, borderColor: Colors.line, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, height: 50, color: Colors.text, fontFamily: Fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  currency: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
  moveRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  moveDate: { flex: 1, fontSize: 14, color: Colors.textSecondary },
  moveValue: { fontFamily: Fonts.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  del: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  deleteLink: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12 },
  deleteBtn: { flex: 1, height: 48, borderRadius: Radius.button, backgroundColor: Colors.expense, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
});
