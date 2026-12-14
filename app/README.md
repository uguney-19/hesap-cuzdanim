# Akçe uygulaması

React Native + Expo (SDK 58), Expo Router. Tek kod tabanı: Android, sonra iOS ve web.

## Çalıştırma

```bash
cd app
npm install
npx expo start          # telefonda Expo Go ile QR kodu okutun
npx expo start --web    # tarayıcıda
```

Kontroller: `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`.

## Şu an olanlar (Aşama 1'in ilk dilimi)

| Ekran | Dosya | Not |
|---|---|---|
| Tanıtım 1-3 | `src/app/tanitim.tsx` | Kaydırmalı, 3D görselli, "Atla" kilide götürür |
| Kilit kurulumu | `src/app/kilit.tsx` | PIN belirle + tekrar, eşleşmezse yeniden; parmak izi seçeneği |
| İlk hesap ekleme | `src/app/ilk-hesap.tsx` | Banka / kart / nakit / altın; tutar Türkçe biçimde (12.450,75) |
| Ana sayfa | `src/app/ana-sayfa.tsx` | Net durum, hesaplar, "Henüz işlem yok" boş hâli |

- Renkler, yazı tipi ve ölçüler `src/constants/theme.ts` içinde, `docs/04-tasarim-dili.md` ile aynı.
- Görseller `assets/images/illustrations/` (1x/2x/3x), ikon ve açılış ekranı `assets/images/`. Kaynakları repo kökündeki `assets/` ve `tools/meshy-render/`.

## Henüz olmayanlar

- **Kalıcı ve şifreli depolama yok.** PIN ve hesaplar şimdilik bellekte; uygulama kapanınca sıfırlanır. PIN hiçbir zaman düz metin saklanmayacak.
- Parmak izi seçeneği yalnızca tercih olarak tutuluyor, gerçek biyometrik doğrulama yok.
- Alt menü, işlem ekleme ve diğer ekranlar sonraki dilimlerde.

## Yayından önce karar verilecek

- `app.json` → `android.package` şu an `com.akce.app` (yer tutucu). Play Store'a ilk yüklemeden sonra **değiştirilemez**; sahip olduğunuz bir alan adına göre seçilmeli (ör. `com.alanadiniz.akce`).
