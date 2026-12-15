import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText, Button } from '@/components/ui';
import { DEFAULT_ICON, ICON_CHOICES, labelTaken } from '@/constants/categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useCategories } from '@/hooks/use-categories';
import type { EntryKind } from '@/lib/ledger';
import { useAppState } from '@/state/app-state';

const MAX_LABEL = 24;
const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export default function KategoriDuzenleScreen() {
  return (
    <RequireUnlocked>
      <KategoriDuzenle />
    </RequireUnlocked>
  );
}

/** Yeni kategori (`?kind=gider`) ya da kullanıcı kategorisini düzenleme (`?id=`). */
function KategoriDuzenle() {
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const index = useCategories();
  const { addCategory, updateCategory, removeCategory } = useAppState();
  const editing = params.id ? index.custom.find((c) => c.id === params.id) : undefined;

  const [kind, setKind] = useState<EntryKind>(editing ? (editing.kind as EntryKind) : params.kind === 'gelir' ? 'gelir' : 'gider');
  const [label, setLabel] = useState(editing?.label ?? '');
  const [icon, setIcon] = useState(editing?.icon ?? DEFAULT_ICON);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (params.id && !editing) {
    return (
      <SafeAreaView style={[styles.root, { padding: 20, gap: 12 }]}>
        <AppText variant="heading">Kategori bulunamadı</AppText>
        <Button title="Geri" kind="ghost" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const name = label.trim().replace(/\s+/g, ' ');
  const taken = name.length > 0 && labelTaken(index, kind, name, editing?.id);
  const canSave = !busy && name.length > 0 && !taken;

  const save = async () => {
    if (!canSave) return;
    setBusy(true);
    if (editing) await updateCategory({ ...editing, label: name, icon });
    else await addCategory({ kind, label: name, icon });
    router.back();
  };

  const toggleArchive = async () => {
    if (!editing) return;
    setBusy(true);
    await updateCategory({ ...editing, archived: !editing.archived });
    router.back();
  };

  const remove = async () => {
    if (!editing) return;
    setBusy(true);
    const r = await removeCategory(editing.id);
    if (r === 'archived') {
      setBusy(false);
      setConfirmDelete(false);
      setError('Bu kategori işlemlerde kullanıldığı için silinmedi, gizlendi. Eski işlemlerde adı görünmeye devam eder.');
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.back}>
            <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
          </Pressable>
          <AppText variant="heading" accessibilityRole="header">
            {editing ? 'Kategoriyi düzenle' : 'Yeni kategori'}
          </AppText>

          {!editing && (
            <View style={styles.segment} accessibilityRole="radiogroup">
              {(['gider', 'gelir'] as const).map((k) => (
                <Pressable key={k} accessibilityRole="radio" aria-checked={kind === k} onPress={() => setKind(k)} style={[styles.segItem, kind === k && styles.segOn]}>
                  <AppText style={[styles.segText, kind === k && styles.segTextOn]}>{k === 'gider' ? 'Gider' : 'Gelir'}</AppText>
                </Pressable>
              ))}
            </View>
          )}

          <AppText variant="label" nativeID="katAdLabel">
            ADI
          </AppText>
          <TextInput
            accessibilityLabelledBy="katAdLabel"
            accessibilityLabel="Kategori adı"
            value={label}
            onChangeText={setLabel}
            maxLength={MAX_LABEL}
            autoFocus={!editing}
            placeholder={kind === 'gider' ? 'örn. Kedi maması' : 'örn. Serbest iş'}
            placeholderTextColor={Colors.line}
            selectionColor={Colors.accent}
            style={[styles.input, noWebOutline]}
          />
          {taken ? <AppText style={styles.error}>Bu adla bir {kind} kategorisi zaten var.</AppText> : null}

          <AppText variant="label">SİMGE</AppText>
          <View style={styles.icons} accessibilityRole="radiogroup" accessibilityLabel="Simge">
            {ICON_CHOICES.map((d, i) => {
              const on = d === icon;
              return (
                <Pressable
                  key={d}
                  accessibilityRole="radio"
                  aria-checked={on}
                  accessibilityLabel={`Simge ${i + 1}`}
                  onPress={() => setIcon(d)}
                  style={[styles.iconItem, on && styles.iconOn]}>
                  <LineIcon d={d} size={20} color={on ? Colors.onAccent : Colors.accent} />
                </Pressable>
              );
            })}
          </View>

          {error ? <AppText style={styles.note}>{error}</AppText> : null}

          <View style={{ flex: 1, minHeight: 16 }} />
          {confirmDelete ? (
            <View style={styles.confirm}>
              <AppText style={{ flex: 1 }}>Kategori silinsin mi?</AppText>
              <Button kind="ghost" title="Vazgeç" onPress={() => setConfirmDelete(false)} />
              <Pressable accessibilityRole="button" onPress={remove} disabled={busy} style={styles.deleteBtn}>
                <AppText style={styles.deleteText}>Sil</AppText>
              </Pressable>
            </View>
          ) : (
            <>
              <Button title="Kaydet" disabled={!canSave} onPress={save} />
              {editing && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button title={editing.archived ? 'Yeniden göster' : 'Gizle'} kind="ghost" onPress={toggleArchive} style={{ flex: 1 }} />
                  <Button title="Sil" kind="ghost" onPress={() => setConfirmDelete(true)} style={{ flex: 1 }} />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { flexGrow: 1, padding: 20, gap: 12 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.button, backgroundColor: Colors.surface1, gap: 2 },
  segItem: { flex: 1, height: 38, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.surface2 },
  segText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  segTextOn: { color: Colors.text, fontFamily: Fonts.bold },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: Radius.button,
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.line,
    color: Colors.text,
    fontFamily: Fonts.semibold,
    fontSize: 16,
  },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconItem: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, alignItems: 'center', justifyContent: 'center' },
  iconOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  error: { fontSize: 13, color: Colors.expense },
  note: { fontSize: 13, lineHeight: 19, color: Colors.warning },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 },
  deleteBtn: { height: 48, paddingHorizontal: 22, borderRadius: Radius.button, backgroundColor: Colors.expense, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
});
