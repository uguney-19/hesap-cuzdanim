import { requireOptionalNativeModule } from 'expo';

import type { WidgetData } from '@/lib/widget';

type Native = {
  count(): number;
  setData(json: string | null): void;
  canPin(): boolean;
  pin(): boolean;
};

// Uygulamanın kendi yerel modülü (modules/akce-widget); web'de ve Expo Go'da yok.
const native = requireOptionalNativeModule<Native>('AkceWidget');

/** Bu cihazda ana ekran aracı var mı (Android). */
export const widgetAvailable = !!native;

/** Ana ekrandaki Akçe aracı sayısı. */
export function widgetCount(): number {
  try {
    return native?.count() ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Özeti araca yazar. Ana ekranda araç yoksa hiçbir şey yazılmaz (eskisi silinir): rakamlar telefonda
 * şifresiz yalnızca araç kullanılırken durur. `null`: araç "Akçe'yi aç" der.
 */
export function pushWidget(data: WidgetData | null): void {
  if (!native) return;
  try {
    if (native.count() === 0) return native.setData(null);
    native.setData(data ? JSON.stringify(data) : null);
  } catch (e) {
    console.warn('[Akçe] ana ekran aracı güncellenemedi', e);
  }
}

/** Başlatıcı "ana ekrana ekle" penceresini açabiliyor mu. */
export function canPinWidget(): boolean {
  try {
    return native?.canPin() ?? false;
  } catch {
    return false;
  }
}

/** "Ana ekrana ekle" penceresini açar. */
export function pinWidget(): boolean {
  try {
    return native?.pin() ?? false;
  } catch {
    return false;
  }
}
