# Akçe Premium: Google Play Console kurulumu

Uygulama fiyatı ve deneme süresini kendisi belirlemez; hepsini Google Play'den okur. Aşağıdaki adımlar
Play Console'da bir kez yapılır. Ürün ve plan kimlikleri **birebir aynı** yazılmalı, yoksa uygulama aboneliği bulamaz.

## Önce gerekenler

1. **Ödeme profili (satıcı hesabı):** Play Console → *Ayarlar → Ödeme profili*. Türkiye'deki banka hesabın
   burada tanımlanır; Google kazancı buraya yatırır. Bu olmadan abonelik oluşturulamaz.
2. **Ödeme özellikli bir sürümün yüklenmiş olması:** Abonelik ürünü ancak uygulamanın içinde Google Play ödeme
   kitaplığı olan bir sürüm (1.0.13 ve sonrası) herhangi bir teste (dahili test yeterli) yüklendikten sonra açılır.

## Abonelik ürünü

Play Console → uygulama → *Para kazanma → Ürünler → Abonelikler → Abonelik oluştur*

| Alan | Değer |
|---|---|
| Ürün kimliği | `akce_premium` |
| Ad | Akçe Premium |

### Temel planlar (iki tane)

| Temel plan kimliği | Tür | Faturalandırma dönemi | Önerilen fiyat (TL) |
|---|---|---|---|
| `aylik` | Otomatik yenilenen | 1 ay | 49,99 |
| `yillik` | Otomatik yenilenen | 1 yıl | 399,99 |

Her planı oluşturduktan sonra **Etkinleştir** demeyi unutma. Fiyatı istediğin zaman değiştirebilirsin;
uygulama yeni fiyatı kendisi gösterir, yeni sürüm gerekmez. Yıllık planın "%… tasarruf" etiketi ve "Aylık … ₺"
karşılığı da otomatik hesaplanır.

### Ücretsiz deneme teklifi

Her temel planın içinde *Teklif ekle*:

| Alan | Değer |
|---|---|
| Teklif kimliği | `deneme-7-gun` |
| Uygunluk | Yeni müşteri edinme → Bu aboneliği hiç almamış olanlar |
| Aşama | Ücretsiz deneme, 7 gün |

Teklifi etkinleştir. Google, denemeyi yalnızca uygun kişilere gösterir; daha önce deneme kullanan biri doğrudan
ücretli planı görür. Uygulama bunu kendisi ayırt eder.

## Kendin denemek için (para ödemeden)

1. Play Console → *Ayarlar → Lisans testi*: kendi Gmail adresini ve test kullanıcılarınınkini ekle,
   *Lisans yanıtı*: `RESPOND_NORMALLY`.
2. Uygulamayı kapalı ya da dahili test bağlantısından (Play Store üzerinden) yükle. Bilgisayardan kurulan APK'da
   satın alma çalışmaz.
3. Akçe → Ayarlar → *Akçe Premium*. Satın alma penceresinde "Test kartı, her zaman onaylanır" seçeneği çıkar;
   para çekilmez. Test aboneliklerinde 1 ay 5 dakika, 1 yıl 30 dakika sürer, böylece yenilenme ve bitiş
   hızlıca görülür.

## Ücretsiz ve Premium

| | Ücretsiz | Premium |
|---|---|---|
| İşlemler, hesaplar, kart ve taksit, bütçe, raporlar, şifreli yedek | ✓ | ✓ |
| Yıl özeti (Aralık ve Ocak'ta ana sayfada) | ✓ | ✓ |
| Raporlar → Son 12 ay: net durum seyri, ay ay gelir-gider, birikim oranı | Soluk önizleme | ✓ |
| Ana ekran aracı: bu ayın harcaması, bütçede kalan, sıradaki ödeme, hızlı ekle | "Premium ile açılır" yazar ("+" çalışır) | ✓ |
| Altın, döviz ve yatırım fonu: miktar, güncel fiyat ve değer, net duruma katılır | ✓ | ✓ |
| Altın, döviz ve yatırım fonu: alış maliyeti, kâr/zarar, satışlardan kâr | "Premium" satırı | ✓ |
| Maaş günü planı, günlük harcama hakkı | ✓ | ✓ |
| Birikim hedefleri | Aynı anda 2 açık hedef | Sınırsız |
| Paranın gerçek değeri: yıllık enflasyon, banka ve nakdin aylık/yıllık erimesi (ana sayfa kartı) | ✓ | ✓ |
| Paranın gerçek değeri: birikimin enflasyonla (bu yıl, son 12 ay, başından beri), "aynı para altında/dolarda olsaydı", harcama ve gelirin fiyatlarla karşılaştırması | Kilit kartı + soluk önizleme | ✓ |
| Yakında: Drive'a otomatik yedek | | ✓ |

Google Play yoksa ya da fiyatlar alınamıyorsa (internet yok, ürün henüz yayında değil) Son 12 ay, ana ekran aracı, altın/döviz/fon kâr/zararı ve paranın gerçek değeri herkese açık
görünür; kimse ödeyemeyeceği bir şey için engellenmez.


## Bilmen gerekenler

- **Google'ın payı:** abonelikte %15.
- **Satın alım onayı:** Uygulama her satın alımı Google'a onaylatır. Onaylanmayan satın alım 3 gün sonra
  Google tarafından iade edilir. Bu otomatik yapılıyor.
- **İptal:** Kullanıcı Ayarlar → Akçe Premium → *Aboneliği yönet* ile Google Play'den iptal eder; iptal edince
  dönem sonuna kadar Premium sürer.
- **Sunucu yok:** Abonelik durumu her açılışta Google Play'den sorulur. İleride kullanıcı sayısı artınca
  sahteciliğe karşı sunucu tarafı doğrulama (Google Play Developer API) eklenebilir.
- **Vergi:** Mağaza gelirinin vergisi için mali müşavire danış (mobil uygulama geliştiricisi kazanç istisnası).
