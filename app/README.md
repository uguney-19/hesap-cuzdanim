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
| Ana sayfa | `src/app/(tabs)/ana-sayfa.tsx` | Net durum, bu ayın gideri/geliri, 7 gün içindeki kart ödemeleri, "Bugün hangi kartla?" (en az 2 kart), son 5 işlem |
| İşlemler | `src/app/(tabs)/islemler.tsx` | Ay ay gezinme, gelir/gider/net, gün gün gruplu liste (Bugün, Dün, 11 Aralık Cuma). **Arama** (not, kategori, hesap adı, tutar; Türkçe harfsiz yazım da bulur: "sut" → "süt") ve **filtre** (tür, hesap, kategori, dönem: bu ay / son 3 ay / bu yıl / tümü; `src/lib/search.ts`). Sağ üstteki düğme listedekileri **Excel'e aktarır** |
| Planla | `src/app/(tabs)/planla.tsx` | **Ödemeler:** ay takvimi, son ödeme (kırmızı) ve hesap kesim (mavi) noktaları, güne dokununca o günün listesi. **Taksitler:** 12 aylık taksit yükü grafiği, "Ocak'ta kartlarına toplam … taksit gelecek", devam eden taksitler. **Bütçe** (`src/components/budget-plan.tsx`): ay toplamı, günlük pay, tek cümlelik uyarı, kategori çubukları |
| Hesaplar | `src/app/(tabs)/hesaplar.tsx` | Türe göre gruplu bakiyeler; kartta borç, kullanılabilir limit |
| Hızlı işlem ekle | `src/app/islem-ekle.tsx` | **Tutar → kategori → Kaydet, 3 dokunuş.** Gider/gelir, son kullanılan 6 kategori + "Tüm kategoriler", hesap önerisi. |
| İşlem düzenle / sil | `src/app/islem/[id].tsx` | Listedeki işleme dokununca açılır; aynı form (`src/components/tx-form.tsx`), sağ üstte sil (onaylı) |
| Hesap ekle | `src/app/hesap-ekle.tsx` | İlk hesap formunun aynısı (`src/components/account-form.tsx`) |
| Hesap detayı | `src/app/hesap/[id].tsx` | Bakiye (kartta borç, limit çubuğu), hareketler, "Borç öde", "Harcama/İşlem ekle", hesabı sil (onaylı) |
| Hesap düzenle | `src/app/hesap-duzenle/[id].tsx` | Ad, açılış bakiyesi/limit, kartta kesim ve son ödeme günü; tür değişmez |
| Raporlar | `src/app/raporlar.tsx` | Ana sayfadaki ay kartından açılır. 6 aylık gider trendi (çubuğa dokununca o ay), kategori dağılımı, gelir-gider dengesi, önümüzdeki 6 ayın taksiti. Her kartın altında tek cümlelik içgörü |
| Ayarlar | `src/app/ayarlar.tsx` | Ana sayfadaki dişli simgesinden. PIN'i değiştir, parmak iziyle aç (cihazda varsa; açarken parmak izi doğrulanır), otomatik kilit (hemen / 1 / 5 / 15 dk), tutarları gizle, kategorilerim, kart borcunu net durumdan düş, bildirimler (4 ayrı anahtar, izin yoksa "Bildirimlere izin ver"), şifreli yedek, tüm işlemleri Excel'e aktar, tüm verilerimi sil |
| Kategoriler | `src/app/kategoriler.tsx`, `src/app/kategori-duzenle.tsx` | Kendi gider/gelir kategorini ekle (ad, simge), adını ya da simgesini değiştir, gizle. Kullanılan kategori silinmez, gizlenir: seçicide çıkmaz, eski işlemde adı kalır. İşlem formunda "Tüm kategoriler"de "Diğer"in önünde ve "Yeni kategori" kutusu |
| PIN değiştir | `src/app/pin-degistir.tsx` | Mevcut PIN → yeni PIN → tekrar. Yanlış deneme sayacı ve bekleme süresi kilit ekranıyla ortak |
| Şifreli yedek | `src/app/yedek-al.tsx` | Ayarlar → Veriler. Yedek parolası (en az 8 karakter, iki kez) → `Akce-yedek-YYYY-AA-GG.akce` → paylaşım sayfası (Drive, Dosyalar, e-posta). Ayarlarda "Son yedek" tarihi |
| Yedekten geri yükle | `src/app/yedek-yukle.tsx` | Ayarlardan ve ilk kurulumdaki hesap ekranından ("Yedeğim var, geri yükle"). Dosya seç → parola → özet (tarih, hesap/işlem sayısı) ve uyarı → tek işlemde değiştirir. PIN değişmez |
| Verileri sil | `src/app/verileri-sil.tsx` | Ayarlardan ve kilit ekranındaki "PIN'imi unuttum"dan. "SİL" yazınca veritabanı dosyası, anahtarı ve PIN silinir, uygulama tanıtıma döner |
| Bütçe düzenle | `src/app/butce.tsx` | Her gider kategorisine aylık limit; "Öneri · geçen ay" ipucu, boşları son 3 ayın ortalamasıyla doldurma, aylık toplam |
| Düzenli işlem | `src/app/duzenli/[id].tsx` | Tekrar kuralının tutarı, günü, hesabı; "Tekrarı durdur" (eklenmiş işlemler kalır) |

### Kredi kartı döngüsü (`src/lib/card.ts`)

- Kartta isteğe bağlı **hesap kesim günü** ve **son ödeme günü** (ayın günü). Kesim girilince son ödeme kesim + 10 olarak önerilir. Ay kısaysa ayın son günü alınır (31 → 28 Şubat).
- Kesim günü yapılan harcama o ekstreye girer.
- **Dönem borcu:** son kesime kadarki borç − kesimden sonra yapılan ödemeler. Son ödeme geçmediyse ve borç kaldıysa "Dönem borcu", yoksa açık dönem "Tahmini ekstre" olarak gösterilir.
- **Asgari ödeme (tahmini):** dönem borcunun limit 100 bin TL'ye kadar %20'si, 100-200 bin TL %30, üstü %40 (`MIN_PAYMENT_TIERS`). %20 ve %40 kesin; %30 dilimi Kasım 2026 basın haberlerine dayanıyor, BDDK metninden doğrulanmadı. Ekstredeki tutar esastır.
- **Bugün hangi kartla?** Bugünkü harcamanın son ödemesi en geç hangi kartta geliyorsa o.
- **Tekrar:** yeni gider/gelirde "Tekrarla" → her ay aynı gün (`src/lib/recurring.ts`). Vakti gelen tekrarlar kilit açılınca otomatik işleme dönüşür; her kural tek veritabanı işleminde, aynı ay iki kez yazılmaz. Uzun aradan sonra en çok 24 ay geriye yazılır. Gelecek tekrarlar Planla takviminde (altın nokta) ve 7 gün içindekiler ana sayfada görünür.
- **Taksit:** kartla giderde "Peşin" düğmesinden 2-24 taksit. Tutarın tamamı limitten hemen düşer; her ay bir taksit ekstreye girer. Bankalar gibi her taksit kuruşa aşağı yuvarlanır, artan kuruşlar ilk taksite eklenir (49.999 TL / 9 → ilk taksit 5.555,48, sonra 8 × 5.555,44; `installmentSplit`). Formdaki ön izleme de ilk taksiti ayrı yazar. Taksit yükü, kartın günleri varsa ödeneceği aya, yoksa taksit ayına göre sayılır.
- **Geçmiş tarihli kart harcaması:** son ödeme günü bugünden önce kalan taksitler (peşinde harcamanın kendisi) uygulama dışında ödenmiş sayılır; formda "Geçmiş taksitler ödendi" anahtarı çıkar, varsayılanı açık. Ödenmiş taksitler son ödeme gününde karta yapılmış ödeme gibi işlenir: kart borcundan, kullanılabilir limitten, ekstre ve hatırlatma tutarından düşer. Banka bakiyesine dokunmaz (açılış bakiyesi zaten bugünkü). Bütçe ve raporlar değişmez: harcama o aylarda yapıldı. Sayı kayıtta durur (`paid_installments`); düzenlemede tarih, taksit ya da kart değişirse bugüne göre yeniden hesaplanır. Ödemeleri transfer olarak ayrıca girdiysen anahtarı kapat, yoksa iki kez düşülür. Kartın günleri yoksa taksit ayının sonu son ödeme sayılır.

### Bütçe (`src/lib/budget.ts`)

- Kategori başına aylık limit. Yalnızca gider sayılır; transfer ve gelir sayılmaz.
- **Taksitli harcama** her ay kendi taksit payı kadar sayılır (12 taksitli 12.000 TL ayda 1.000 TL).
- Durum: %80'e kadar rahat (altın), %80 ve üstü yaklaştı (sarı), limiti geçince aştı (kırmızı).
- **Öneri:** son 3 ayın ortalaması, yalnızca harcama olan aylara bölünür, 100 TL'ye yukarı yuvarlanır. İlk açılışta "Öneriyi kullan" tek dokunuşla kurar.
- Bu ay için kalan gün (bugün dahil) ve "günde X harcayabilirsin" gösterilir; geçmiş aylarda yalnızca sonuç.
- Tek cümlelik uyarı önceliği: aşan kategori (diğer kategorilerdeki payla dengeleme önerisi) → yaklaşan kategori → "Plan yolunda". Yüzde ekleri Türkçe ses uyumuna göre (%98'i, %90'ı, %86'sı).
- Ana sayfada bütçe kartı; bütçe yoksa ve işlem varsa "Aylık bütçe kur" satırı.

### Raporlar (`src/lib/report.ts`)

- Gider bütçedeki gibi sayılır: taksit her ay kendi payı kadar. Ana sayfadaki "Aralık gideri" ise işlem tarihindeki tam tutardır; taksitli alışveriş olan ayda ikisi farklı çıkar.
- Ortalama: içinde gider olan, bitmiş aylar (bu ay yarım olduğu için girmez), son 6 ay.
- Kategori listesi en çok 6 satır; fazlası "Diğer"de toplanır. Her kategorinin kendi rengi var (`categoryColor`, `src/constants/categories.ts`); kullanıcının eklediği kategoriye kimliğinden türetilen sabit bir renk verilir.
- İçgörüler: ortalamaya göre fark; geçen aya göre en çok artan kategori (en az 100 TL), yoksa en büyük pay; gelirin yüzde kaçının harcandığı. Türkçe ekler (Market'te, Kafe'de, %30'u) kurala göre.

### Görünüm (`src/components/charts.tsx`, `src/components/motion.tsx`)

- Grafikler `react-native-svg` ile elde çizilir, ek kütüphane yok: yumuşak çizgi ve dolgulu alan (`AreaLine`), halka (`Donut`), çubuk (`Bars`), iki parçalı çubuk (`SplitBar`), ışık lekesi (`Glow`) ve geçiş (`Gradient`). SVG kimlikleri `useId` ile tekil (web'de aynı kimlik iki grafikte çakışmasın).
- Hareket `react-native-reanimated` ile: kartlar sırayla aşağıdan gelir (`Rise`), basınca hafifçe küçülür (`PressScale`), ana tutar sayarak yerine oturur (`CountUp`). Telefonda "animasyonları azalt" açıksa hareket yapılmaz.
- Ana sayfa: tarih ve günün saatine göre selam; net durum kartında bu ayki değişim ve son 6 ayın (veri başladığından beri) ay sonu net durum çizgisi; "Nereye gitti?" halkası (bu ayın en büyük 5 kategorisi).
- Hesaplar: varlık ve kart borcu oranı; kredi kartları kart yüzü olarak (borç, kullanım çubuğu %80'i geçince kırmızı, kullanılabilir limit).
- Alt çubuk yüzer; ortadaki altın "+" düğmesi işlem ekler.

### Ana ekran aracı (Premium, `src/lib/widget.ts`, `src/components/widget-sync.tsx`, `modules/akce-widget/`)

- Android ana ekran aracı (4×2, boyutu değişir): ayın harcaması (ana sayfadaki gibi tam tutar), bütçe varsa "günde X · Y kaldı" (son %20'de sarı, aşınca kırmızı), yoksa ayın geliri; 45 gün içindeki ilk ödeme (kart son ödemesi ya da düzenli gider; bugün/yarın altın renkte). Altın "+" işlem ekleme ekranını açar (`akce://islem-ekle`), aracın kendisi uygulamayı.
- Veritabanı şifreli olduğu için araç onu açmaz: uygulama kilidi açıkken özeti hesaplar (`widgetData`) ve uygulamanın kendi alanına (SharedPreferences) yazar. Ana ekranda araç yoksa hiçbir şey yazılmaz; son araç kaldırılınca özet silinir. "Tutarları gizle" açıksa tutarlar hiç yazılmaz, araçta ••• görünür.
- Araç kendini 3 saatte bir yeniler: "günde X" ve sıradaki ödeme tarihe göre değişir. Ay değiştiyse eski ayın rakamını göstermez, "Akçe'yi aç" der.
- Kilitliyken "+" ya da Premium'a dokunulursa PIN'den sonra o ekran açılır (`goAfterUnlock`, `src/components/guards.tsx`); başka ekranlarda kilit sonrası eskisi gibi ana sayfa.
- Ayarlar → Ana ekran: "Ana ekran aracını ekle" başlatıcının ekleme penceresini açar (Android 8+); açamazsa elle ekleme tarifi. Premium değilse (ve Google Play'den satın alınabiliyorsa) satır Premium'a götürür, araç "Premium ile açılır" der ama "+" çalışır.

### Altın, döviz ve yatırım fonu (`src/lib/assets.ts`, `src/prices/fetch.ts`, `src/components/asset-parts.tsx`)

- "Altın, döviz, fon" hesabı eklerken ne tutulduğu seçilir: gram (24 ayar), çeyrek, yarım, tam, ata/cumhuriyet, 22 ayar bilezik (gram), 14 ayar (gram), gümüş (gram), dolar, euro, sterlin, frank, yatırım fonu. Ya da "Diğer (TL ile)": eskisi gibi değeri elle girilen hesap (eski sürümden gelen altın hesapları da böyle kalır).
- Hesapta miktar (× 1000 tam sayı, `units_milli`) ve alış maliyeti tutulur; maliyet boş bırakılırsa bugünkü değer yazılır. Alış ve satış hesap ayrıntısındaki "Al" / "Sat" ile transfer olarak girilir; varlık hesabına dokunan her işlemde miktar da sorulur ("Güncel fiyatla … · tutara yaz" önerisiyle). Transfer gelir ya da gider sayılmaz; harcama raporları bozulmaz.
- Değer = miktar × güncel birim fiyat; net durum, ana sayfa grafiği ve yıl özeti bununla hesaplanır (geçmiş aylar da bugünkü fiyatla). Fiyat hiç alınamadıysa hesap TL defteriyle (maliyet ± işlemler) görünür.
- Fiyatlar: döviz TCMB günlük kurundan (today.xml, döviz alış); altın ve gümüş ons fiyatından (api.gold-api.com, USD) × TCMB dolar kuru ÷ 31,1034768. Sikkelerde değer metal içeriğidir (brüt gram × 0,916); kuyumcu fiyatı işçilik ve makasla farklı olabilir, ekranda yazılıdır.
- Yatırım fonu: 3 karakterli TEFAS kodu yazılır (ör. AFT), TEFAS'ta aranır; bulunursa fonun adı ve son pay fiyatı gösterilir. Varlık kodu `fon:AFT`, birimi "pay" (3 ondalığa kadar). Fiyat `https://www.tefas.gov.tr/api/funds/fonFiyatBilgiGetir` (POST `{fonKodu, dil: 'TR', periyod: 1}`, son bir ay) yanıtının son günüdür; değişim bir önceki iş günüyle. TEFAS fiyatı günde bir kez (iş günü akşamı) yayımlanır. İstekte yalnızca fon kodu gider. Web sürümünde TEFAS CORS izni vermediği için fon fiyatı alınamaz (uygulamada sorun yok).
- İstekler yalnızca altın/döviz/fon hesabı varken ve son fiyat 15 dakikadan eskiyse yapılır (kilit açılınca, uygulamaya dönünce, Hesaplar'daki yenile düğmesiyle); yalnızca gereken kaynağa gidilir (yalnızca dolar tutan gold-api'ye, yalnızca fon tutan TCMB'ye gitmez). İsteklerde miktar, tutar ya da kimlik bilgisi yoktur. Son fiyatlar şifreli veritabanında (`settings.prices`) saklanır; gün değişince önceki günün son fiyatı "dünden bu yana" değişim için tutulur.
- Kâr/zarar ortalama maliyetle: alışta miktar ve maliyet eklenir, satışta çıkan miktar ortalama maliyetinden düşer, aradaki fark "satışlardan kâr/zarar" olur. Hesaplar'da miktar ve yüzde, hesap ayrıntısında maliyet ve tutar. Kâr/zarar Premium (Play yoksa herkese açık); miktar, fiyat ve değer ücretsiz.
- "Tutarları gizle" açıkken miktarlar da gizlenir; birim fiyatlar herkese açık bilgi olduğu için görünür.

### Paranın gerçek değeri (`src/lib/real-value.ts`, `src/lib/market-history.ts`, `src/app/gercek-deger.tsx`)

- Ana sayfada kart (hesap varsa): banka ve nakitteki artı bakiyenin, son açıklanan yıllık enflasyonla ayda ve yılda ne kadar alım gücü kaybedeceği ("faiz getirmiyorsa"). Ücretsiz.
- Ekran: yıllık enflasyon ve nakdin erimesi (ücretsiz); birikimin enflasyonla karşılaştırması, "aynı para gram altında / dolarda / faizsiz TL'de olsaydı", son üç tam ayın harcaması ve geliri geçen yılın aynı aylarına ve TÜFE'ye göre (Premium; Play yoksa herkese açık).
- Dönemler: bu yıl, son 12 ay, başından beri (kayıtların başladığı günden). Kayıtlara sığmayan dönem gösterilmez; 28 günden kısa geçmişte karşılaştırma yok.
- Yöntem: başlangıçtaki net durum o günün fiyatlarıyla, bugünkü güncel fiyatla değerlenir. Dönem içinde eklenen para (fiyatsız net durumun ay ay değişimi = gelir − gider) ayın ortasında eklenmiş sayılır. "Alım gücünü korumak için gereken" = başlangıç ve eklenen her para, eklendiği günden bugüne TÜFE ile büyütülmüş. Gerçek kazanç/kayıp = bugün − gereken. Altın/dolar senaryosu aynı paraları o günün fiyatından alıp bugünkü fiyatla değerler.
- Veri: `market-history.ts` 2018'den bu yana TÜFE aylık değişimi (TÜİK, TCMB "Tüketici Fiyatları" tablosu) ve ay sonu kurları (TCMB kur arşivi, döviz alış), altın/gümüş ons fiyatı (USD, ay sonu). `python3 scripts/market-history.py --fetch` TÜFE ve kurları TCMB'den yeniler; ons fiyatları `scripts/data/metals.json`'a elle eklenir. Tutarlılık denetimi: 12 aylık değişimlerin çarpımı açıklanan yıllık değişimle 0,35 puan içinde olmalı. Her sürümde güncellenmeli.
- Açıklanmamış aylar son üç ayın ortalamasıyla tahmin edilir ve "tahmini" yazılır. Tablodan sonraki aylar için uygulama gördüğü fiyatları ay ay kaydeder (`settings.priceMonths`, son 36 ay); aralar logaritmik ara değerle. Fonların geçmiş fiyatı yalnızca bu kayıttan bilinir; yoksa başlangıçta TL defteriyle sayılır.
- Ekran açılınca güncel altın ve dolar fiyatı istenir (yalnızca 15 dakikadan eskiyse); istekte kullanıcıya ait bilgi yoktur. Hesaplar cihazda.

### Maaş günü, günlük harcama hakkı, hedefler (`src/lib/plan.ts`, `src/lib/goals.ts`, `src/app/maas-gunu.tsx`, `src/components/goal-plan.tsx`)

- Maaş günü: Ayarlar'dan seçilen gün; yoksa düzenli maaş kaydının günü (en büyüğü; maaş yoksa en büyük düzenli gelir); o da yoksa son dört ayda Maaş kategorisindeki gelirlerin en sık günü. Bulunamazsa dönem takvim ayıdır.
- Dönem: maaş gününden bir sonraki maaş gününün bir gün öncesine. Maaş en çok 4 gün erken yattıysa (hafta sonu, bayram) dönem o gün başlar. Kısa ayda ayın son günü.
- Günlük harcama hakkı (ana sayfa kartı, ücretsiz) = (dönemin geliri − sabit giderler − birikim planı − dönemde yapılan diğer harcamalar) ÷ kalan gün. Gelir: dönemde kaydedilen gelir + henüz işlenmemiş düzenli gelir; hiç yoksa son üç ayın ortalaması ("tahmini"). Sabit: dönemdeki düzenli giderler (ödenmiş ya da gelecek) ve önceki dönemlerde yapılmış alışverişlerin bu döneme düşen taksitleri (kategoriye göre toplanır). Düzenli kuraldan oluşan işlem (aynı hesap, kategori, tutar, gün) iki kez sayılmaz. Transferler (kart ödemesi dahil) sayılmaz: kart harcaması yapıldığı gün sayılır. Bugünün harcaması günün başındaki haktan düşer; kart, dönem planının üstüne çıkınca kırmızı olur.
- Maaş günü ritüeli: dönemin ilk 5 günü, maaş yatmış ve plan yapılmamışsa ana sayfada "Maaş günü" kartı; maaş günü 10:00'da bildirim (Ayarlar › Bildirimler › Maaş günü). Ekranda gelir, sabit giderler, birikim (%10, %20, hedeflere göre ya da elle) ve sonuçta günlük hak. Plan `settings.periodPlan`'da (dönem başlangıcı, birikim, hedeflere eklenen); yalnızca o dönem için geçerli.
- Hedefler (Planla › Hedefler): ad, simge, tutar, isteğe bağlı tarih ve bağlı hesap. Bağlı hesap varsa ilerleme o hesabın bakiyesidir (altın/döviz güncel değerle), yoksa elle eklenen/çıkarılan tutarlar (`goal_moves`; hesap bakiyesini değiştirmez). Aylık gereken = kalan ÷ hedef tarihe kalan ay (kısmi ay tam sayılır). Maaş gününde birikim, elle beslenen hedeflere önce aylık ihtiyaca göre, artanı eşit dağıtılır; aynı dönemde ikinci kez eklenmez. Ücretsiz sürümde aynı anda 2 açık hedef, Premium'da sınırsız. Veritabanı v14 (`goals`, `goal_moves`), yedeğe dahil; eski yedekte yoksa boş sayılır.

### Yılın özeti (`src/lib/insights.ts`, `src/app/yil-ozeti.tsx`)

- Aralık ayında o yıl, Ocak ayında geçen yıl için ana sayfada "… özetin hazır" kartı çıkar; yılda en az 30 işlem gerekir. Ücretsiz.
- Hikâye gibi sayfalar (sol üçte bir geri, sağ ileri): gelir, gider (hiç harcama yapılmayan gün sayısı), birikim oranı, en çok harcanan 5 kategori, aylar (en pahalı ay vurgulu), alışkanlık (en sık gidilen yer: aynı açıklama en az 3 kez; en büyük harcama), kapanışta yıl sonu net durumu. "Paylaş" tutar içermez: kayıt sayısı, birikim oranı, en çok harcanan kategori ve harcamasız gün sayısı.
- Gider bütçedeki gibi sayılır (taksit her ay kendi payı kadar); en pahalı ve en tutumlu ay yalnızca bitmiş aylardan seçilir.

### Son 12 ay (Premium, `src/components/year-view.tsx`)

- Raporlar'da: 12 ayın ay sonu net durum çizgisi, ay ay gelir ve gider çubukları, yılın gelir, gider ve birikim oranı, en çok biriktirilen ay.
- Premium değilse kart soluk ön izleme ve "Premium'a bak" düğmesiyle görünür. Google Play kullanılamıyorsa (web, yan yükleme) herkese açıktır.

### Bildirimler (`src/lib/reminders.ts`, `src/notify/`)

- Yerel bildirim; sunucu yok, veri cihazdan çıkmaz. İzin, ilk hesap eklenince bir kez istenir (Android 13+); sonra Ayarlar'dan.
- **Kart son ödeme:** sıradaki ödemenin 3 gün öncesi ve son günü, 10:00. Borç ve asgari tutar yazar (dönem açıksa "tahmini"). Ödenince kalkar.
- **Hesap kesimi:** kesimden bir gün önce 10:00; açık dönemde o ana kadarki harcama.
- **Bütçe uyarısı:** işlem eklenince kategori %80'i ya da limiti yeni geçtiyse hemen, eşik başına bir kez.
- **Günlük hatırlatma:** 21:00, önümüzdeki 14 gün; o gün işlem eklendiyse o günün hatırlatması gelmez. Uygulama 14 gün açılmazsa durur.
- Plan kilit açıkken veri ya da ayar değişince baştan kurulur (eskiler silinir). Saatler yaklaşık (Android "best effort"; tam saat izni istenmez).
- "Tutarları gizle" açıksa bildirim metninde tutar yazılmaz (kilit ekranında görünür).
- Bildirim simgesi `assets/images/notification-icon.png` (beyaz, saydam zemin; `app.json` eklentisinde).

### Şifreli yedek (`src/lib/backup.ts`, `src/storage/backup.ts`, `src/backup/`)

- Dosya JSON metni: `{format: 'akce-yedek', v: 1, kdf: {scrypt, N, r, p, salt}, cipher: 'aes-256-gcm', nonce, data}`. İçerik (`accounts`, `categories`, `transactions`, `receipt_photos`, `recurring`, `budgets`, `settings` tablolarının satırları ve şema sürümü) AES-256-GCM ile şifreli; anahtar yedek parolasından scrypt ile (N=2^16, r=8, p=1; 64 MiB) türetilir. Başlık şifrelemeye ek veri olarak bağlı: maliyeti düşürmek ya da veriyi değiştirmek çözmeyi bozar.
- Parola PIN değildir (4 hane dışarı çıkan dosya için zayıf) ve hiçbir yerde saklanmaz: unutulursa yedek açılamaz. PIN ve veritabanı anahtarı yedekte yok.
- Kütüphane: `@noble/hashes` (scrypt), `@noble/ciphers` (AES-GCM); saf JS, telefonda, web'de ve testte aynı kod. Tuz ve nonce `expo-crypto` ile.
- Geri yükleme tek SQLite işleminde: önce silinir, sonra yazılır; bir satır bile yazılamazsa hiçbir şey değişmez. Yalnızca tabloda olan sütunlar yazılır, eski şemalı yedekte olmayan sütun varsayılanını alır; daha yeni şemalı yedek reddedilir ("uygulamayı güncelle").
- Dosya `expo-file-system` ile önbelleğe yazılır, `expo-sharing` ile paylaşılır; seçme `expo-document-picker`. Web ön izlemesinde indirme olur.

### Excel'e aktarma (`src/lib/csv.ts`)

- Türkçe Excel'in çift tıkla açtığı CSV: UTF-8 BOM, `;` ayraç, CRLF. Tutar işaretli sayı (`-1250,50`), tarih `14.12.2026`. Sütunlar: Tarih, Tür, Kategori, Hesap, Karşı hesap, Tutar (TL), Taksit, Ödenmiş taksit, Not.
- `=`, `+`, `-`, `@` ile başlayan metinlerin başına `'` eklenir (Excel formül olarak çalıştırmasın).
- Dosya şifresizdir; paylaşım sayfasıyla gider.

### Eski fiş görüntüleri

- Fiş fotoğrafından okuma ve karekodla ekleme kaldırıldı (1.0.14). Önceden kaydedilmiş fiş görüntüleri silinmez: işlemi açınca "Fiş görüntüsü" satırı görünür, listede küçük fiş simgesi durur, şifreli yedeğe girer. Veritabanında `receipt_photos` tablosu, `seller_id` ve `doc_id` sütunları duruyor (şema değişmedi).

### Akçe Premium (`src/lib/premium.ts`, `src/state/premium.tsx`, `src/app/premium.tsx`, `modules/akce-billing/`)

- **Tek abonelik, iki plan:** Google Play'de `akce_premium` ürünü, `aylik` ve `yillik` temel planları; ücretsiz deneme `deneme-7-gun` teklifi. Fiyat, deneme ve para birimi Google Play'den okunur; Play Console kurulumu `docs/06-premium-kurulum.md`'de.
- **Yerel modül `modules/akce-billing`** (Android, Google Play Faturalandırma Kitaplığı 9): ürünleri listeler, satın alma penceresini açar, satın alımı onaylar (3 gün içinde onaylanmazsa Google iade eder) ve etkin aboneliği sorar. Uygulamanın sunucusu yok; durum her açılışta ve uygulamaya her dönüşte Google Play'den sorulur.
- **Premium ekranı:** planlar (yıllık önce, "%… tasarruf" ve aylık karşılığı), deneme varsa "7 gün ücretsiz dene", altında Google Play kurallarına göre açık koşullar (fiyat, dönem, otomatik yenileme, iptal). "Satın alımları geri yükle" ve Premium üyelere "Aboneliği yönet" (Google Play abonelikler sayfası).
- **Web'de denemek için:** geliştirmede `globalThis.__akceBillingFake` ile sahte Google Play verilebilir (`src/billing/billing.ts`).

### Otomatik kilit

- Arka planda ayarlanan süreden (varsayılan 5 dk) uzun kalınca kilitlenir ve bellekteki veri bırakılır. Uygulamanın kendi açtığı paylaşım, dosya seçici, bildirim izni ve telefon ayarları ekranlarında 15 dakikaya kadar kilitlenmez (`allowLeave`).
- Parmak izi her kilitte yalnız bir kez kendiliğinden sorulur; aynı anda iki sistem istemi açılmaz.

### Yedek hatırlatması (`src/lib/backup-reminder.ts`)

- En az 20 işlem varken hiç yedek yoksa ya da son yedek 30 günden eskiyse ana sayfada "Yedek zamanı" kartı: "Şifreli yedek al" ya da "Sonra" (14 gün susar; tarih veritabanında `backupSnoozeUntil`). Bildirim değil.

### Ekran görüntüsünü engelle

- Ayarlar → Güvenlik (yalnızca Android). Açıkken Akçe'de ekran görüntüsü ve ekran kaydı alınamaz, son uygulamalar listesinde içerik boş görünür (`FLAG_SECURE`, `AkceScreen.setSecure`, yerel modül `modules/akce-screen`). Varsayılan kapalı. Kilit açılıp ayarlar yüklenince uygulanır.

### Tutarları gizle

- Ayarlardan ya da ana sayfadaki göz simgesinden. Açıkken ekrandaki bütün tutarlar ve içgörü cümlelerindeki tutarlar "••• ₺" görünür; yüzdeler ve grafikler kalır. Girdi kutularında (düzenleme) gerçek tutar görünür.
- Ekranlar tutarı `useMoney()` (`src/hooks/use-money.ts`) ile biçimler. Genel bir bayrak işe yaramaz: React Compiler biçimlendirmeyi saf sanıp eski metni önbellekte tutar. Yeni ekranda `formatTL`'yi doğrudan değil bu kancadan al.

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
| Hesaplar ve işlemler | `akce.db` (SQLite) | **SQLCipher** ile şifreli. Tutarlar kuruş cinsinden tam sayı. Şema sürümü `PRAGMA user_version` ile (şu an 12: v3 transfer için `to_account_id`, v4 kartta `statement_day` ve `due_day`, v5 işlemde `installments`, v6 `recurring` tablosu, v7 `budgets` tablosu, v8 `settings` tablosu, v9 işlemde `paid_installments`, v10 `categories` tablosu, v11 işlemde `seller_id` ve `doc_id`, v12 `receipt_photos` tablosu: fiş görüntüsü). Geçişler tek işlemde yapılır, yarım kalmaz. Yabancı anahtarlar açık. |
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

### Expo hesabı olmadan, yerelde test APK'sı

JDK 17+ ve Android SDK (platform 37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1) gerekir.

```bash
cd app
npx expo prebuild --platform android --no-install   # android/ üretilir, repoya girmez (.gitignore)
echo "sdk.dir=/opt/android-sdk" > android/local.properties
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
# → android/app/build/outputs/apk/release/app-release.apk
```

- `arm64-v8a` yalnızca 64 bit telefonlar içindir (son yıllardaki Android telefonların neredeyse hepsi); derleme süresini dörtte birine indirir.
- Bu APK Expo şablonunun **hata ayıklama anahtarıyla** imzalanır: test içindir. Play Store sürümü başka anahtarla imzalanacağı için, mağazadan kurmadan önce bu test sürümünü kaldırmak gerekir (veriler de gider).
- `prebuild` `package.json`'daki `android`/`ios` betiklerini değiştirir; geri al (`git checkout package.json`).

## Henüz olmayanlar

- Hazır kategorileri gizleme.
