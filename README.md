# Akçe: Kişisel Finans Uygulaması

Harcamaları, banka hesaplarını, kredi kartlarını, nakit ve yatırımları tek yerde takip eden uygulama.
Hedef platformlar: **Android → iOS → Web** (tek kod tabanı).

## Proje belgeleri

| # | Belge | İçerik |
|---|---|---|
| 01 | [Rakip analizi](docs/01-rakip-analizi.md) | Play Store'daki rakipler, kullanıcı şikayetleri, bizim farkımız |
| 02 | [İsim önerileri](docs/02-isim-onerileri.md) | Yeni marka adı adayları ve değerlendirme |
| 03 | [İlk sürüm (MVP) kapsamı](docs/03-mvp-kapsami.md) | Özellikler, ekranlar, kullanıcı akışları, başarı ölçütleri |
| 04 | [Tasarım dili](docs/04-tasarim-dili.md) | Renkler, yazı tipi, Meshy 3D görsel rehberi |
| 05 | [Meshy görsel listesi](docs/05-meshy-gorselleri.md) | 8 görselin hazır tarifleri, Meshy ayarları, dosya adları |

## Alınan kararlar (karar günlüğü)

| Tarih | Karar |
|---|---|
| 2026-12-14 | Teknoloji: React Native + Expo (Android, iOS, Web tek kod). Veri önce telefonda şifreli, bulut sonra. |
| 2026-12-14 | Hedef kitle: **Genel** (herkes). Mesaj: "Türkiye'nin parasal gerçeklerine göre tasarlanmış finans uygulaması". |
| 2026-12-14 | Görsel stil: **Premium ve ciddi** (koyu tema ağırlıklı, altın/cam detaylar, sakin animasyon). |
| 2026-12-14 | İsim: "Hesap Cüzdanım" yerine **yeni isim** aranacak. |
| 2026-12-14 | Canlı 3D (Three.js) **Aşama 2**'de. İlk sürümde Meshy modelleri sabit görsel (PNG) olarak kullanılacak. |
| 2026-12-14 | Gelir modeli: Freemium + abonelik (aylık/yıllık). Reklam yok veya çok sınırlı. |
| 2026-12-14 | Çalışma adı **Akçe** (isim kontrolleri tamamlanınca kesinleşecek). |
| 2026-12-14 | İlk 3 ekran Figma'da çizildi: Ana Sayfa, Hızlı İşlem Ekle, Kredi Kartı Detayı. |
| 2026-12-14 | Tanıtım 1-3 ekranları çizildi. 07-15 arası ekranlar Figma ücretsiz plan sınırı (ayda 20 araç çağrısı) nedeniyle beklemede. |
| 2026-12-14 | 07-15 arası ekranlar tıklanabilir HTML ön izleme olarak tamamlandı; tasarım onaylandı. |
| 2026-12-14 | İsim kesinleşti: **Akçe**. |
| 2026-12-14 | Hesaplar hazır: Google Play geliştirici ve Meshy Pro var. Apple geliştirici hesabı iOS aşamasına bırakıldı. |
| 2026-12-14 | 8 Meshy modeli üretildi (`assets/meshy/`, GLB, PBR, 4K doku). |
| 2026-12-14 | Modeller tek tip stüdyo ışığıyla PNG'ye çevrildi: `assets/images/illustrations/` (1x/2x/3x) ve `assets/app-icon/` (uygulama ikonu, adaptive icon, Play Store simgesi ve öne çıkan görsel). |
| 2026-12-14 | Sikke için ilk Meshy dokusu kaldı (yeniden dokulama denemesinde yıldız siyaha döndü; kenar pürüzleri geometriden geliyor). |
| 2026-12-14 | Görseller ön izlemeye eklendi: kilit ekranı, 3 tanıtım ekranı, 2 boş ekran (işlemler, ödeme takvimi) ve bütçe başarı ekranı. |
| 2026-12-14 | Aşama 1 başladı: `app/` klasöründe Expo SDK 58 + Expo Router. İlk dilim: tanıtım, kilit kurulumu, ilk hesap, ana sayfa (veriler henüz bellekte). |
| 2026-12-14 | Android paket adı: `com.southware.akce`. |
| 2026-12-14 | Veri güvenliği: hesaplar SQLCipher ile şifreli SQLite'ta, anahtar ve PIN özeti Android Keystore'da; açılışta ve arka plandan dönüşte kilit, parmak izi, yanlış PIN'de artan bekleme. Android otomatik yedeklemesi kapalı. |
| 2026-12-14 | Hızlı işlem ekleme ve alt menü yapıldı: tutar → kategori → Kaydet (3 dokunuş), işlemler şifreli veritabanında. Gelir varsayılan olarak karta yazılmaz; hesap önerisi gider/gelir için ayrı tutulur. |
| 2026-12-14 | İşlem düzenleme ve silme, tarih ve not, hesaplar arası **transfer** (kart borcu ödeme dahil), hesap detayı, hesap düzenleme ve silme. Transfer gelir/gider sayılmaz. Veritabanı şeması v3. |
| 2026-12-14 | Kredi kartı döngüsü: kesim ve son ödeme günü, dönem borcu, tahmini asgari ödeme (BDDK 2026 dilimleri), Planla'da ödeme takvimi, ana sayfada yaklaşan ödemeler ve "Bugün hangi kartla?". Veritabanı şeması v4. |
| 2026-12-14 | Taksitli harcama (2-24 taksit; limitten tamamı, ekstreye aylık pay) ve Planla'da taksit takvimi: 12 aylık yük grafiği, devam eden taksitler. Veritabanı şeması v5. |
| 2026-12-14 | Tekrarlayan işlemler (kira, maaş, abonelik): her ay aynı gün, kilit açılınca otomatik eklenir; Planla'da takvim ve kural listesi, ana sayfada 7 gün içindekiler. Veritabanı şeması v6. |

## Tasarım dosyası

Figma: [Akçe – Uygulama Ekranları](https://www.figma.com/design/IvefigYw82cllCUbBcy2Zz)

- **Ekranlar** sayfası: 01 Ana Sayfa · 02 Hızlı İşlem Ekle · 03 Kredi Kartı Detayı · 04-06 Tanıtım
- 07–15 numaralı ekranlar Figma aylık sınırı dolduğu için tıklanabilir HTML ön izleme olarak hazırlandı (aşağıda).
- **Bileşenler** sayfası: 47 çizgi ikon, işlem satırı, kategori çipi, tuş, buton, bölüm başlığı, alt menü (4 sekme durumu), durum çubuğu, anahtar, sayfa başlığı, ayar satırı, bütçe satırı, form alanı, seçenek kartı, segment seçici
- Renkler ve ölçüler Figma değişkeni olarak tanımlı (Akçe Renkler, Akçe Ölçüler); yazı stilleri Manrope.
- Not: Ücretsiz Figma planı tek renk modu destekliyor. Şimdilik sadece koyu tema var, açık tema kodlama aşamasında eklenecek.

Tıklanabilir ön izleme: [Akçe – Uygulama ekranları](https://claude.ai/artifact/7gefhdirnYNuLgeM8pFown)

- 01 Ana Sayfa · 04-06 Tanıtım · 07 Kilit Kurulumu · 08 İlk Hesap Ekleme · 09 İşlemler (+ boş hâli) · 10 Hesaplar · 11 Taksitler · 12 Ödeme Takvimi (+ boş hâli) · 13 Bütçe (+ bütçe tuttu) · 14 Raporlar · 15 Ayarlar
- Alt menü, Planla sekmeleri ve geri tuşları ekranlar arasında gezdirir. PIN tuşları, filtre çipleri, taksit ve rapor grafikleri, takvim günleri ve ayar anahtarları çalışır.
- Aynı renkler, Manrope yazı tipi ve örnek veriler (net değer 284.650,40 ₺, Aralık bütçesi 18.240 / 25.000 ₺, 6 ay taksit 53.500 ₺) kullanıldı.

## Yol haritası

| Aşama | İçerik | Durum |
|---|---|---|
| 0. Planlama ve tasarım | Rakip analizi, isim, MVP kapsamı, tasarım dili, Figma ekranları, Meshy görselleri | ✅ Tamam |
| 1. Android MVP | Hesaplar, kartlar, taksit, işlemler, bütçe, raporlar, güvenlik, yedekleme | 🟡 Başladı ([app/](app/README.md)) |
| 2. Premium | Yatırım takibi, canlı fiyatlar, enflasyon görünümü, abonelik, widget, canlı 3D | ⚪ |
| 3. iOS | Aynı koddan iOS sürümü | ⚪ |
| 4. Web | Web sürümü + bulut eşitleme | ⚪ |
| 5. Akıllı özellikler | Yapay zeka asistanı, fiş okuma, açık bankacılık ortaklığı | ⚪ |
