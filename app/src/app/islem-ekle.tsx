import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { categoriesOf, categoryById } from '@/constants/categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { amountTextToKurus, displayAmountText, lastUsedAccountId, localDate, pressAmountKey, recentCategories, type TxKind } from '@/lib/ledger';
import { useAppState } from '@/state/app-state';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'sil'];

export default function IslemEkleScreen() {
  return (
    <RequireUnlocked>
      <IslemEkle />
    </RequireUnlocked>
  );
}

/** Hızlı giriş (docs/03): önce tutar, sonra kategori, sonra kaydet. Hesap son kullanılan. */
function IslemEkle() {
  const { accounts, transactions, addTransaction } = useAppState();
  const [kind, setKind] = useState<TxKind>('gider');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [accountId, setAccountId] = useState(() => lastUsedAccountId(transactions, accounts, 'gider'));
  const [accountPicked, setAccountPicked] = useState(false);
  const [saving, setSaving] = useState(false);
  const { width } = useWindowDimensions();
  const catWidth = Math.floor((Math.min(width, 520) - 40 - 16) / 3);

  const kurus = amountTextToKurus(amount);
  const defaults = categoriesOf(kind).map((c) => c.id);
  const quick = recentCategories(transactions, kind, defaults, 6);
  const shown = showAll ? defaults : quick;
  const canSave = kurus > 0 && category !== null && accountId !== null && !saving;

  const switchKind = (k: TxKind) => {
    setKind(k);
    setCategory(null);
    if (!accountPicked) setAccountId(lastUsedAccountId(transactions, accounts, k));
    setShowAll(false);
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    await addTransaction({ accountId: accountId!, kind, amountKurus: kurus, category: category!, note: null, date: localDate() });
    router.back();
  };

  if (accounts.length === 0) {
    return (
      <SafeAreaView style={[styles.root, styles.center]}>
        <AppText variant="heading" style={{ textAlign: 'center' }}>Önce bir hesap ekle</AppText>
        <AppText variant="secondary" style={{ textAlign: 'center' }}>İşlem bir hesaba ya da karta yazılır.</AppText>
        <Button title="Hesap ekle" onPress={() => router.replace('/hesap-ekle')} style={{ alignSelf: 'stretch', marginTop: 12 }} />
        <Button kind="ghost" title="Vazgeç" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => router.back()} style={styles.close}>
          <LineIcon d={IconPaths.kapat} size={22} color={Colors.textSecondary} strokeWidth={1.8} />
        </Pressable>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {(['gider', 'gelir'] as const).map((k) => (
            <Pressable
              key={k}
              accessibilityRole="radio"
              aria-checked={kind === k}
              onPress={() => switchKind(k)}
              style={[styles.segItem, kind === k && styles.segOn]}>
              <AppText style={[styles.segText, kind === k && styles.segTextOn]}>{k === 'gider' ? 'Gider' : 'Gelir'}</AppText>
            </Pressable>
          ))}
        </View>
        <View style={styles.close} />
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.amountRow} accessibilityLabel={`Tutar ${displayAmountText(amount)} lira`} accessibilityLiveRegion="polite">
          <AppText style={[styles.sign, { color: kind === 'gelir' ? Colors.income : Colors.expense }]}>{kind === 'gelir' ? '+' : '−'}</AppText>
          <AppText style={[styles.amount, !amount && { color: Colors.line }]} adjustsFontSizeToFit numberOfLines={1}>
            {displayAmountText(amount)}
          </AppText>
          <AppText style={styles.currency}>₺</AppText>
        </View>

        {accounts.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {accounts.map((a) => {
              const sel = a.id === accountId;
              return (
                <Pressable key={a.id} accessibilityRole="radio" aria-checked={sel} onPress={() => {
                    setAccountId(a.id);
                    setAccountPicked(true);
                  }} style={[styles.chip, sel && styles.chipOn]}>
                  <LineIcon d={IconPaths[a.type]} size={15} color={sel ? Colors.onAccent : Colors.accent} />
                  <AppText style={[styles.chipText, sel && { color: Colors.onAccent }]}>{a.name}</AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={styles.cats}>
          {shown.map((id) => {
            const c = categoryById(id);
            const sel = id === category;
            return (
              <Pressable key={id} accessibilityRole="radio" aria-checked={sel} onPress={() => setCategory(id)} style={[styles.cat, { width: catWidth }, sel && styles.catOn]}>
                <LineIcon d={c.icon} size={18} color={sel ? Colors.onAccent : Colors.accent} />
                <AppText style={[styles.catText, sel && { color: Colors.onAccent }]} numberOfLines={1}>{c.label}</AppText>
              </Pressable>
            );
          })}
        </View>
        {defaults.length > quick.length || showAll ? (
          <Pressable accessibilityRole="button" onPress={() => setShowAll(!showAll)} style={styles.more}>
            <AppText style={styles.moreText}>{showAll ? 'Daha az kategori' : 'Tüm kategoriler'}</AppText>
          </Pressable>
        ) : null}
      </ScrollView>

      <View style={styles.pad}>
        {KEYS.map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={k === 'sil' ? 'Sil' : k === ',' ? 'Virgül' : k}
            onPress={() => setAmount((a) => pressAmountKey(a, k))}
            onLongPress={k === 'sil' ? () => setAmount('') : undefined}
            style={({ pressed }) => [styles.key, pressed && { backgroundColor: Colors.surface2 }]}>
            <AppText style={k === 'sil' ? styles.del : styles.digit}>{k === 'sil' ? '⌫' : k}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.footer}>
        <Button title="Kaydet" disabled={!canSave} onPress={save} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { justifyContent: 'center', padding: 24, gap: 8 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.button, backgroundColor: Colors.surface1, gap: 4 },
  segItem: { height: 36, paddingHorizontal: 22, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.surface2 },
  segText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  segTextOn: { color: Colors.text, fontFamily: Fonts.bold },
  body: { paddingHorizontal: 20, gap: 14, paddingBottom: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  sign: { fontFamily: Fonts.light, fontSize: 34 },
  amount: { fontFamily: Fonts.light, fontSize: 52, lineHeight: 62, fontVariant: ['tabular-nums'], color: Colors.text, maxWidth: '78%' },
  currency: { fontFamily: Fonts.regular, fontSize: 26, color: Colors.textSecondary },
  chips: { gap: 8 },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 13 },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: { height: 64, borderRadius: 14, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  catOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  catText: { fontFamily: Fonts.semibold, fontSize: 12, textAlign: 'center' },
  more: { alignSelf: 'center', height: 36, justifyContent: 'center', paddingHorizontal: 12 },
  moreText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  pad: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, rowGap: 4 },
  key: { width: '33.33%', height: 50, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: Fonts.medium, fontSize: 24 },
  del: { fontSize: 22, color: Colors.textSecondary },
  footer: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 8 },
});
