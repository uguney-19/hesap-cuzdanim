import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { ASSETS, assetDef, parseUnits, unitsToText } from '@/lib/assets';
import { unitsValueKurus } from '@/lib/ledger';
import { formatPlain, parseTL } from '@/lib/money';
import { useMoney } from '@/hooks/use-money';
import { requestPermission } from '@/notify/notify';
import { useAppState, type Account, type AccountType } from '@/state/app-state';

const TYPES: { id: AccountType; label: string; name: string; amountLabel: string }[] = [
  { id: 'banka', label: 'Banka hesabı', name: 'Vadesiz', amountLabel: 'GÜNCEL BAKİYE' },
  { id: 'kart', label: 'Kredi kartı', name: 'Kredi kartım', amountLabel: 'KART LİMİTİ' },
  { id: 'nakit', label: 'Nakit cüzdan', name: 'Cüzdan', amountLabel: 'ELİNDEKİ NAKİT' },
  { id: 'altin', label: 'Altın ve döviz', name: 'Gram altın', amountLabel: 'GÜNCEL DEĞER' },
];

/** Web'de tarayıcının kendi odak halkası yerine altın kenarlık görünsün (RN tipleri 'none' değerini tanımıyor). */
const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

/** "" → null (boş), 1-31 → sayı, başka → undefined (geçersiz). */
function parseDay(v: string): number | null | undefined {
  if (v.trim() === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined;
}

/** Düzenlemede tutar alanının ilk metni: 186350,5 → "186.350,50". */
const amountText = (kurus: number) => formatPlain(kurus / 100);

/**
 * `onboarding`: kurulumun 2. adımı. `add`: sonradan hesap ekleme (geri tuşlu).
 * `edit`: ad ve açılış tutarı/limit değişir; tür değişmez (kartın borç mantığı başka).
 */
export function AccountForm({ mode, account }: { mode: 'onboarding' | 'add' | 'edit'; account?: Account }) {
  const { addAccount, updateAccount, allowLeave, prices, refreshPrices } = useAppState();
  const { formatTL } = useMoney();
  const editing = mode === 'edit' && account ? account : null;
  // Altın/döviz: izlenen varlık (null = eski usul, TL ile tutulan hesap).
  const [asset, setAsset] = useState<string | null>(editing ? (editing.asset ?? null) : 'gram');
  const [units, setUnits] = useState(editing?.openingUnitsMilli ? unitsToText(editing.openingUnitsMilli) : '');
  const [type, setType] = useState<AccountType>(editing?.type ?? 'banka');
  const [name, setName] = useState(editing?.name ?? 'Vadesiz');
  const [nameTouched, setNameTouched] = useState(!!editing);
  const [amount, setAmount] = useState(editing ? amountText(editing.openingKurus) : '');
  const [statementDay, setStatementDay] = useState(editing?.statementDay ? String(editing.statementDay) : '');
  const [dueDay, setDueDay] = useState(editing?.dueDay ? String(editing.dueDay) : '');
  const [dueTouched, setDueTouched] = useState(!!editing?.dueDay);
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState<'ad' | 'tutar' | 'kesim' | 'odeme' | 'miktar' | null>(null);
  const current = TYPES.find((t) => t.id === type)!;
  const def = type === 'altin' ? assetDef(asset) : null;
  const unitsMilli = units.trim() === '' ? 0 : parseUnits(units, def?.decimals ?? 3);
  const price = def ? prices[def.code] : undefined;
  const liveKurus = price && unitsMilli ? unitsValueKurus(unitsMilli, price) : null;
  // Varlık hesabında tutar alanı alış maliyetidir ve boş bırakılabilir (bugünkü değer kullanılır).
  const value = def && amount.trim() === '' ? 0 : parseTL(amount);
  const kesim = parseDay(statementDay);
  const odeme = parseDay(dueDay);
  const daysValid = type !== 'kart' || (kesim !== undefined && odeme !== undefined && (kesim === null) === (odeme === null));
  const valid = name.trim().length > 0 && value !== null && daysValid && (!def || unitsMilli !== null);

  // Seçilen varlığın fiyatı (güncel değeri göstermek için); yalnızca altın/döviz seçiliyken.
  const code = def?.code;
  useEffect(() => {
    if (code) refreshPrices({ codes: [code] });
  }, [code, refreshPrices]);

  const pickAsset = (c: string | null) => {
    setAsset(c);
    if (!nameTouched) setName(assetDef(c)?.defaultName ?? 'Altın');
  };

  const onStatementDay = (v: string) => {
    setStatementDay(v);
    const k = parseDay(v);
    // Son ödeme çoğunlukla kesimden 10 gün sonra; kullanıcı yazmadıysa öner.
    if (!dueTouched) setDueDay(k ? String(k + 10 > 30 ? k + 10 - 30 : k + 10) : '');
  };
  const onboarding = mode === 'onboarding';

  const pick = (t: (typeof TYPES)[number]) => {
    setType(t.id);
    if (!nameTouched) setName(t.id === 'altin' ? (assetDef(asset)?.defaultName ?? t.name) : t.name);
  };

  const done = () => {
    if (!onboarding) return router.back();
    // Kurulumun sonunda bir kez: kart ödemelerini hatırlatabilmek için bildirim izni (Android 13+ sorar).
    allowLeave();
    requestPermission().catch(() => {});
    router.replace('/ana-sayfa');
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.progress}>
            {onboarding ? (
              <>
                <View style={[styles.bar, styles.barOn]} />
                <View style={[styles.bar, styles.barOn]} />
                <AppText style={styles.step}>Adım 2 / 2</AppText>
              </>
            ) : (
              <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
                <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
              </Pressable>
            )}
          </View>

          <AppText variant="heading" accessibilityRole="header" style={{ marginTop: 14 }}>
            {onboarding ? 'İlk hesabını ekle' : editing ? 'Hesabı düzenle' : 'Hesap ekle'}
          </AppText>
          {onboarding && <AppText variant="secondary" style={{ marginTop: 6 }}>Bir tane yeter. Diğerlerini istediğin zaman eklersin.</AppText>}

          {editing ? (
            <View style={[styles.type, styles.typeFixed]}>
              <View style={styles.typeIcon}>
                <LineIcon d={IconPaths[type]} color={Colors.accent} />
              </View>
              <AppText style={styles.typeLabel}>{current.label}</AppText>
            </View>
          ) : (
            <View style={styles.grid}>
              {TYPES.map((t) => {
                const sel = t.id === type;
                return (
                  <Pressable key={t.id} accessibilityRole="radio" aria-checked={sel} onPress={() => pick(t)} style={[styles.type, sel && styles.typeSel]}>
                    <View style={styles.typeIcon}>
                      <LineIcon d={IconPaths[t.id]} color={Colors.accent} />
                    </View>
                    <AppText style={styles.typeLabel}>{t.label}</AppText>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.field}>
            <AppText variant="label" nativeID="adLabel">HESAP ADI</AppText>
            <TextInput
              accessibilityLabelledBy="adLabel"
              value={name}
              onChangeText={(v) => {
                setNameTouched(true);
                setName(v);
              }}
              onFocus={() => setFocus('ad')}
              onBlur={() => setFocus(null)}
              style={[styles.input, noWebOutline, focus === 'ad' && styles.focused]}
              selectionColor={Colors.accent}
            />
          </View>
          {type === 'altin' && !editing && (
            <View style={styles.field}>
              <AppText variant="label">NE TUTUYORSUN?</AppText>
              <View style={styles.chips}>
                {ASSETS.map((a) => (
                  <Chip key={a.code} label={a.short} selected={asset === a.code} onPress={() => pickAsset(a.code)} />
                ))}
                <Chip label="Diğer (TL ile)" selected={asset === null} onPress={() => pickAsset(null)} />
              </View>
              {def && <AppText style={styles.hint}>{def.label}{price ? ` · 1 ${def.unit} ≈ ${formatTL(price, price < 100 ? 2 : 0)}` : ''}</AppText>}
              {!def && <AppText style={styles.hint}>Fiyatı takip edilmez; değeri TL olarak sen girersin.</AppText>}
            </View>
          )}
          {editing && def && (
            <AppText style={[styles.hint, { marginTop: 8 }]}>{def.label}. Varlık türü sonradan değişmez.</AppText>
          )}

          {def && (
            <View style={styles.field}>
              <AppText variant="label" nativeID="miktarLabel">{editing ? 'AÇILIŞTAKİ MİKTAR' : 'ŞU AN ELİNDEKİ MİKTAR'}</AppText>
              <View style={[styles.input, styles.amountBox, focus === 'miktar' && styles.focused]}>
                <TextInput
                  accessibilityLabelledBy="miktarLabel"
                  value={units}
                  onChangeText={setUnits}
                  onFocus={() => setFocus('miktar')}
                  onBlur={() => setFocus(null)}
                  keyboardType={def.decimals > 0 ? 'decimal-pad' : 'number-pad'}
                  placeholder="0"
                  placeholderTextColor={Colors.line}
                  selectionColor={Colors.accent}
                  style={[styles.amountInput, noWebOutline]}
                />
                <AppText style={styles.currency}>{def.unit}</AppText>
              </View>
              {unitsMilli === null && (
                <AppText style={styles.error}>{def.decimals === 0 ? 'Adedi tam sayı olarak gir.' : `En çok ${def.decimals} ondalıkla gir (örn. 2,5).`}</AppText>
              )}
              {liveKurus !== null && <AppText style={styles.hint}>Bugünkü değeri ≈ {formatTL(liveKurus / 100)}</AppText>}
            </View>
          )}

          <View style={styles.field}>
            <AppText variant="label" nativeID="tutarLabel">
              {def ? 'ALIŞ MALİYETİ (TOPLAM)' : editing && type !== 'kart' ? 'AÇILIŞ BAKİYESİ' : current.amountLabel}
            </AppText>
            <View style={[styles.input, styles.amountBox, focus === 'tutar' && styles.focused]}>
              <TextInput
                accessibilityLabelledBy="tutarLabel"
                value={amount}
                onChangeText={setAmount}
                onFocus={() => setFocus('tutar')}
                onBlur={() => setFocus(null)}
                keyboardType="decimal-pad"
                placeholder={def && liveKurus !== null ? formatPlain(liveKurus / 100) : '0,00'}
                placeholderTextColor={Colors.line}
                selectionColor={Colors.accent}
                style={[styles.amountInput, noWebOutline]}
              />
              <AppText style={styles.currency}>₺</AppText>
            </View>
            {amount !== '' && value === null && <AppText style={styles.error}>Tutarı 12.450,75 biçiminde gir.</AppText>}
            {type === 'kart' && (
              <View style={styles.dayRow}>
                <View style={styles.dayField}>
                  <AppText variant="label" nativeID="kesimLabel">HESAP KESİM GÜNÜ</AppText>
                  <TextInput
                    accessibilityLabelledBy="kesimLabel"
                    value={statementDay}
                    onChangeText={onStatementDay}
                    onFocus={() => setFocus('kesim')}
                    onBlur={() => setFocus(null)}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="örn. 28"
                    placeholderTextColor={Colors.line}
                    selectionColor={Colors.accent}
                    style={[styles.input, noWebOutline, focus === 'kesim' && styles.focused]}
                  />
                </View>
                <View style={styles.dayField}>
                  <AppText variant="label" nativeID="odemeLabel">SON ÖDEME GÜNÜ</AppText>
                  <TextInput
                    accessibilityLabelledBy="odemeLabel"
                    value={dueDay}
                    onChangeText={(v) => {
                      setDueTouched(true);
                      setDueDay(v);
                    }}
                    onFocus={() => setFocus('odeme')}
                    onBlur={() => setFocus(null)}
                    keyboardType="number-pad"
                    maxLength={2}
                    placeholder="örn. 7"
                    placeholderTextColor={Colors.line}
                    selectionColor={Colors.accent}
                    style={[styles.input, noWebOutline, focus === 'odeme' && styles.focused]}
                  />
                </View>
              </View>
            )}
            {type === 'kart' && !daysValid && <AppText style={styles.error}>Günleri 1 ile 31 arasında gir, ikisini birlikte.</AppText>}
            {type === 'kart' && daysValid && (
              <AppText style={styles.hint}>Ekstrende yazar. Ödeme takvimi ve &quot;Bugün hangi kartla?&quot; bu günlerle çalışır; sonra da ekleyebilirsin.</AppText>
            )}
            {def && (
              <AppText style={styles.hint}>
                Kâr/zarar bununla hesaplanır. Bilmiyorsan boş bırak, bugünkü değer yazılır. Sonraki alış ve satışları &quot;Al&quot; ve &quot;Sat&quot; ile eklersin.
              </AppText>
            )}
            {editing && type !== 'kart' && !def && (
              <AppText style={styles.hint}>Hesabı eklediğin günkü bakiye. Sonraki işlemler bunun üstüne eklenir.</AppText>
            )}
          </View>

          {!editing && (
            <View style={styles.note}>
              <LineIcon d={IconPaths.bilgi} color={Colors.info} />
              <AppText style={styles.noteText}>Banka şifren ya da SMS iznin istenmez. Tutarları sen girersin.</AppText>
            </View>
          )}
        </ScrollView>

        <View style={styles.footer}>
          <Button
            title={onboarding ? 'Hesabı ekle ve başla' : editing ? 'Kaydet' : 'Hesabı ekle'}
            disabled={!valid || saving}
            onPress={async () => {
              setSaving(true);
              const typed = Math.round((value ?? 0) * 100);
              const openingKurus = def && amount.trim() === '' ? (liveKurus ?? 0) : typed;
              const openingUnitsMilli = def ? (unitsMilli ?? 0) : null;
              const days = type === 'kart' ? { statementDay: kesim ?? null, dueDay: odeme ?? null } : { statementDay: null, dueDay: null };
              if (editing) await updateAccount({ id: editing.id, name: name.trim(), openingKurus, openingUnitsMilli, ...days });
              else await addAccount({ type, name: name.trim(), openingKurus, ...days, asset: def?.code ?? null, openingUnitsMilli });
              done();
            }}
          />
          {onboarding && <Button kind="ghost" title="Şimdilik atla" onPress={done} />}
          {onboarding && <Button kind="ghost" title="Yedeğim var, geri yükle" onPress={() => router.push('/yedek-yukle')} />}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="radio" aria-checked={selected} onPress={onPress} style={[styles.chip, selected && styles.chipSel]}>
      <AppText style={[styles.chipText, selected && { color: Colors.text }]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 20, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line },
  chipSel: { backgroundColor: Colors.surface2, borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  root: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: 20, paddingBottom: 16 },
  progress: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 24, height: 4, borderRadius: 2, backgroundColor: Colors.line },
  barOn: { backgroundColor: Colors.accent },
  step: { marginLeft: 'auto', fontFamily: Fonts.semibold, fontSize: 13, color: Colors.textSecondary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 },
  type: { width: '48.5%', height: 84, padding: 12, borderRadius: 16, backgroundColor: Colors.surface1, borderWidth: 1.5, borderColor: Colors.line, justifyContent: 'space-between' },
  typeFixed: { width: '100%', marginTop: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12, height: 60 },
  dayRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  dayField: { flex: 1, gap: 6 },
  hint: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  typeSel: { backgroundColor: Colors.surface2, borderColor: Colors.accent },
  typeIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  typeLabel: { fontFamily: Fonts.semibold, fontSize: 14 },
  field: { marginTop: 18, gap: 6 },
  input: { height: 50, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  focused: { borderColor: Colors.accent },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amountInput: { flex: 1, height: 48, color: Colors.text, fontFamily: Fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  currency: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary },
  error: { fontSize: 13, color: Colors.expense },
  note: { marginTop: 16, flexDirection: 'row', gap: 10, padding: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1 },
  noteText: { flex: 1, fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  footer: { paddingHorizontal: 20, paddingBottom: 8, gap: 6 },
});
