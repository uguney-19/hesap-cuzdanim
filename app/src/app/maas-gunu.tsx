import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Glow } from '@/components/charts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { Rise } from '@/components/motion';
import { AppText, Button, Toggle } from '@/components/ui';
import { goalIcon } from '@/constants/goals';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import { useMoney } from '@/hooks/use-money';
import { usePlan } from '@/hooks/use-plan';
import { splitSaving } from '@/lib/goals';
import { localDate } from '@/lib/ledger';
import { formatPlain, parseTL } from '@/lib/money';
import { allowance as computeAllowance, savingOptions } from '@/lib/plan';
import { dayText } from '@/lib/recurring';
import { useAppState } from '@/state/app-state';

const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const plain = (k: number) => formatPlain(k / 100, k % 100 === 0 ? 0 : 2);
const dayMonth = (d: string) => `${Number(d.slice(8))} ${AYLAR[Number(d.slice(5, 7)) - 1]}`;

export default function MaasGunuScreen() {
  return (
    <RequireUnlocked>
      <PaydayPlan />
    </RequireUnlocked>
  );
}

/**
 * Maaş günü ritüeli: dönemin geliri, sabit giderleri ve önce birikim; kalan günlere bölünür.
 * Plan kaydedilince ana sayfadaki günlük harcama hakkı bu birikimi düşer; istenirse birikim hedeflere eklenir.
 */
function PaydayPlan() {
  const { tl } = useMoney();
  const { categoryById } = useCategories();
  const { transactions, recurring, periodPlan, savePeriodPlan, addGoalMoves, settings, updateSetting } = useAppState();
  const today = localDate();
  const plan = usePlan(today);
  const { period } = plan;
  const base = computeAllowance({ txs: transactions, rules: recurring, period, today, plan: null, label: (c) => categoryById(c).label });
  const current = periodPlan?.start === period.start ? periodPlan : null;
  const goalsAdded = current?.goalsKurus ?? 0;

  const options = base ? savingOptions(base.incomeKurus, plan.goalsNeedKurus) : [];
  const initial = current ? current.savingKurus : (options.find((o) => o.key === 'hedef') ?? options[1])?.kurus ?? 0;
  const [text, setText] = useState(initial > 0 ? plain(initial) : '');
  const parsed = text.trim() === '' ? 0 : parseTL(text);
  const bad = parsed === null || parsed < 0;
  const saving = bad ? 0 : Math.round(parsed! * 100);
  const manualGoals = plan.goals.filter((g) => !g.goal.doneAt && !g.goal.accountId && !g.progress.reached);
  const [toGoals, setToGoals] = useState(goalsAdded === 0 && manualGoals.length > 0);
  const split = toGoals && goalsAdded === 0 ? splitSaving(saving, manualGoals) : {};
  const [pickDay, setPickDay] = useState(false);
  const [busy, setBusy] = useState(false);

  const left = base ? base.leftKurus - saving : 0;
  const daily = base ? Math.floor((left + base.spentTodayKurus) / base.daysLeft) : 0;
  const tooMuch = !!base && left < 0;

  const save = async () => {
    if (!base || bad || busy) return;
    setBusy(true);
    try {
      const moves = Object.entries(split).map(([goalId, amountKurus]) => ({ goalId, amountKurus, date: today }));
      if (moves.length) await addGoalMoves(moves);
      const added = moves.reduce((s, m) => s + m.amountKurus, 0);
      await savePeriodPlan({ start: period.start, savingKurus: saving, savedAt: today, goalsKurus: goalsAdded + added });
      router.back();
    } finally {
      setBusy(false);
    }
  };

  const sourceText =
    plan.paydaySource === 'ayar'
      ? 'senin seçtiğin'
      : plan.paydaySource === 'tekrar'
        ? 'düzenli maaş kaydından'
        : plan.paydaySource === 'gecmis'
          ? 'geçmiş maaşlarından'
          : null;
  let i = 0;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <View style={{ gap: 4 }}>
          <AppText variant="heading" accessibilityRole="header">
            Maaş günü planı
          </AppText>
          <AppText style={styles.lead}>Önce kendine öde: birikimi ayır, sabit giderleri düş, kalanı günlere böl.</AppText>
        </View>

        <Rise i={i++}>
          <View style={styles.card}>
            <View style={styles.head}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="label">DÖNEM</AppText>
                <AppText style={styles.title}>{`${dayMonth(period.start)} – ${dayMonth(period.end)}`}</AppText>
                <AppText style={styles.sub}>
                  {plan.payday ? `Maaş günü ${dayText(plan.payday)}${sourceText ? ` (${sourceText})` : ''}` : 'Maaş günü bilinmiyor; dönem takvim ayı.'}
                </AppText>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setPickDay((v) => !v)} hitSlop={8} style={styles.linkBtn}>
                <AppText style={styles.link}>{pickDay ? 'Kapat' : 'Değiştir'}</AppText>
              </Pressable>
            </View>
            {pickDay && (
              <View style={styles.days}>
                <Pressable
                  accessibilityRole="radio"
                  aria-checked={settings.payday === 0}
                  onPress={() => updateSetting('payday', 0)}
                  style={[styles.day, styles.dayWide, settings.payday === 0 && styles.daySel]}>
                  <AppText style={[styles.dayText, settings.payday === 0 && styles.dayTextSel]}>Otomatik</AppText>
                </Pressable>
                {Array.from({ length: 31 }, (_, k) => k + 1).map((d) => (
                  <Pressable
                    key={d}
                    accessibilityRole="radio"
                    accessibilityLabel={`Ayın ${d}`}
                    aria-checked={settings.payday === d}
                    onPress={() => updateSetting('payday', d)}
                    style={[styles.day, settings.payday === d && styles.daySel]}>
                    <AppText style={[styles.dayText, settings.payday === d && styles.dayTextSel]}>{String(d)}</AppText>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </Rise>

        {!base ? (
          <Rise i={i++}>
            <View style={styles.card}>
              <AppText style={styles.title}>Önce bir gelir ekle</AppText>
              <AppText style={styles.body}>
                Maaşını gelir olarak (kategori: Maaş) ve &quot;Her ay tekrarla&quot; ile eklersen Akçe maaş gününü ve dönemin gelirini kendisi bilir.
              </AppText>
              <Button title="Gelir ekle" onPress={() => router.push({ pathname: '/islem-ekle', params: { tur: 'gelir' } })} />
            </View>
          </Rise>
        ) : (
          <>
            <Rise i={i++}>
              <View style={styles.card}>
                <Row label="Gelir" value={`+${tl(base.incomeKurus)}`} color={Colors.income} strong />
                {base.incomeEstimated ? (
                  <AppText style={styles.sub}>Bu dönem gelir kaydı yok; son aylardaki gelirin ortalaması kullanıldı.</AppText>
                ) : base.expectedKurus > 0 ? (
                  <AppText style={styles.sub}>{`Yatan ${tl(base.receivedKurus)} · beklenen ${tl(base.expectedKurus)} (düzenli gelir)`}</AppText>
                ) : null}
                <View style={styles.rule} />
                <Row label="Sabit giderler" value={`−${tl(base.fixedKurus)}`} strong />
                {base.fixed.length === 0 ? (
                  <AppText style={styles.sub}>Düzenli gider ya da önceki aylardan kalan taksit yok.</AppText>
                ) : (
                  base.fixed.map((f) => (
                    <View key={f.key} style={styles.fixedRow}>
                      <LineIcon d={f.done ? IconPaths.tamam : categoryById(f.category).icon} size={16} color={f.done ? Colors.income : Colors.textSecondary} />
                      <AppText style={styles.fixedLabel} numberOfLines={1}>{f.label}</AppText>
                      <AppText style={styles.fixedDate}>{f.done ? 'ödendi' : dayMonth(f.date)}</AppText>
                      <AppText style={styles.fixedValue}>{tl(f.kurus)}</AppText>
                    </View>
                  ))
                )}
                {base.spentKurus > 0 && (
                  <>
                    <View style={styles.rule} />
                    <Row label="Bu dönem harcanan" value={`−${tl(base.spentKurus)}`} />
                  </>
                )}
              </View>
            </Rise>

            <Rise i={i++}>
              <View style={[styles.card, styles.saveCard]}>
                <Glow x="100%" y="0%" r="80%" opacity={0.18} />
                <AppText variant="label" style={{ color: Gold.light }}>ÖNCE BİRİKİM</AppText>
                <AppText style={styles.body}>Maaş yatar yatmaz kenara koyduğun para, ay sonunda artan paradan hep fazladır.</AppText>
                <View style={styles.chips}>
                  {options.map((o) => {
                    const sel = !bad && saving === o.kurus;
                    return (
                      <Pressable
                        key={o.key}
                        accessibilityRole="radio"
                        aria-checked={sel}
                        onPress={() => setText(o.kurus > 0 ? plain(o.kurus) : '')}
                        style={[styles.chip, sel && styles.chipSel]}>
                        <AppText style={[styles.chipText, sel && { color: Colors.text }]}>{o.label}</AppText>
                        {o.kurus > 0 && <AppText style={styles.chipSub}>{tl(o.kurus)}</AppText>}
                      </Pressable>
                    );
                  })}
                </View>
                <View style={[styles.inputBox, bad && { borderColor: Colors.expense }]}>
                  <AppText style={styles.inputLabel}>Birikim</AppText>
                  <TextInput
                    accessibilityLabel="Bu dönem birikim tutarı"
                    value={text}
                    onChangeText={setText}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    selectionColor={Colors.accent}
                    style={[styles.input, noWebOutline]}
                  />
                  <AppText style={styles.inputLabel}>₺</AppText>
                </View>
                {bad && <AppText style={styles.error}>12.450 biçiminde gir.</AppText>}

                {manualGoals.length > 0 && goalsAdded === 0 && (
                  <>
                    <View style={styles.toggleRow}>
                      <AppText style={[styles.body, { flex: 1, color: Colors.text }]}>Hedeflerime ekle</AppText>
                      <Toggle value={toGoals} onChange={setToGoals} label="Birikimi hedeflerime ekle" />
                    </View>
                    {toGoals &&
                      manualGoals
                        .filter((g) => split[g.goal.id])
                        .map((g) => (
                          <View key={g.goal.id} style={styles.fixedRow}>
                            <LineIcon d={goalIcon(g.goal.icon)} size={16} color={Gold.light} />
                            <AppText style={styles.fixedLabel} numberOfLines={1}>{g.goal.name}</AppText>
                            <AppText style={styles.fixedValue}>{`+${tl(split[g.goal.id])}`}</AppText>
                          </View>
                        ))}
                  </>
                )}
                {goalsAdded > 0 && <AppText style={styles.sub}>{`Bu dönem hedeflerine ${tl(goalsAdded)} eklendi.`}</AppText>}
                {plan.goals.length === 0 && (
                  <Pressable accessibilityRole="link" onPress={() => router.push('/hedef-ekle')} hitSlop={8}>
                    <AppText style={styles.link}>Bir hedef koy: tatil, acil durum fonu, ev…</AppText>
                  </Pressable>
                )}
              </View>
            </Rise>

            <Rise i={i++}>
              <View style={[styles.card, styles.result, tooMuch && { borderColor: alpha(Colors.expense, 0.5) }]}>
                <AppText variant="label">GÜNLÜK HARCAMA HAKKIN</AppText>
                <AppText style={[styles.huge, { color: tooMuch ? Colors.expense : Colors.income }]} numberOfLines={1} adjustsFontSizeToFit>
                  {tooMuch ? `−${tl(-left)}` : tl(Math.max(0, daily))}
                </AppText>
                <AppText style={styles.body}>
                  {tooMuch
                    ? 'Bu birikimle dönem eksiye düşüyor. Birikimi azalt ya da harcamaları kıs.'
                    : `Maaşa ${base.daysLeft} gün kaldı; dönem için ${tl(left)} harcayabilirsin. Ana sayfada her gün güncellenir.`}
                </AppText>
              </View>
            </Rise>

            <Button title={current ? 'Planı güncelle' : 'Planı kaydet'} disabled={bad || busy} onPress={save} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, value, color, strong }: { label: string; value: string; color?: string; strong?: boolean }) {
  return (
    <View style={styles.rowLine}>
      <AppText style={[styles.rowLabel, strong && { color: Colors.text, fontFamily: Fonts.semibold }]}>{label}</AppText>
      <AppText style={[styles.rowValue, color ? { color } : null]}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 20, gap: 14, paddingBottom: 40 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  lead: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  card: { padding: 18, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10, overflow: 'hidden' },
  saveCard: { borderWidth: 1, borderColor: alpha(Gold.light, 0.3) },
  result: { borderWidth: 1, borderColor: alpha(Colors.income, 0.3), gap: 6 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontFamily: Fonts.bold, fontSize: 18 },
  sub: { fontSize: 13, lineHeight: 18, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, lineHeight: 20, color: Colors.textSecondary },
  linkBtn: { minHeight: 32, justifyContent: 'center' },
  link: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface2 },
  dayWide: { width: 86 },
  daySel: { backgroundColor: Colors.accent },
  dayText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  dayTextSel: { color: Colors.onAccent, fontFamily: Fonts.bold },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.line },
  rowLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontSize: 15, color: Colors.textSecondary },
  rowValue: { fontFamily: Fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'] },
  fixedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 },
  fixedLabel: { flex: 1, fontSize: 14 },
  fixedDate: { fontSize: 12, color: Colors.textSecondary },
  fixedValue: { fontFamily: Fonts.semibold, fontSize: 14, fontVariant: ['tabular-nums'], minWidth: 84, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 6, justifyContent: 'center', borderRadius: 14, backgroundColor: Colors.surface2, borderWidth: 1, borderColor: Colors.line },
  chipSel: { borderColor: Colors.accent, backgroundColor: alpha(Colors.accent, 0.12) },
  chipText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  chipSub: { fontSize: 12, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  inputBox: { height: 52, paddingHorizontal: 14, borderRadius: 14, backgroundColor: Colors.surface2, borderWidth: 1, borderColor: Colors.line, flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputLabel: { fontSize: 14, color: Colors.textSecondary },
  input: { flex: 1, minWidth: 0, height: 50, color: Colors.text, fontFamily: Fonts.bold, fontSize: 18, textAlign: 'right', fontVariant: ['tabular-nums'] },
  error: { fontSize: 13, color: Colors.expense },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  huge: { fontFamily: Fonts.light, fontSize: 44, lineHeight: 52, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
});
