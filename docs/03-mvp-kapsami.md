# 03 · İlk Sürüm (MVP) Kapsamı: Aşama 1, Android

> İlke: **Az ama kusursuz.** İlk sürüm küçük, hızlı ve güvenilir olmalı. Kullanıcı ilk 60 saniyede "bu benim için yapılmış" demeli.

## 1. Kullanıcı tipleri (genel kitle için 3 örnek kişi)

| Kişi | Durum | Uygulamadan beklentisi |
|---|---|---|
| **Elif, 27, beyaz yaka** | 3 kredi kartı, telefonu 12 taksitle almış, biraz gram altını var | Taksitlerin önümüzdeki aylara yükünü görmek, son ödeme gününü kaçırmamak |
| **Murat, 41, esnaf / aile babası** | Nakit ağırlıklı, 1 banka hesabı + 1 kart, ev bütçesi | Nakit harcamayı hızlıca yazmak, ay sonunu görmek |
| **Zeynep, 34, yatırımcı** | Hisse, fon, döviz, altın; maaş kartı | Tüm varlıklarının toplam ve gerçek değerini tek yerde görmek (Aşama 2) |

## 2. MVP özellik listesi

### ✅ Aşama 1'de VAR

**Hesaplar**
- Hesap türleri: **Banka hesabı** (KMH/ek hesap limiti ile), **Nakit (cüzdan)**, **Kredi kartı**, **Birikim** (vadeli hesap, kumbara)
- Kredi kartında: limit, **hesap kesim günü**, **son ödeme günü**, kullanılabilir limit, dönem borcu, asgari ödeme tahmini
- Para birimi: TL (döviz hesabı bakiyesi elle girilebilir; canlı kur Aşama 2'de)

**İşlemler**
- Gider, gelir, **transfer** (hesaplar arası, kart borcu ödeme, ATM'den nakit çekme)
- **Taksitli harcama:** "12 taksit" seçilince gelecek ekstrelere otomatik dağıtılır
- **Tekrarlayan işlemler:** Kira, maaş, abonelikler (Netflix, Spotify vb.), faturalar
- Not, etiket, tarih; isteğe bağlı fiş fotoğrafı (okuma yok, sadece saklama)
- Arama ve filtre (tarih, hesap, kategori, tutar)

**Hızlı giriş (en kritik ekran)**
- Ana ekrandaki büyük "+" butonu, **önce tutar klavyesi** açılır
- Son kullanılan 6 kategori tek dokunuşla seçilir, hesap varsayılanı akıllı (son kullanılan)
- Hedef: **tutar + kategori + kaydet = 3 dokunuş, 3 saniye**

**Kategoriler**
- Hazır set (~15): Market, Restoran & Kafe, Ulaşım, Akaryakıt, Faturalar, Kira, Sağlık, Eğitim, Giyim, Teknoloji, Eğlence, Abonelikler, Seyahat, Hediye, Diğer
- Kullanıcı ekleyebilir, düzenleyebilir, alt kategori açabilir

**İmza özellikler**
- **Taksit takvimi:** Önümüzdeki 12 ayın kart bazında taksit yükü (çubuk grafik) ve "Mart'ta kartlarına toplam 8.450 ₺ taksit gelecek"
- **"Bugün hangi kartla?":** Bugünün tarihine ve kartların kesim günlerine göre en uzun faizsiz süreyi veren kart (ör. "Bonus kartı ile öde, 47 gün sonra ödeyeceksin")
- **Ödeme takvimi:** Kart son ödeme günleri, faturalar, kira; ay görünümü

**Bütçe**
- Aylık toplam ve kategori bazlı limit
- Geçmiş 3 ayın ortalamasından **otomatik bütçe önerisi**
- %80'de nazik uyarı, aşımda yapıcı öneri (suçlayıcı dil yok)

**Ana sayfa (özet)**
- **Net durum:** Varlıklar − borçlar
- Bu ay: harcanan / bütçe, kalan gün başına harcanabilir tutar
- Yaklaşan ödemeler (7 gün)
- "Bugün hangi kartla?" kartı
- Son işlemler

**Raporlar**
- Kategori dağılımı (halka grafik), aylık trend (çubuk), gelir-gider dengesi
- Her raporun altında tek cümlelik içgörü

**Bildirimler**
- Son ödeme günü (3 gün önce + aynı gün), hesap kesim günü, bütçe %80, günlük kayıt hatırlatma (kapatılabilir)

**Güvenlik ve gizlilik**
- PIN + parmak izi / yüz tanıma kilidi
- **Gizli mod:** Tutarları "•••" gösterir
- Veriler telefonda şifreli; hesap açmadan kullanılabilir
- Ekran görüntüsü engelleme seçeneği

**Yedekleme**
- Şifreli yedek dosyası dışa ve içe aktarma (Google Drive'a kaydedilebilir)
- Excel/CSV dışa aktarma

**Tanıtım (onboarding)**
- 3 tanıtım ekranı (3D görselli) → kilit kurulumu → "İlk hesabını ekle" (banka / nakit / kart) → ana sayfa
- Hedef: **60 saniyede** ilk değer ("Kartının son ödeme gününe 9 gün var")

### ⏳ Aşama 2 ve sonrasına kalanlar
- Yatırım takibi (altın, döviz, BIST, TEFAS fonları, BES, kripto) ve canlı fiyatlar
- Enflasyona göre gerçek değer görünümü
- Premium abonelik ve ödeme sistemi
- Ana ekran widget'ları
- Canlı 3D (Three.js) servet görseli
- Sesle giriş, fiş okuma (yapay zeka), ekstre PDF aktarma
- Bulut eşitleme, birden fazla cihaz, aile / ortak bütçe
- iOS, web, açık bankacılık

## 3. Ekran listesi (Figma'da çizilecek)

| # | Ekran | Not |
|---|---|---|
| 1 | Tanıtım 1-3 | 3D görsel + tek cümle |
| 2 | Kilit / PIN kurulumu | |
| 3 | İlk hesap ekleme sihirbazı | Banka / Nakit / Kart seçimi |
| 4 | **Ana sayfa** | En önemli ekran |
| 5 | **Hızlı işlem ekle** | Alt sayfa (bottom sheet), önce tutar |
| 6 | İşlem listesi + arama | |
| 7 | Hesaplar listesi | Gruplu: Banka / Nakit / Kartlar / Birikim |
| 8 | **Kredi kartı detayı** | Dönem borcu, kesim/son ödeme, taksitler |
| 9 | **Taksit takvimi** | 12 aylık yük grafiği |
| 10 | Ödeme takvimi | Ay görünümü |
| 11 | Bütçe | Kategori limitleri, ilerleme çubukları |
| 12 | Raporlar | |
| 13 | Ayarlar | Kilit, gizli mod, yedek, kategoriler, tema |

Alt menü (5 sekme): **Ana Sayfa · İşlemler · (+) · Planla** (taksit + ödeme takvimi + bütçe) **· Hesaplar**

## 4. Başarı ölçütleri (kapalı test ve ilk yayın)

| Ölçüt | Hedef |
|---|---|
| İlk değere ulaşma süresi | < 60 sn |
| Hızlı işlem ekleme süresi | < 5 sn |
| 1. gün geri dönüş | > %40 |
| 7. gün geri dönüş | > %20 |
| 30. gün geri dönüş | > %10 |
| Play Store puanı | ≥ 4.5 |
| Çökme olmayan oturum oranı | > %99.5 |

## 5. Yayın öncesi zorunlular
- KVKK aydınlatma metni + gizlilik politikası (web sayfası olarak)
- Google Play Veri Güvenliği formu
- "Yatırım tavsiyesi değildir" ibaresi (Aşama 2 yatırım ekranlarında)
- Kapalı test: en az 12 test kullanıcısı, 14 gün (yeni kişisel geliştirici hesapları için)
