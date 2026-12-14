# 01 · Rakip Analizi

> Amaç: Play Store "Finans" kategorisinde kimlerle yarıştığımızı, kullanıcıların neden bu uygulamaları bıraktığını ve bizim nerede ayrışacağımızı netleştirmek.

## 1. Rakip grupları

### A) Global bütçe uygulamaları (Türkçe desteği olanlar)

| Uygulama | Güçlü yanı | Zayıf yanı (bizim fırsatımız) |
|---|---|---|
| **Money Manager** (Realbyte) | Ücretsiz, çok özellikli, sevilen; reklamlı + tek seferlik premium | Görünümü eski, Türkiye'ye özel kart/taksit mantığı yok |
| **Spendee** (BudgetBakers) | Görsel olarak en şık olanlardan; ortak cüzdan | Ücretsiz sürüm kısıtlı; taksit, kesim günü, altın yok |
| **Wallet** (BudgetBakers) | Çoklu döviz, banka bağlantısı (yurt dışı) | Türk bankalarıyla otomatik bağlantı yok, karmaşık |
| **Money Lover** | Türkiye listelerinde sık önerilen; bütçe + harcama | Genel amaçlı, yerel ihtiyaçlara özel değil |
| **Monefy** | Çok hızlı harcama girişi | Çok basit; kart, yatırım yok |
| **YNAB** | Güçlü bütçe metodu | Pahalı, öğrenmesi zor, Türkiye'ye uygun değil |

### B) Yerli küçük uygulamalar

| Uygulama | Not |
|---|---|
| Hesap Kitap: Gelir Gider (ASSOS) | Basit gelir-gider defteri |
| GiderimVar | Hızlı kayıt + aylık limit |
| Paramla (iOS) | Altın, döviz, fon, hisse, kripto portföy takibi; harcama yok |
| Döviz/altın fiyat uygulamaları | Sadece fiyat; kişisel varlık takibi zayıf |

**Gözlem:** Yerli uygulamalar ya sadece **harcama defteri** ya da sadece **portföy takibi**. İkisini birleştiren, kredi kartı ve taksit mantığını anlayan, premium görünümlü bir uygulama boşluğu var.

### C) Bankaların kendi uygulamaları (en büyük uzun vadeli tehdit)

Açık bankacılıkla birlikte bazı bankalar diğer bankalardaki hesap ve kartları da kendi uygulamasında gösteriyor (ör. Ziraat Mobil). Türkiye'de 16 milyonu aşkın kişinin açık bankacılık kullandığı açıklandı.

**Bizim cevabımız:**
- Bankadan bağımsızız. Kullanıcıya kendi ürününü satmaya çalışmıyoruz.
- **Nakit, altın, döviz, yatırım ve taksit planı** gibi bankanın göstermediği şeyleri de birlikte gösteriyoruz.
- Banka uygulaması "ne oldu"yu gösterir. Biz "ne olacak"ı gösteririz: gelecek ayların taksit yükü, ödeme takvimi, enflasyona göre gerçek değer.

## 2. Kullanıcılar bu uygulamaları neden bırakıyor?

Yorumlardan ve sektör yazılarından çıkan ortak şikayetler:

| # | Şikayet | Bizim çözümümüz |
|---|---|---|
| 1 | **Elle giriş yorucu.** Birkaç hafta sonra kayıt bırakılıyor, veri eskiyor. | 3 saniyede giriş, akıllı varsayılanlar (son kategori, son hesap), tekrarlayan işlemler otomatik. Sonraki aşamalarda ses, fiş fotoğrafı, ekstre aktarma. |
| 2 | **Yanlış kategori.** Otomatik sınıflama hata yapıyor. | Kullanıcının alışkanlığından öğrenen öneri; tek dokunuşla düzeltme. |
| 3 | **Senkronizasyon kopuyor.** "Bir haftadır hiçbir şey gelmemiş." | İlk sürümde banka bağlantısına bağımlı değiliz. Veri telefonda, her zaman çalışır. |
| 4 | **Raporlar "ne yapmalıyım"ı söylemiyor.** | Her raporun altında tek cümlelik, uygulanabilir öneri ("Bu ay restoranda geçen aydan 800 ₺ fazla"). |
| 5 | **Suçlayıcı ton.** "Bütçeyi aştın!" kullanıcıyı uygulamadan kaçırıyor. | Koç gibi, sakin ve yapıcı dil. Kırmızı alarm yerine yönlendirme. |
| 6 | **Bütçe kurmak zor, eskiyince baştan kurmak gerekiyor.** | Geçmiş harcamadan otomatik bütçe önerisi; her ay tek dokunuşla güncelleme. |

## 3. Konumlandırma

**Tek cümle:**
> "Kartların, taksitlerin, nakdin, altının ve yatırımların; Türkiye'nin parasal gerçeklerine göre tasarlanmış tek ekranda."

**Üç imza özellik** (mağaza görsellerinin ilk üç karesi):
1. **Taksit takvimi:** Gelecek aylarda kartlarına ne kadar borç geleceğini gör.
2. **"Bugün hangi kartla ödemeliyim?":** En uzun faizsiz süreyi veren kart.
3. **Gerçek servet:** Tüm varlıklarının TL, altın ve enflasyon karşısındaki gerçek değeri.

**Güven mesajı:** "Banka şifreni asla istemeyiz. Verilerin telefonunda şifreli durur."

## Kaynaklar
- [NerdWallet: Best expense tracker apps](https://www.nerdwallet.com/finance/learn/best-expense-tracker-apps)
- [Guiding Tech: Best Android apps for budgeting in 2026](https://www.guidingtech.com/best-android-apps-for-budgeting-in-2026/)
- [Webtekno: En iyi kişisel finans uygulamaları](https://www.webtekno.com/en-iyi-kisisel-finans-uygulamalari-h205130.html)
- [Tamindir: Android için en iyi bütçe takip uygulamaları](https://www.tamindir.com/liste/android-icin-en-iyi-butce-takip-uygulamalari/)
- [Paramla (App Store)](https://apps.apple.com/tr/app/paramla/id1552559235)
- [Para Dergi: Tüm bankalardaki kartlar Ziraat Mobil'de](https://www.paradergi.com.tr/finans/2026/03/09/tum-bankalardaki-kartlar-artik-ziraat-mobilde)
- [Product Hunt: Why do most people stop using expense tracking apps](https://www.producthunt.com/p/vitmora/why-do-most-people-stop-using-expense-tracking-apps-after-a-few-weeks)
- [DEV: Why people hate finance apps](https://dev.to/eastkap/i-built-a-budget-tracker-in-a-weekend-heres-what-i-learned-about-why-people-hate-finance-apps-46km)
- [The Budgeting App: Quarterly Q1 2025](https://thebudgetingapp.substack.com/p/the-quarterly-q1-2025)
