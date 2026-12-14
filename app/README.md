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

## Şu an olanlar

| Ekran | Dosya | Not |
|---|---|---|
| Tanıtım 1-3 | `src/app/tanitim.tsx` | Kaydırmalı, 3D görselli, "Atla" kilide götürür |
| Kilit kurulumu | `src/app/kilit.tsx` | PIN belirle + tekrar; parmak izi seçeneği yalnızca cihazda biyometri varsa çıkar |
| İlk hesap ekleme | `src/app/ilk-hesap.tsx` | Banka / kart / nakit / altın; tutar Türkçe biçimde (12.450,75) |
| Kilit açma | `src/app/kilit-ac.tsx` | Açılışta ve 30 sn'den uzun arka plandan dönüşte; parmak izi ya da PIN |
| Alt menü | `src/app/(tabs)/_layout.tsx` | Ana Sayfa · İşlemler · (+) · Planla · Hesaplar. Ortadaki altın tuş hızlı girişi açar. |
| Ana sayfa | `src/app/(tabs)/ana-sayfa.tsx` | Net durum, bu ayın gideri/geliri, son 5 işlem; boşken 3D cüzdanlı boş hâl |
| İşlemler | `src/app/(tabs)/islemler.tsx` | Ay ay gezinme, gelir/gider/net, gün gün gruplu liste (Bugün, Dün, 11 Aralık Cuma) |
| Planla | `src/app/(tabs)/planla.tsx` | Şimdilik boş hâl ("Yaklaşan ödeme yok"); ödeme takvimi sonraki dilimde |
| Hesaplar | `src/app/(tabs)/hesaplar.tsx` | Türe göre gruplu bakiyeler; kartta borç, kullanılabilir limit |
| Hızlı işlem ekle | `src/app/islem-ekle.tsx` | **Tutar → kategori → Kaydet, 3 dokunuş.** Gider/gelir, son kullanılan 6 kategori + "Tüm kategoriler", hesap önerisi |
| İşlem düzenle / sil | `src/app/islem/[id].tsx` | Listedeki işleme dokununca açılır; aynı form (`src/components/tx-form.tsx`), sağ üstte sil (onaylı) |
| Hesap ekle | `src/app/hesap-ekle.tsx` | İlk hesap formunun aynısı (`src/components/account-form.tsx`) |
| Hesap detayı | `src/app/hesap/[id].tsx` | Bakiye (kartta borç, limit çubuğu), hareketler, "Borç öde", "Harcama/İşlem ekle", hesabı sil (onaylı) |
| Hesap düzenle | `src/app/hesap-duzenle/[id].tsx` | Ad ve açılış bakiyesi/limit; tür değişmez |

### Hızlı girişin kuralları

- Tutar uygulamanın kendi tuş takımıyla girilir (sistem klavyesi açılmaz). Kuruş en çok 2 hane, tutar en çok 999.999.999,99.
- Kategoriler: önce bu türde son kullanılanlar, kalan yer varsayılan sırayla dolar (`src/constants/categories.ts`, 15 gider + 5 gelir).
- Hesap: bu türde (gider/gelir) en son kullanılan hesap seçili gelir. Hiç gelir yoksa gelir için kart olmayan ilk hesap önerilir (maaş karta yatmaz). Tek hesap varsa seçim satırı hiç görünmez.
- Kartta gider borcu artırır, gelir (ödeme/iade) düşürür. Borç eksiye inerse "fazla ödeme" olarak yeşil gösterilir.
- Tarih ve not isteğe bağlı: tutarın altındaki "Bugün" ve "Not ekle" düğmeleri. Tarih ileriye seçilemez.
- **Transfer** (Gider · Gelir · Transfer): Nereden → Nereye. Kart borcu ödeme, ATM'den çekme, hesaplar arası para. Gelir ya da gider sayılmaz, net durumu değiştirmez. Öneri: son transferdeki çift; yoksa banka/nakitten karta.
- Silme iki adımlı (önce sor). Hesap silinince ona dokunan bütün işlemler de silinir; kaç işlem gideceği önceden yazılır.
- Hesap ve hesaplama mantığı saf fonksiyonlar olarak `src/lib/ledger.ts` içinde; testleri `npm test`.

- Renkler, yazı tipi ve ölçüler `src/constants/theme.ts` içinde, `docs/04-tasarim-dili.md` ile aynı.
- Görseller `assets/images/illustrations/` (1x/2x/3x), ikon ve açılış ekranı `assets/images/`. Kaynakları repo kökündeki `assets/` ve `tools/meshy-render/`.

## Veri güvenliği (`src/storage/`)

| Ne | Nerede | Nasıl |
|---|---|---|
| Hesaplar ve işlemler | `akce.db` (SQLite) | **SQLCipher** ile şifreli. Tutarlar kuruş cinsinden tam sayı. Şema sürümü `PRAGMA user_version` ile (şu an 3: transfer için `to_account_id`). Geçişler tek işlemde yapılır, yarım kalmaz. Yabancı anahtarlar açık. |
| Veritabanı anahtarı | Güvenli kasa (Android Keystore) | İlk açılışta rastgele 256 bit; yalnızca bu cihazda, cihaz kilidi açıkken okunur. |
| PIN | Güvenli kasa | Düz metin değil, tuzlanmış SHA-256 özeti. |
| Yanlış PIN | Güvenli kasa | 5 yanlıştan sonra 30 sn bekleme, her yeni yanlışta iki katı (en çok 15 dk). Uygulamayı kapatıp açmak sayacı sıfırlamaz. |

- Android otomatik yedeklemesi kapalı (`allowBackup: false`): anahtar kasadan yedeklenmediği için yedekten dönen veritabanı zaten açılamazdı. Yedekleme, MVP'deki şifreli dışa aktarma ile yapılacak.
- 4 haneli PIN'in özeti tek başına deneme-yanılmaya dayanmaz; asıl koruma kasa ve bekleme süresi.
- **SQLCipher yalnızca uygulamanın kendi derlemesinde var, Expo Go'da yok.** Expo Go'da ve web ön izlemesinde veritabanı şifresiz açılır ve ana sayfada sarı bir "geliştirme modu" uyarısı görünür. Yayın derlemesinde SQLCipher yoksa veritabanı hiç açılmaz (şifresiz veri yazılmasın diye).

## Telefonda gerçek derlemeyle deneme

Şifreleme ve parmak izi için Expo Go yetmez; geliştirme derlemesi gerekir (Expo hesabı ister):

```bash
cd app
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android   # APK bağlantısı verir
npx expo start --dev-client
```

`eas.json` profilleri: `development` (geliştirme APK'sı), `preview` (test APK'sı), `production` (Play Store için AAB).

## Henüz olmayanlar

- Taksitli harcama, tekrarlayan işlemler, arama/filtre, kullanıcı kategorileri.
- Ödeme takvimi, bütçeler, kredi kartı hesap kesim / son ödeme günü ve dönem borcu.
- PIN değiştirme ve "PIN'imi unuttum" (verileri silip baştan başlama) ayarlar ekranıyla gelecek.
- Şifreli yedek dosyası dışa/içe aktarma.
