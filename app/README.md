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
| Hızlı işlem ekle | `src/app/islem-ekle.tsx` | **Tutar → kategori → Kaydet, 3 dokunuş.** Gider/gelir, son kullanılan 6 kategori + "Tüm kategoriler", hesap önerisi. Yeni giderde sağ üstteki fiş simgesi **karekodu ya da fişi okur** |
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
- **Taksit:** kartla giderde "Peşin" düğmesinden 2-24 taksit. Tutarın tamamı limitten hemen düşer; her ay bir taksit ekstreye girer (kuruş artığı ilk taksitte). Taksit yükü, kartın günleri varsa ödeneceği aya, yoksa taksit ayına göre sayılır.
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
- Kategori listesi en çok 6 satır; fazlası "Diğer"de toplanır. Tek renk: kategori ikon ve adıyla ayırt edilir.
- İçgörüler: ortalamaya göre fark; geçen aya göre en çok artan kategori (en az 100 TL), yoksa en büyük pay; gelirin yüzde kaçının harcandığı. Türkçe ekler (Market'te, Kafe'de, %30'u) kurala göre.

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

### Karekodla ekleme (`src/lib/qr-invoice.ts`, `src/components/qr-scanner.tsx`)

- Yeni gider formunda sağ üstteki fiş simgesi → **Karekod okut**: kamera açılır, e-Arşiv / e-Fatura / e-Adisyon karekodu çerçeveye gelince okunur. Fener düğmesi var.
- Karekod GİB'in "Karekod Standardı Kılavuzu"ndaki JSON'dur: tutar (`odenecek`, yoksa `vergidahil`; e-Adisyonda `ödenecek(TRY)`), tarih (`tarih`, YYYY-AA-GG), satıcının vergi numarası (`vkntckn`), belgenin tekil numarası (`ettn`). Tutar ve tarih kesindir.
- **İşyeri adı karekodda yok.** İlk seferde not olarak yazılır; aynı vergi numarasından sonraki faturada not ve kategori kendiliğinden gelir.
- **Aynı fatura iki kez eklenmez:** ETTN kayıtlıysa "Bu fatura zaten eklenmiş" (tarih, tutar, not) çıkar; "Vazgeç" ya da "Yine de ekle".
- Döviz faturası (USD/EUR) doldurulmaz, "tutarı TL olarak elle gir" der. İade faturası gelir (İade kategorisi) olarak doldurulur. Fatura karekodu olmayan (Wi-Fi, bağlantı) karekodlarda tarama sürer, ne olduğunu söyler.
- Fotoğraf çek / galeriden seç ile gelen fotoğrafta da karekod aranır (e-postayla gelen faturanın ekran görüntüsü gibi): varsa tutar ve tarih karekoddan, işyeri adı fotoğraftaki yazıdan alınır.
- Görüntü kaydedilmez, hiçbir yere gönderilmez. Canlı okuma `expo-camera` (ML Kit); fotoğraftaki karekod kendi modülümüzde (ML Kit, uygulamanın içinde).
- Yazar kasa (ÖKC) fişlerinde fatura karekodu yok; e-belge karekodu yalnızca doğrulama bağlantısı taşıyor (tutar yok). Bunlar için "Fotoğraf çek".
- Kayıtta `seller_id` ve `doc_id` sütunları (şema v11).

### Fişten okuma (`src/lib/receipt.ts`, `src/ocr/`, `modules/akce-ocr/`)

- Yeni gider formunda sağ üstteki fiş simgesi → "Fotoğraf çek" ya da "Galeriden seç". Tutar, tarih, not (işyeri adı) ve kategori doldurulur; altında "Fişten okundu: … Kaydetmeden önce kontrol et." yazar. Kaydetmek yine kullanıcıda.
- **Fotoğraf telefondan çıkmaz, internet gerekmez.** Yazı tanıma Google ML Kit ile cihazda yapılır; model uygulamanın içindedir (Play hizmetleri indirmesi yok). Yerel Expo modülü: `modules/akce-ocr` (Android). Büyük fotoğraf okumadan önce küçültülür, EXIF yönü düzeltilir.
- Ayrıştırma saf JS ve testli (`receipt.test.ts`): satırlar konumlarına göre birleştirilir (etiket solda, tutar sağda), "GENEL TOPLAM / ÖDENECEK / TOPLAM / TUTAR" önceliğiyle toplam bulunur; TOPKDV, ara toplam, indirim, para üstü toplam sayılmaz. Ödeme satırı (kredi kartı / nakit) aynı tutarı gösteriyorsa güven yüksek. Etiket yoksa en büyük yıldızlı tutar. OCR'ın O/0 karışması düzeltilir.
- **Açıklama "Firma - Ürün - ağırlık"**: tek üründe birim fiyat × miktar = tutar da yazılır: "Opet Petrolcülük - Motorin - 45,90 x 32,15 lt = 1.475,69", "Yeşil Manav - Domates - 29,90 x 1,25 kg = 37,38" (çarpım tutarı %1 içinde tutmuyorsa birim fiyat yanlış okunmuştur, yalnızca miktar yazılır; gr/ml'de kilo/litre fiyatı da denenir; 80 harfe sığmazsa yalnızca miktar); birkaç üründe "Migros - Süt 1 lt, Ekmek 350 gr +3 ürün" (en çok 80 harf). Ürünler TOPLAM'dan önceki kalem satırlarından; miktar "1,250 KG X 29,90" satırından. Kayıt no, MERSİS, vergi dairesi, telefon, terminal no, kasiyer gibi satırlar açıklamaya girmez.
- **Birim fiyat tutar sayılmaz**: "X 45,90", "29,90 TL/KG", "BİRİM FİYAT", "LT FİYATI" satırlarındaki tutarlar ve "32,15 LT" gibi miktarlar toplam adayı değildir. TOPLAM etiketinin altındaki satır bir kalemse oradan tutar alınmaz.
- **Tartı etiketi** (şarküteri, kasap, manav): "AMB.TAR · T.E.T.T. · B.FİYAT · NET KG · TUTAR" gibi başlık satırı tanınır, değerler alttaki satırdan sütun sütun eşlenir: tutar TUTAR'ın, ağırlık NET'in, birim fiyat B.FİYAT'ın altından (birim fiyat yalnızca açıklamaya girer, tutar sayılmaz); tarihler yok sayılır. Başlık satırı işyeri adı ya da ürün sayılmaz. Açıklama "Dana Kıyma - 449,90 x 0,418 kg = 187,88" (üstte market adı varsa "Migros - Beyaz Peynir - 289,90 x 0,5 kg = 144,95"). Değerler satır içindeyse ("NET: 1,253 KG") de okunur. Fişte TOPLAM / ÖDENECEK varsa o esas.
- **Eğik ya da yan çekilmiş fotoğraf**: satırların eğimi ve gerçek yüksekliği (ML Kit köşe noktaları) ölçülür, satırlar her açıda (90° yan dahil) düzeltilerek birleştirilir; sağdaki tutar alt satıra kaymaz.
- Tutar etiketin **sağında ya da altında** aranır: "385.00  0,488  TUTAR" satırında soldaki 385.00 birim fiyat sütunudur, tutar TUTAR'ın altındaki 187,88'dir.
- Logo okunamazsa işyeri adı fişteki web adresinden ("citlekci.com.tr" → "Citlekci"). Kayıt/kod satırları ("TR-19-K-009628") ürün adı olmaz.
- Eşit aralıklı etiket yazısında ince harfin (I) çevresi boşluk sanılır ("CEK IRDEGI"): telefon kelimelerin konumunu da gönderir, satırdaki diğer boşlukların yarısından dar bir boşluk birleştirilir.
- Ağırlık başlık-değer eşleşmesiyle bulunamazsa: etikette NET/AĞIRLIK/KG geçiyorsa tek üç ondalıklı sayı ("0,488") ağırlıktır.
- Fişten okumadan sonra **"Okunan yazıyı paylaş"**: telefonun fotoğraftan okuduğu ham yazı paylaşılabilir (yanlış okumayı bildirmek için).

### Fiş görüntüsü

- Fotoğraftan okunan fişin küçültülmüş kopyası işlemle birlikte saklanır: uzun kenar en çok 2000 piksel, gri tonlu JPEG (kalite 60), çoğunlukla 100-300 KB. Yazı okunaklı kalır.
- Görüntü **uygulamanın veritabanında** (`receipt_photos` tablosu, SQLCipher ile şifreli) durur; telefonun galerisine ya da dosyalarına yazılmaz. Kamera fotoğrafının aslı uygulamanın geçici klasöründe kalır, kaydedilmez.
- Küçültme cihazda: Android'de `AkceOcr.compress` (EXIF yönü düzeltilir), web denemesinde tuval. Okuma ile aynı anda yapılır.
- Formda "Fiş görüntüsü işlemle birlikte saklanacak" satırı; dokununca tam ekran açılır, − / + ya da dokunarak 3 kata kadar büyütülür, iki yönde kaydırılır. Kaydetmeden "Görüntüyü saklama" denebilir.
- Kayıtlı işlemi açınca "Fiş görüntüsü" satırı; görüntü yalnızca o an veritabanından okunur (işlem listesi görüntüleri belleğe almaz). "Fiş görüntüsünü sil" yalnızca görüntüyü siler, işlem kalır. İşlem silinince görüntü de silinir (`ON DELETE CASCADE`).
- Listede fişli işlemin adının yanında küçük fiş simgesi.
- Şifreli yedeğe görüntüler de girer; eski yedeklerde tablo yoksa boş sayılır.
- Türkçe harf basamayan etiketlerde ("CEKIRDEGI", "KIYMA") ünlü uyumuna göre i/ı seçilir: "Cekirdegi", "Kıyma".
- Tarih: "TARİH" satırı öncelikli; gelecekteki, 2 yıldan eski ve geçersiz tarih alınmaz. İşyeri: üstteki ilk anlamlı satır (adres, vergi no, telefon atlanır; "A.Ş., LTD, TİC." kesilir); POS slibinde banka adı atlanıp "ÜYE İŞYERİ" alınır.
- Kategori: önce aynı nota daha önce verdiğin kategori, yoksa kelimeler (MOTORİN → Akaryakıt, ECZANE → Sağlık, MİGROS/BİM/A101 → Market…).
- İzin: yalnızca kamera, yalnızca "Fotoğraf çek"e basınca istenir. Galeri, Android'in fotoğraf seçicisiyle izinsiz açılır. Mikrofon izni engelli. Android 9 ve altında kamera açılmazsa galeriden seçmek önerilir.
- Web'de ve iOS'ta şimdilik yok (simge görünmez). Geliştirmede web'de denemek için `globalThis.__akceOcrFake` sahte satırları kullanılır.

### Akçe Premium (`src/lib/premium.ts`, `src/state/premium.tsx`, `src/app/premium.tsx`, `modules/akce-billing/`)

- **Tek abonelik, iki plan:** Google Play'de `akce_premium` ürünü, `aylik` ve `yillik` temel planları; ücretsiz deneme `deneme-7-gun` teklifi. Fiyat, deneme ve para birimi Google Play'den okunur; Play Console kurulumu `docs/06-premium-kurulum.md`'de.
- **Yerel modül `modules/akce-billing`** (Android, Google Play Faturalandırma Kitaplığı 9): ürünleri listeler, satın alma penceresini açar, satın alımı onaylar (3 gün içinde onaylanmazsa Google iade eder) ve etkin aboneliği sorar. Uygulamanın sunucusu yok; durum her açılışta ve uygulamaya her dönüşte Google Play'den sorulur.
- **Ücretsiz sınır:** fiş fotoğrafı ayda 10 kez okunur (yazı çıktıysa sayılır; sayaç ayarlar tablosunda `ocrUsage`, ay değişince sıfırlanır). Karekod sınırsız. Sınır yalnızca Premium satın alınabilirken uygulanır: Google Play ya da fiyatlar yoksa kimse engellenmez.
- **Premium ekranı:** planlar (yıllık önce, "%… tasarruf" ve aylık karşılığı), deneme varsa "7 gün ücretsiz dene", altında Google Play kurallarına göre açık koşullar (fiyat, dönem, otomatik yenileme, iptal). "Satın alımları geri yükle" ve Premium üyelere "Aboneliği yönet" (Google Play abonelikler sayfası).
- **Web'de denemek için:** geliştirmede `globalThis.__akceBillingFake` ile sahte Google Play verilebilir (`src/billing/billing.ts`).

### Otomatik kilit

- Arka planda ayarlanan süreden (varsayılan 5 dk) uzun kalınca kilitlenir ve bellekteki veri bırakılır. Uygulamanın kendi açtığı paylaşım, dosya seçici, bildirim izni ve telefon ayarları ekranlarında 15 dakikaya kadar kilitlenmez (`allowLeave`).
- Parmak izi her kilitte yalnız bir kez kendiliğinden sorulur; aynı anda iki sistem istemi açılmaz.

### Yedek hatırlatması (`src/lib/backup-reminder.ts`)

- En az 20 işlem varken hiç yedek yoksa ya da son yedek 30 günden eskiyse ana sayfada "Yedek zamanı" kartı: "Şifreli yedek al" ya da "Sonra" (14 gün susar; tarih veritabanında `backupSnoozeUntil`). Bildirim değil.

### Ekran görüntüsünü engelle

- Ayarlar → Güvenlik (yalnızca Android). Açıkken Akçe'de ekran görüntüsü ve ekran kaydı alınamaz, son uygulamalar listesinde içerik boş görünür (`FLAG_SECURE`, `AkceOcr.setSecure`). Varsayılan kapalı. Kilit açılıp ayarlar yüklenince uygulanır.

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

- iOS'ta fiş fotoğrafından okuma (Vision). Karekod okuma iOS'ta çalışacak şekilde yazıldı ama denenmedi.
- Hazır kategorileri gizleme.
