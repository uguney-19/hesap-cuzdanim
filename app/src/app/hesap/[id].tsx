import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountBalance, CardLimit } from '@/components/account-balance';
import { formatPct, formatUnitPrice, FUND_NOTE, pctColor, PRICE_NOTE, updatedLabel } from '@/components/asset-parts';
import { RequireUnlocked } from '@/components/guards';
import { IconPaths, LineIcon } from '@/components/line-icon';
import { EmptyState, TxRow } from '@/components/tx-row';
import { AppText, Button } from '@/components/ui';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { cardCycle, daysBetween, futureInstallmentsKurus, relativeDays } from '@/lib/card';
import { assetDef, formatUnits, fundOf, holding, titleCaseTr } from '@/lib/assets';
import { balances, dayLabel, groupByDay, localDate, longDate, touchesAccount } from '@/lib/ledger';
import { useMoney } from '@/hooks/use-money';
import { useAppState, type Account, type AccountType } from '@/state/app-state';
import { usePremium } from '@/state/premium';

const TYPE_LABEL: Record<AccountType, string> = {
  banka: 'Banka hesabı',
  kart: 'Kredi kartı',
  nakit: 'Nakit cüzdan',
  altin: 'Altın, döviz, fon',
};

export default function HesapScreen() {
  return (
    <RequireUnlocked>
      <Hesap />
    </RequireUnlocked>
  );
}

function Hesap() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { accounts, transactions, deleteAccount, prices, priceCache } = useAppState();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const account = accounts.find((a) => a.id === id);
  if (!account) return deleting ? null : <Redirect href="/hesaplar" />;

  const bal = balances(accounts, transactions, prices)[account.id];
  const mine = transactions.filter((t) => touchesAccount(t, account.id));
  const kart = account.type === 'kart';
  const asset = assetDef(account.asset);
  // Fonda alt başlık TEFAS'taki adı (biliniyorsa): "Ak Portföy Yeni Teknolojiler ... Fonu".
  const fund = fundOf(account.asset);
  const fundTitle = fund ? priceCache.raw?.funds?.[fund]?.title : undefined;
  // Al/Sat'ta karşı hesap: ilk banka ya da nakit hesabı.
  const cashId = accounts.find((a) => a.type === 'banka' || a.type === 'nakit')?.id;

  const remove = async () => {
    setDeleting(true);
    router.back();
    await deleteAccount(account.id);
  };

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" onPress={() => router.back()} style={styles.iconBtn}>
          <LineIcon d={IconPaths.geri} size={22} color={Colors.text} strokeWidth={1.8} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hesabı düzenle"
          onPress={() => router.push({ pathname: '/hesap-duzenle/[id]', params: { id: account.id } })}
          style={styles.iconBtn}>
          <LineIcon d={IconPaths.kalem} size={20} color={Colors.accent} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <View style={styles.icon}>
            <LineIcon d={IconPaths[account.type]} size={22} color={Colors.accent} />
          </View>
          <View style={styles.half}>
            <AppText variant="heading" accessibilityRole="header" numberOfLines={1}>{account.name}</AppText>
            <AppText variant="secondary" numberOfLines={2}>{fundTitle ? titleCaseTr(fundTitle) : asset ? asset.label : TYPE_LABEL[account.type]}</AppText>
          </View>
        </View>

        <View style={styles.card}>
          <AppText variant="label">{kart ? (bal.kurus < 0 ? 'FAZLA ÖDEME' : 'GÜNCEL BORÇ') : asset ? 'GÜNCEL DEĞER' : 'BAKİYE'}</AppText>
          <AccountBalance account={account} balance={bal} large />
          {kart && <CardLimit account={account} balance={bal} />}
        </View>

        {kart && <CardCycleBox accountId={account.id} />}
        {asset && <AssetBox account={account} />}

        <View style={styles.actions}>
          {asset ? (
            <>
              <Button
                title="Al"
                style={styles.half}
                onPress={() => router.push({ pathname: '/islem-ekle', params: { tur: 'transfer', hedef: account.id, ...(cashId ? { hesap: cashId } : {}) } })}
              />
              <Button
                kind="outline"
                title="Sat"
                style={styles.half}
                onPress={() => router.push({ pathname: '/islem-ekle', params: { tur: 'transfer', hesap: account.id, ...(cashId ? { hedef: cashId } : {}) } })}
              />
            </>
          ) : kart ? (
            <>
              <Button
                title="Borç öde"
                style={styles.half}
                onPress={() => router.push({ pathname: '/islem-ekle', params: { tur: 'transfer', hedef: account.id } })}
              />
              <Button
                kind="outline"
                title="Harcama ekle"
                style={styles.half}
                onPress={() => router.push({ pathname: '/islem-ekle', params: { tur: 'gider', hesap: account.id } })}
              />
            </>
          ) : (
            <Button title="İşlem ekle" style={styles.half} onPress={() => router.push({ pathname: '/islem-ekle', params: { hesap: account.id } })} />
          )}
        </View>

        <AppText variant="label">HAREKETLER</AppText>
        {mine.length === 0 ? (
          <EmptyState
            image={kart ? require('@/assets/images/illustrations/03-kartlar.png') : require('@/assets/images/illustrations/05-cuzdan.png')}
            title="Bu hesapta hareket yok"
            text="Bu hesaptan yaptığın harcamalar, gelirler ve transferler burada görünür."
          />
        ) : (
          groupByDay(mine).map((g) => (
            <View key={g.date} style={{ gap: 6 }}>
              <AppText style={styles.day}>{dayLabel(g.date).toLocaleUpperCase('tr-TR')}</AppText>
              <View style={styles.list}>
                {g.items.map((t) => (
                  <TxRow
                    key={t.id}
                    tx={t}
                    accounts={accounts}
                    forAccountId={account.id}
                    onPress={() => router.push({ pathname: '/islem/[id]', params: { id: t.id } })}
                  />
                ))}
              </View>
            </View>
          ))
        )}

        <View style={styles.danger}>
          {confirm ? (
            <>
              <AppText style={{ textAlign: 'center' }}>
                {mine.length > 0
                  ? `Hesap ve ona ait ${mine.length} işlem silinecek. Geri alınamaz.`
                  : 'Hesap silinecek. Geri alınamaz.'}
              </AppText>
              <View style={styles.actions}>
                <Button kind="outline" title="Vazgeç" style={styles.half} onPress={() => setConfirm(false)} />
                <Pressable accessibilityRole="button" onPress={remove} style={styles.deleteBtn}>
                  <AppText style={styles.deleteText}>Hesabı sil</AppText>
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setConfirm(true)} style={styles.deleteLink}>
              <LineIcon d={IconPaths.cop} size={18} color={Colors.expense} />
              <AppText style={{ color: Colors.expense, fontFamily: Fonts.semibold }}>Hesabı sil</AppText>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * Altın/döviz: miktar, birim fiyat, maliyet ve kâr/zarar (ortalama maliyet).
 * Kâr/zarar Premium'da; satın alınamıyorsa (Play yok) herkese açık.
 */
function AssetBox({ account }: { account: Account }) {
  const { tl, hidden } = useMoney();
  const { transactions, prices, priceCache } = useAppState();
  const premium = usePremium();
  const def = assetDef(account.asset)!;
  const price = prices[def.code];
  const fund = fundOf(def.code);
  const quote = fund ? priceCache.raw?.funds?.[fund] : undefined;
  const h = holding(account, transactions, price);
  const locked = premium.canSell && !premium.isPremium;
  return (
    <View style={styles.cycle}>
      <CycleRow label="Miktar" value={hidden ? '•••' : formatUnits(h.unitsMilli, def.code)} />
      <CycleRow
        label={`1 ${def.unit} fiyatı`}
        // Birim fiyat herkese açık bilgi: "Tutarları gizle" açıkken de gösterilir.
        value={price ? formatUnitPrice(price, def.code) : 'Fiyat alınamadı'}
      />
      {locked ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/premium')} style={styles.cycleRow}>
          <AppText style={styles.cycleLabel}>Maliyet ve kâr/zarar</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <LineIcon d={IconPaths.kilit} size={15} color={Colors.accent} />
            <AppText style={[styles.cycleValue, { color: Colors.accent }]}>Premium</AppText>
          </View>
        </Pressable>
      ) : (
        <>
          <CycleRow label="Alış maliyeti" value={tl(h.costKurus)} />
          {h.gainKurus != null && (
            <View style={styles.cycleRow}>
              <AppText style={styles.cycleLabel}>Kâr / zarar</AppText>
              <AppText style={[styles.cycleValue, { color: hidden ? Colors.text : pctColor(h.gainKurus) }]}>
                {hidden ? tl(h.gainKurus) : `${h.gainKurus > 0 ? '+' : h.gainKurus < 0 ? '−' : ''}${tl(Math.abs(h.gainKurus))}${h.gainPct ? `  ${formatPct(h.gainPct)}` : ''}`}
              </AppText>
            </View>
          )}
          {h.realizedKurus !== 0 && <CycleRow label="Satışlardan kâr / zarar" value={`${h.realizedKurus > 0 ? '+' : '−'}${tl(Math.abs(h.realizedKurus))}`} />}
        </>
      )}
      <AppText style={styles.note}>
        {priceCache.raw ? `${updatedLabel(priceCache.raw.at)}. ` : ''}
        {quote ? `Fiyat tarihi ${longDate(quote.date)}. ` : ''}
        {fund ? FUND_NOTE : PRICE_NOTE}
      </AppText>
    </View>
  );
}

/** Kartın dönem bilgisi: son ödeme, dönem borcu ya da tahmini ekstre, asgari ödeme, sonraki kesim. */
function CardCycleBox({ accountId }: { accountId: string }) {
  const { formatTL } = useMoney();
  const { accounts, transactions } = useAppState();
  const card = accounts.find((a) => a.id === accountId)!;
  const today = localDate();
  const c = cardCycle(card, transactions, today);
  if (!c) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/hesap-duzenle/[id]', params: { id: card.id } })}
        style={[styles.cycle, styles.cycleEmpty]}>
        <LineIcon d={IconPaths.takvim} color={Colors.accent} />
        <AppText style={{ flex: 1, color: Colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
          Hesap kesim ve son ödeme gününü ekle; dönem borcu, asgari ödeme ve ödeme takvimi buna göre çıkar.
        </AppText>
        <LineIcon d={IconPaths.sag} size={16} color={Colors.textSecondary} />
      </Pressable>
    );
  }
  const u = c.upcoming;
  const days = daysBetween(today, u.dueDate);
  const future = futureInstallmentsKurus(card, transactions, today);
  return (
    <View style={styles.cycle}>
      <CycleRow label="Son ödeme" value={`${longDate(u.dueDate)} · ${relativeDays(days)}`} strong={days <= 3 && u.amountKurus > 0} />
      <CycleRow label={u.final ? 'Dönem borcu' : 'Tahmini ekstre'} value={formatTL(u.amountKurus / 100)} />
      {u.amountKurus > 0 && <CycleRow label="Asgari ödeme (tahmini)" value={formatTL(u.minKurus / 100)} />}
      <CycleRow label={u.final ? 'Sonraki kesim' : 'Hesap kesim'} value={longDate(c.nextStatement)} />
      {future > 0 && <CycleRow label="Sonraki aylara taksit" value={formatTL(future / 100)} />}
    </View>
  );
}

function CycleRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.cycleRow}>
      <AppText style={styles.cycleLabel}>{label}</AppText>
      <AppText style={[styles.cycleValue, strong && { color: Colors.warning }]}>{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  cycle: { padding: 16, borderRadius: Radius.card, backgroundColor: Colors.surface1, gap: 10 },
  note: { fontSize: 12, lineHeight: 17, color: Colors.textSecondary, marginTop: 2 },
  cycleEmpty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cycleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  cycleLabel: { fontSize: 14, color: Colors.textSecondary },
  cycleValue: { fontFamily: Fonts.semibold, fontSize: 14, fontVariant: ['tabular-nums'] },
  root: { flex: 1, backgroundColor: Colors.background },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: Colors.surface2, alignItems: 'center', justifyContent: 'center' },
  card: { padding: 20, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: Colors.line, gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, height: 48 },
  day: { fontFamily: Fonts.semibold, fontSize: 12, letterSpacing: 0.6, color: Colors.textSecondary, marginTop: 4 },
  list: { borderRadius: Radius.card, backgroundColor: Colors.surface1, paddingHorizontal: 14 },
  danger: { marginTop: 18, gap: 12 },
  deleteLink: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12 },
  deleteBtn: { flex: 1, height: 48, borderRadius: Radius.button, backgroundColor: Colors.expense, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.onAccent },
});
