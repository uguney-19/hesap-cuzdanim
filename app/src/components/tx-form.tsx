import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { formatUnitPrice } from '@/components/asset-parts';
import { MonthCalendar } from '@/components/month-calendar';
import { AppText, Button, Toggle } from '@/components/ui';
import { ReceiptPhotoThumb, ReceiptPhotoViewer } from '@/components/receipt-photo-viewer';
import { useCategories } from '@/hooks/use-categories';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { assetDef, formatUnits, parseUnits, unitsToText } from '@/lib/assets';
import { installmentSplit, overdueInstallments } from '@/lib/card';
import {
  amountTextToKurus,
  dayLabel,
  displayAmountText,
  kurusToAmountText,
  lastUsedAccountId,
  localDate,
  pressAmountKey,
  recentCategories,
  shiftDay,
  transferDefaults,
  TRANSFER_CATEGORY,
  unitsValueKurus,
  type EntryKind,
  type TxKind,
} from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import type { ReceiptPhoto } from '@/storage/receipt-photos';
import { useAppState, type Account, type Transaction } from '@/state/app-state';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'sil'];
const INSTALLMENT_OPTIONS = [1, 2, 3, 4, 5, 6, 9, 12, 18, 24];
const KINDS: { id: TxKind; label: string }[] = [
  { id: 'gider', label: 'Gider' },
  { id: 'gelir', label: 'Gelir' },
  { id: 'transfer', label: 'Transfer' },
];

/** Web'de tarayıcının odak halkası yerine kendi kenarlığımız. */
const noWebOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

type Panel = 'tuslar' | 'tarih' | 'not' | 'taksit' | 'miktar';

/**
 * Hızlı giriş ve düzenleme (docs/03): önce tutar, sonra kategori, sonra kaydet.
 * Tarih ve not isteğe bağlı; varsayılanı bugün ve boş, 3 dokunuşu bozmaz.
 */
export type TxFormPreset = { kind?: TxKind; accountId?: string; toId?: string };

export function TxForm({ editing, preset }: { editing?: Transaction; preset?: TxFormPreset }) {
  const { categoryById, of: categoriesOf } = useCategories();
  const { formatTL } = useMoney();
  const {
    accounts,
    transactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    receiptPhoto,
    removeReceiptPhoto,
    prices,
  } = useAppState();
  const today = localDate();
  const tDefaults = transferDefaults(transactions, accounts);
  const valid = (id?: string | null) => (id && accounts.some((a) => a.id === id) ? id : undefined);
  const presetAccount = valid(preset?.accountId);
  const presetTo = valid(preset?.toId);
  const initialKind: TxKind = editing?.kind ?? preset?.kind ?? 'gider';

  const [kind, setKind] = useState<TxKind>(initialKind);
  const [amount, setAmount] = useState(editing ? kurusToAmountText(editing.amountKurus) : '');
  const [category, setCategory] = useState<string | null>(editing && editing.kind !== 'transfer' ? editing.category : null);
  const [accountId, setAccountId] = useState(
    editing?.accountId ?? presetAccount ?? lastUsedAccountId(transactions, accounts, initialKind === 'gelir' ? 'gelir' : 'gider'),
  );
  const [accountPicked, setAccountPicked] = useState(!!editing || !!presetAccount);
  const [fromId, setFromId] = useState(() => {
    if (editing?.kind === 'transfer') return editing.accountId;
    if (presetTo) return presetAccount ?? (tDefaults.from !== presetTo ? tDefaults.from : accounts.find((a) => a.id !== presetTo && a.type !== 'kart')?.id ?? accounts.find((a) => a.id !== presetTo)?.id ?? null);
    return presetAccount ?? tDefaults.from;
  });
  const [toId, setToId] = useState(() => {
    if (editing?.kind === 'transfer') return editing.toAccountId;
    if (presetTo) return presetTo;
    if (presetAccount) return tDefaults.to !== presetAccount ? tDefaults.to : accounts.find((a) => a.id !== presetAccount)?.id ?? null;
    return tDefaults.to;
  });
  const [date, setDate] = useState(editing?.date ?? today);
  const [note, setNote] = useState(editing?.note ?? '');
  const [installments, setInstallments] = useState(editing?.installments ?? 1);
  const [repeat, setRepeat] = useState(false);
  // Geçmiş tarihli kart harcaması: son ödeme günü geçmiş taksitler uygulama dışında ödenmiş sayılır (varsayılan açık).
  const [paidOn, setPaidOn] = useState(editing ? (editing.paidInstallments ?? 0) > 0 : true);
  const [unitsText, setUnitsText] = useState(editing?.unitsMilli ? unitsToText(editing.unitsMilli) : '');
  // Al/Sat düğmesiyle açıldıysa önce miktar sorulur.
  const presetAsset = [presetAccount, presetTo].some((id) => !!accounts.find((a) => a.id === id)?.asset);
  const [panel, setPanel] = useState<Panel>(!editing && presetAsset ? 'miktar' : 'tuslar');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  // Eski sürümlerde fişle birlikte saklanan görüntü: düzenlemede gösterilir, silinebilir.
  const [hasSavedPhoto, setHasSavedPhoto] = useState(!!editing?.hasPhoto);
  const [savedPhoto, setSavedPhoto] = useState<ReceiptPhoto | null>(null);
  const [viewer, setViewer] = useState(false);
  const { width } = useWindowDimensions();
  const catWidth = Math.floor((Math.min(width, 520) - 40 - 16) / 3);

  const transfer = kind === 'transfer';
  const entryKind: EntryKind = kind === 'gelir' ? 'gelir' : 'gider';
  const defaults = categoriesOf(entryKind).map((c) => c.id);
  const quick = recentCategories(transactions, entryKind, defaults, 6);
  const [showAll, setShowAll] = useState(!!category && !quick.includes(category));
  // Düzenlenen işlemin kategorisi gizlenmiş olabilir: yine de seçili görünsün.
  const shown = [...(showAll ? defaults : quick), ...(category && !defaults.includes(category) && !transfer ? [category] : [])];

  const kurus = amountTextToKurus(amount);
  // Taksit yalnızca kartla giderde; başka hesaba geçince peşin sayılır.
  const canInstall = kind === 'gider' && accounts.find((a) => a.id === accountId)?.type === 'kart';
  const effInstallments = canInstall ? installments : 1;
  const installmentText = (n: number) => (n === 1 ? 'Peşin' : `${n} taksit`);
  // Artan kuruşlar ilk taksitte (bankalar gibi): "İlk taksit 5.555,48 · sonra 8 × 5.555,44".
  const installmentPreview = (total: number, n: number) => {
    const { firstKurus, restKurus } = installmentSplit(total, n);
    if (firstKurus === restKurus) return `${n} × ${formatTL(restKurus / 100)}`;
    return `İlk taksit ${formatTL(firstKurus / 100)} · sonra ${n - 1} × ${formatTL(restKurus / 100)}`;
  };
  const card = canInstall ? accounts.find((a) => a.id === accountId) : undefined;
  const overdue = card ? overdueInstallments(card, date, effInstallments, today) : 0;
  // Düzenlemede tarih/taksit/kart aynı kaldıysa kayıttaki sayı korunur (o gün geçmiş olanlar); değiştiyse bugüne göre yeniden.
  const sameShape = !!editing && editing.date === date && editing.installments === effInstallments && editing.accountId === accountId;
  const paidTitle = effInstallments === 1 ? 'Bu harcama ödendi' : overdue === effInstallments ? 'Tüm taksitler ödendi' : 'Geçmiş taksitler ödendi';
  const paidInstallments = overdue === 0 || !paidOn ? 0 : sameShape && (editing!.paidInstallments ?? 0) > 0 ? editing!.paidInstallments! : overdue;
  // Tekrar: yalnızca yeni gider/gelirde (taksitli harcama tekrarlanmaz). Kurallar Planla'dan yönetilir.
  const canRepeat = !editing && kind !== 'transfer' && effInstallments === 1;
  // Altın/döviz hesabına dokunan işlemde el değiştiren miktar da girilir (transferde varlık tarafı esas).
  const byId = (id: string | null) => accounts.find((a) => a.id === id);
  const assetAccount = transfer ? [byId(toId), byId(fromId)].find((a) => a?.asset) : byId(accountId)?.asset ? byId(accountId) : undefined;
  const asset = assetDef(assetAccount?.asset);
  const unitsMilli = asset ? parseUnits(unitsText, asset.decimals) : null;
  const unitPrice = asset ? prices[asset.code] : undefined;
  const suggestKurus = unitsMilli && unitPrice ? unitsValueKurus(unitsMilli, unitPrice) : null;
  // Tutar güncel değerden çok saparsa büyük ihtimalle toplam yerine birim fiyat (ya da fazladan sıfır) yazılmıştır.
  const priceOff = suggestKurus && kurus > 0 ? kurus / suggestKurus : null;
  const priceWarn = priceOff !== null && (priceOff < 0.65 || priceOff > 1.35);
  const canSave =
    !saving &&
    kurus > 0 &&
    (!asset || unitsMilli !== null) &&
    (transfer ? !!fromId && !!toId && fromId !== toId : category !== null && accountId !== null);

  const switchKind = (k: TxKind) => {
    if (k === kind) return;
    setKind(k);
    setCategory(null);
    setShowAll(false);
    if (k !== 'transfer' && !accountPicked) setAccountId(lastUsedAccountId(transactions, accounts, k));
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const data = {
      accountId: transfer ? fromId! : accountId!,
      toAccountId: transfer ? toId! : null,
      kind,
      amountKurus: kurus,
      category: transfer ? TRANSFER_CATEGORY : category!,
      note: note.trim() || null,
      date,
      installments: effInstallments,
      paidInstallments: transfer ? 0 : paidInstallments,
      unitsMilli: asset ? unitsMilli : null,
    };
    if (editing) await updateTransaction({ ...editing, ...data, hasPhoto: hasSavedPhoto });
    else await addTransaction(data, { repeatMonthly: canRepeat && repeat });
    router.back();
  };

  const openPhoto = () => {
    setViewer(true);
    if (editing && !savedPhoto) void receiptPhoto(editing.id).then(setSavedPhoto);
  };
  const dropPhoto = async () => {
    setViewer(false);
    if (!editing) return;
    await removeReceiptPhoto(editing.id);
    setHasSavedPhoto(false);
    setSavedPhoto(null);
  };

  const remove = async () => {
    if (!editing) return;
    setSaving(true);
    await deleteTransaction(editing.id);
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

  const amountColor = transfer ? Colors.textSecondary : kind === 'gelir' ? Colors.income : Colors.expense;

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={() => router.back()} style={styles.iconBtn}>
            <LineIcon d={IconPaths.kapat} size={22} color={Colors.textSecondary} strokeWidth={1.8} />
          </Pressable>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {KINDS.map((k) => (
              <Pressable key={k.id} accessibilityRole="radio" aria-checked={kind === k.id} onPress={() => switchKind(k.id)} style={[styles.segItem, kind === k.id && styles.segOn]}>
                <AppText style={[styles.segText, kind === k.id && styles.segTextOn]}>{k.label}</AppText>
              </Pressable>
            ))}
          </View>
          {editing ? (
            <Pressable accessibilityRole="button" accessibilityLabel="İşlemi sil" onPress={() => setConfirmDelete(true)} style={styles.iconBtn}>
              <LineIcon d={IconPaths.cop} size={21} color={Colors.expense} />
            </Pressable>
          ) : (
            <View style={styles.iconBtn} />
          )}
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => setPanel('tuslar')} style={styles.amountRow} accessibilityLabel={`Tutar ${displayAmountText(amount)} lira`} accessibilityLiveRegion="polite">
            {!transfer && <AppText style={[styles.sign, { color: amountColor }]}>{kind === 'gelir' ? '+' : '−'}</AppText>}
            <AppText style={[styles.amount, !amount && { color: Colors.line }]} adjustsFontSizeToFit numberOfLines={1}>
              {displayAmountText(amount)}
            </AppText>
            <AppText style={styles.currency}>₺</AppText>
          </Pressable>
          {!!editing && hasSavedPhoto && <ReceiptPhotoThumb photo={savedPhoto} label="Fiş görüntüsü" onPress={openPhoto} />}
          {canRepeat && repeat && (
            <AppText style={styles.perInstall}>Her ayın {Number(date.slice(8, 10))}. günü otomatik eklenecek</AppText>
          )}
          {effInstallments > 1 && kurus > 0 && (
            <AppText style={styles.perInstall}>{installmentPreview(kurus, effInstallments)}</AppText>
          )}
          {asset && unitsMilli !== null && kurus > 0 && (
            <AppText style={styles.perInstall}>
              {formatUnits(unitsMilli, asset.code)} · birimi {formatUnitPrice(kurus / 100 / (unitsMilli / 1000), asset.code)}
            </AppText>
          )}
          {priceWarn && unitPrice !== undefined && (
            <AppText style={styles.priceWarn}>
              Bugün 1 {asset?.unit} ≈ {formatUnitPrice(unitPrice, asset?.code)}. Tutar alanına birim fiyatı değil, toplam tutarı yaz.
            </AppText>
          )}

          <View style={styles.metaRow}>
            <Chip icon={IconPaths.takvim} label={dayLabel(date, today)} on={panel === 'tarih'} onPress={() => setPanel(panel === 'tarih' ? 'tuslar' : 'tarih')} a11y="Tarih" />
            <Chip icon={IconPaths.kalem} label={note.trim() || 'Not ekle'} on={panel === 'not'} onPress={() => setPanel(panel === 'not' ? 'tuslar' : 'not')} a11y="Not" flex />
            {asset && (
              <Chip
                icon={IconPaths.altin}
                label={unitsMilli !== null ? formatUnits(unitsMilli, asset.code) : `Miktar (${asset.unit})`}
                on={panel === 'miktar' || unitsMilli === null}
                onPress={() => setPanel(panel === 'miktar' ? 'tuslar' : 'miktar')}
                a11y="Miktar"
              />
            )}
            {canInstall && (
              <Chip icon={IconPaths.kart} label={installmentText(installments)} on={panel === 'taksit'} onPress={() => setPanel(panel === 'taksit' ? 'tuslar' : 'taksit')} a11y="Taksit" />
            )}
            {canRepeat && (
              <Pressable
                accessibilityRole="switch"
                aria-checked={repeat}
                accessibilityLabel="Her ay tekrarla"
                onPress={() => setRepeat(!repeat)}
                style={[styles.chip, repeat && styles.chipOn]}>
                <LineIcon d={IconPaths.tekrar} size={15} color={repeat ? Colors.onAccent : Colors.accent} />
                <AppText style={[styles.chipText, repeat && { color: Colors.onAccent }]}>{repeat ? 'Her ay' : 'Tekrarla'}</AppText>
              </Pressable>
            )}
          </View>

          {overdue > 0 && (
            <View style={styles.paidRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={styles.paidTitle}>{paidTitle}</AppText>
                <AppText style={styles.paidSub}>
                  {paidOn
                    ? effInstallments === 1
                      ? 'Son ödeme günü geçti; kart borcuna eklenmez.'
                      : `Son ödeme günü geçmiş ${paidInstallments} taksit kart borcuna eklenmez.`
                    : 'Borçta kalır. Ödemeleri transfer olarak girdiysen kapalı bırak.'}
                </AppText>
              </View>
              <Toggle value={paidOn} onChange={setPaidOn} label={paidTitle} />
            </View>
          )}

          {transfer ? (
            accounts.length < 2 ? (
              <View style={styles.info}>
                <AppText variant="secondary">Transfer için en az iki hesap gerekir (ör. banka hesabından kart borcu ödemek için).</AppText>
                <Button kind="outline" title="Hesap ekle" onPress={() => router.replace('/hesap-ekle')} />
              </View>
            ) : (
              <>
                <AppText variant="label">NEREDEN</AppText>
                <AccountChips accounts={accounts} value={fromId} onChange={(id) => { setFromId(id); if (id === toId) setToId(fromId); }} />
                <AppText variant="label">NEREYE</AppText>
                <AccountChips accounts={accounts} value={toId} onChange={(id) => { setToId(id); if (id === fromId) setFromId(toId); }} />
              </>
            )
          ) : (
            <>
              {accounts.length > 1 && (
                <AccountChips accounts={accounts} value={accountId} onChange={(id) => { setAccountId(id); setAccountPicked(true); }} />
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
                {(showAll || defaults.length <= quick.length) && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Yeni kategori"
                    onPress={() => router.push({ pathname: '/kategori-duzenle', params: { kind: entryKind } })}
                    style={[styles.cat, styles.catNew, { width: catWidth }]}>
                    <LineIcon d="M12 5v14M5 12h14" size={18} color={Colors.textSecondary} />
                    <AppText style={[styles.catText, { color: Colors.textSecondary }]} numberOfLines={1}>Yeni kategori</AppText>
                  </Pressable>
                )}
              </View>
              {defaults.length > quick.length && (
                <Pressable accessibilityRole="button" onPress={() => setShowAll(!showAll)} style={styles.more}>
                  <AppText style={styles.moreText}>{showAll ? 'Daha az kategori' : 'Tüm kategoriler'}</AppText>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>

        {panel === 'tuslar' && (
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
        )}
        {panel === 'tarih' && (
          <View style={styles.panel}>
            <View style={styles.metaRow}>
              <Chip label="Bugün" on={date === today} onPress={() => { setDate(today); setPanel('tuslar'); }} />
              <Chip label="Dün" on={date === shiftDay(today, -1)} onPress={() => { setDate(shiftDay(today, -1)); setPanel('tuslar'); }} />
            </View>
            <MonthCalendar value={date} max={today} onChange={(d) => { setDate(d); setPanel('tuslar'); }} />
          </View>
        )}
        {panel === 'taksit' && canInstall && (
          <View style={styles.panel}>
            <AppText variant="label">TAKSİT</AppText>
            <View style={styles.installGrid} accessibilityRole="radiogroup">
              {INSTALLMENT_OPTIONS.map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  aria-checked={installments === n}
                  accessibilityLabel={installmentText(n)}
                  onPress={() => {
                    setInstallments(n);
                    setPanel('tuslar');
                  }}
                  style={[styles.installItem, installments === n && styles.chipOn]}>
                  <AppText style={[styles.chipText, installments === n && { color: Colors.onAccent }]}>{n === 1 ? 'Peşin' : `${n}`}</AppText>
                </Pressable>
              ))}
            </View>
            <AppText variant="secondary" style={{ fontSize: 13 }}>
              Tutarın tamamı limitten hemen düşer; her ay bir taksit ekstreye girer.
            </AppText>
          </View>
        )}
        {panel === 'miktar' && asset && (
          <View style={styles.panel}>
            <AppText variant="label" nativeID="miktarLabel">{`${asset.label.toLocaleUpperCase('tr-TR')} · MİKTAR`}</AppText>
            <View style={styles.unitsBox}>
              <TextInput
                autoFocus
                value={unitsText}
                onChangeText={setUnitsText}
                accessibilityLabelledBy="miktarLabel"
                keyboardType={asset.decimals > 0 ? 'decimal-pad' : 'number-pad'}
                placeholder="0"
                placeholderTextColor={Colors.textSecondary}
                returnKeyType="done"
                onSubmitEditing={() => setPanel('tuslar')}
                selectionColor={Colors.accent}
                style={[styles.unitsInput, noWebOutline]}
              />
              <AppText style={styles.unitsSuffix}>{asset.unit}</AppText>
            </View>
            {unitsText !== '' && unitsMilli === null && (
              <AppText style={{ fontSize: 13, color: Colors.expense }}>
                {asset.decimals === 0 ? 'Adedi tam sayı olarak gir.' : `En çok ${asset.decimals} ondalıkla gir (örn. 2,5).`}
              </AppText>
            )}
            {suggestKurus !== null && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setAmount(kurusToAmountText(suggestKurus));
                  setPanel('tuslar');
                }}
                style={styles.suggest}>
                <AppText style={styles.suggestText}>Güncel fiyatla {formatTL(suggestKurus / 100)} · tutara yaz</AppText>
              </Pressable>
            )}
            <AppText variant="secondary" style={{ fontSize: 13 }}>
              Tutar, ödediğin ya da eline geçen TL. Kâr/zarar bununla hesaplanır.
            </AppText>
          </View>
        )}
        {panel === 'not' && (
          <View style={styles.panel}>
            <TextInput
              autoFocus
              value={note}
              onChangeText={setNote}
              maxLength={80}
              placeholder="Örn. haftalık market"
              placeholderTextColor={Colors.textSecondary}
              accessibilityLabel="Not"
              returnKeyType="done"
              onSubmitEditing={() => setPanel('tuslar')}
              selectionColor={Colors.accent}
              style={[styles.noteInput, noWebOutline]}
            />
          </View>
        )}

        <View style={styles.footer}>
          {confirmDelete ? (
            <View style={styles.confirm}>
              <AppText style={{ flex: 1 }}>Bu işlem silinsin mi?</AppText>
              <Button kind="ghost" title="Vazgeç" onPress={() => setConfirmDelete(false)} />
              <Pressable accessibilityRole="button" onPress={remove} disabled={saving} style={styles.deleteBtn}>
                <AppText style={styles.deleteText}>Sil</AppText>
              </Pressable>
            </View>
          ) : panel === 'not' || panel === 'miktar' ? (
            <Button title="Tamam" onPress={() => setPanel('tuslar')} />
          ) : (
            <Button title="Kaydet" disabled={!canSave} onPress={save} />
          )}
        </View>
      </KeyboardAvoidingView>
      <ReceiptPhotoViewer
        visible={viewer}
        photo={savedPhoto}
        onClose={() => setViewer(false)}
        onDelete={dropPhoto}
        deleteLabel="Fiş görüntüsünü sil"
      />
    </SafeAreaView>
  );
}

function Chip({ icon, label, on, onPress, a11y, flex }: { icon?: string; label: string; on: boolean; onPress: () => void; a11y?: string; flex?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ? `${a11y}: ${label}` : label}
      aria-expanded={a11y ? on : undefined}
      onPress={onPress}
      style={[styles.chip, flex && { flexShrink: 1 }, on && styles.chipActive]}>
      {icon && <LineIcon d={icon} size={15} color={Colors.accent} />}
      <AppText style={styles.chipText} numberOfLines={1}>{label}</AppText>
    </Pressable>
  );
}

function AccountChips({ accounts, value, onChange }: { accounts: Account[]; value: string | null; onChange: (id: string) => void }) {
  // Hazır seçili hesap (Al/Sat, borç öde) sağda kalsa da görünsün: ilk yerleşimde ona kaydırılır.
  const scroll = useRef<ScrollViewInstance>(null);
  const scrolled = useRef(false);
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityRole="radiogroup">
      {accounts.map((a) => {
        const sel = a.id === value;
        return (
          <Pressable
            key={a.id}
            onLayout={
              sel
                ? (e) => {
                    if (scrolled.current) return;
                    scrolled.current = true;
                    const x = e.nativeEvent.layout.x;
                    if (x > 160) scroll.current?.scrollTo({ x: x - 40, animated: false });
                  }
                : undefined
            }
            accessibilityRole="radio" aria-checked={sel} onPress={() => onChange(a.id)} style={[styles.chip, sel && styles.chipOn]}>
            <LineIcon d={IconPaths[a.type]} size={15} color={sel ? Colors.onAccent : Colors.accent} />
            <AppText style={[styles.chipText, sel && { color: Colors.onAccent }]}>{a.name}</AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  center: { justifyContent: 'center', padding: 24, gap: 8 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.button, backgroundColor: Colors.surface1, gap: 2 },
  segItem: { height: 36, paddingHorizontal: 16, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: Colors.surface2 },
  segText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.textSecondary },
  segTextOn: { color: Colors.text, fontFamily: Fonts.bold },
  body: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6, paddingVertical: 2 },
  sign: { fontFamily: Fonts.light, fontSize: 34 },
  amount: { fontFamily: Fonts.light, fontSize: 52, lineHeight: 62, fontVariant: ['tabular-nums'], color: Colors.text, maxWidth: '78%' },
  currency: { fontFamily: Fonts.regular, fontSize: 26, color: Colors.textSecondary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  chips: { gap: 8 },
  chip: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipActive: { borderColor: Colors.accent },
  chipText: { fontFamily: Fonts.semibold, fontSize: 13 },
  info: { gap: 12, padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1 },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cat: { height: 64, borderRadius: 14, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  catOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  catNew: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  catText: { fontFamily: Fonts.semibold, fontSize: 12, textAlign: 'center' },
  more: { alignSelf: 'center', height: 36, justifyContent: 'center', paddingHorizontal: 12 },
  moreText: { fontFamily: Fonts.semibold, fontSize: 13, color: Colors.accent },
  pad: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, rowGap: 4 },
  key: { width: '33.33%', height: 50, borderRadius: Radius.button, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: Fonts.medium, fontSize: 24 },
  del: { fontSize: 22, color: Colors.textSecondary },
  panel: { paddingHorizontal: 20, gap: 8 },
  installGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  installItem: { width: 58, height: 44, borderRadius: 12, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1, alignItems: 'center', justifyContent: 'center' },
  paidRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: Radius.card, backgroundColor: Colors.surface1 },
  paidTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  paidSub: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  perInstall: { textAlign: 'center', marginTop: -8, fontSize: 14, color: Colors.textSecondary, fontVariant: ['tabular-nums'] },
  unitsBox: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.accent },
  unitsInput: { flex: 1, minWidth: 0, height: 52, color: Colors.text, fontFamily: Fonts.bold, fontSize: 22, fontVariant: ['tabular-nums'] },
  unitsSuffix: { fontFamily: Fonts.semibold, fontSize: 16, color: Colors.textSecondary },
  priceWarn: { fontSize: 13, color: Colors.expense, textAlign: 'center', marginTop: 4, paddingHorizontal: 16 },
  suggest: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: Radius.button, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.surface1 },
  suggestText: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.accent },
  noteInput: { height: 50, paddingHorizontal: 14, borderRadius: Radius.button, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.accent, color: Colors.text, fontFamily: Fonts.regular, fontSize: 16 },
  footer: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 8 },
  confirm: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 },
  deleteBtn: { height: 48, paddingHorizontal: 22, borderRadius: Radius.button, backgroundColor: Colors.expense, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
});
