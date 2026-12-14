import { useMemo } from 'react';

import { formatKurus } from '@/lib/budget';
import { formatTL, MASK } from '@/lib/money';
import { useAppState } from '@/state/app-state';

/**
 * Ekrandaki tutar biçimlendiricileri, "Tutarları gizle" ayarına bağlı.
 * Ayar değişince fonksiyonlar da yenilenir; React Compiler'ın önbelleği böylece tazelenir
 * (genel bir bayrak bunu yapamazdı: derleyici biçimlendirmeyi saf sanıp eski metni tutar).
 * Girdi kutuları için gizlenmeyen formatPlain (lib/money) kullanılır.
 */
export function useMoney() {
  const { settings } = useAppState();
  const hidden = settings.hideAmounts;
  return useMemo(
    () => ({
      hidden,
      /** formatTL ile aynı imza: lira cinsinden. */
      formatTL: (value: number, decimals = 2) => (hidden ? MASK : formatTL(value, decimals)),
      /** Kuruş; kuruşu yoksa ondalıksız: 550000 → "5.500 ₺". */
      tl: (kurus: number) => (hidden ? MASK : formatTL(kurus / 100, kurus % 100 ? 2 : 0)),
      /** İçgörü cümleleri için (lib/budget, lib/report). */
      kurus: (kurus: number) => (hidden ? MASK : formatKurus(kurus)),
    }),
    [hidden],
  );
}
