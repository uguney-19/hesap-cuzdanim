import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { IconPaths, LineIcon } from '@/components/line-icon';
import { AppText } from '@/components/ui';
import { alpha, Colors, Fonts, Gold, Radius } from '@/constants/theme';
import { ASSETS, assetDef, changePct, fundOf, priceDigits, sinceLabel } from '@/lib/assets';
import { localDate, longDate } from '@/lib/ledger';
import { formatTL } from '@/lib/money';
import { useAppState } from '@/state/app-state';

/** Yüzde, Türkçe biçimde: +%4,2 / −%1,0. */
export function formatPct(p: number): string {
  const sign = p > 0 ? '+' : p < 0 ? '−' : '';
  return `${sign}%${Math.abs(p).toFixed(1).replace('.', ',')}`;
}

/** Bir birimin fiyatı: gram 6.025 ₺, dolar 51,23 ₺, fon 0,834358 ₺. */
export const formatUnitPrice = (price: number, code: string | null | undefined, compact = false) => formatTL(price, priceDigits(code, price, compact));

export const pctColor = (p: number | null) => (p == null || p === 0 ? Colors.textSecondary : p > 0 ? Colors.income : Colors.expense);

/** "Güncellendi 14:32" (bugün) ya da "17 Aralık 2026, 14:32". */
export function updatedLabel(iso: string, today = localDate()): string {
  const d = new Date(iso);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = localDate(d);
  return day === today ? `Güncellendi ${hm}` : `Güncellendi ${longDate(day)}, ${hm}`;
}

/**
 * Tutulan varlıkların (yoksa gram altın, dolar, euro) birim fiyatları, değişimleriyle.
 * Fiyat bilgisi herkese açık olduğundan "Tutarları gizle" açıkken de gösterilir.
 */
export function PriceStrip({ codes }: { codes: string[] }) {
  const { prices, priceCache, pricesLoading, pricesError, refreshPrices } = useAppState();
  const today = localDate();
  // Önce altın/döviz (katalog sırasıyla), sonra fonlar; az varlık varsa gram, dolar, euro ile tamamlanır.
  const funds = [...new Set(codes.filter((c) => fundOf(c)))].sort();
  const held = [...ASSETS.filter((a) => codes.includes(a.code)).map((a) => a.code), ...funds];
  const shown = [...held, ...['gram', 'USD', 'EUR'].filter((c) => !held.includes(c))].slice(0, Math.max(3, Math.min(held.length, 4)));
  const raw = priceCache.raw;
  const prev = priceCache.prev;
  return (
    <View style={styles.strip}>
      <View style={styles.tiles}>
        {shown.map((code) => {
          const def = assetDef(code)!;
          const p = prices[code];
          const ch = changePct(prices, prev, code, raw);
          return (
            <View key={code} style={styles.tile} accessible accessibilityLabel={`${def.short}: ${p ? formatTL(p) : 'fiyat yok'}${ch != null ? `, ${formatPct(ch)}` : ''}`}>
              <AppText style={styles.tileLabel} numberOfLines={1}>{def.short}</AppText>
              <AppText style={styles.tilePrice} numberOfLines={1} adjustsFontSizeToFit>
                {p ? formatUnitPrice(p, code, true) : '—'}
              </AppText>
              <AppText style={[styles.tileChange, { color: pctColor(ch) }]}>{ch != null ? formatPct(ch) : ' '}</AppText>
            </View>
          );
        })}
      </View>
      <View style={styles.footer}>
        <AppText style={styles.meta} numberOfLines={2}>
          {raw ? updatedLabel(raw.at, today) : pricesLoading ? 'Fiyatlar alınıyor…' : 'Fiyat henüz alınmadı'}
          {prev ? ` · değişim ${sinceLabel(prev.date, today)}` : ''}
          {pricesError ? `\n${raw ? 'Yenilenemedi; son fiyatlar gösteriliyor.' : pricesError}` : ''}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fiyatları yenile"
          disabled={pricesLoading}
          onPress={() => refreshPrices({ force: true })}
          hitSlop={8}
          style={styles.refresh}>
          {pricesLoading ? <ActivityIndicator size="small" color={Colors.accent} /> : <LineIcon d={IconPaths.tekrar} size={17} color={Colors.accent} />}
        </Pressable>
      </View>
    </View>
  );
}

/** Değerlerin kaynağı ve sınırı; hesap ayrıntısında. */
export const PRICE_NOTE =
  'Döviz: TCMB günlük kuru (döviz alış). Altın ve gümüş: uluslararası ons fiyatı × dolar kuru; sikkelerde metal değeri. Kuyumcu ve banka fiyatları makas ve işçilik payıyla farklı olabilir.';

/** Fon hesabının ayrıntısında. */
export const FUND_NOTE =
  'Fiyat: TEFAS’ın yayımladığı son pay fiyatı; iş günlerinde akşam güncellenir. Fon koduyla sorulur; miktarın ve tutarların gönderilmez. Alım satım emirleri genellikle sonraki fiyattan gerçekleşir.';

const styles = StyleSheet.create({
  strip: { gap: 10, padding: 14, borderRadius: Radius.card, backgroundColor: Colors.surface1, borderWidth: 1, borderColor: alpha(Gold.light, 0.14) },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14, backgroundColor: Colors.surface2 },
  tileLabel: { fontFamily: Fonts.semibold, fontSize: 12, color: Colors.textSecondary },
  tilePrice: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.text, fontVariant: ['tabular-nums'] },
  tileChange: { fontFamily: Fonts.semibold, fontSize: 12, fontVariant: ['tabular-nums'] },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meta: { flex: 1, fontSize: 12, lineHeight: 17, color: Colors.textSecondary },
  refresh: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surface2 },
});
