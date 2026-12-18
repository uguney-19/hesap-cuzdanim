import { requireOptionalNativeModule } from 'expo';

type Native = { setSecure?(on: boolean): void };

// Uygulamanın kendi yerel modülünde (AkceScreen); web'de ve Expo Go'da yok, o zaman hiçbir şey yapmaz.
const native = requireOptionalNativeModule<Native>('AkceScreen');

/** Android: ekran görüntüsü/kaydı engellenir, son uygulamalar listesinde içerik boş görünür (FLAG_SECURE). */
export function setSecureWindow(on: boolean): void {
  try {
    native?.setSecure?.(on);
  } catch {
    // Etkinlik henüz yoksa sessizce geç; ayar bir sonraki açılışta uygulanır.
  }
}

/** Bu cihazda engelleme yapılabiliyor mu (ayar satırını göstermek için). */
export const secureWindowAvailable = !!native?.setSecure;
