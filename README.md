# Kişisel Finans Uygulaması (çalışma adı: Hesap Cüzdanım)

Harcamaları, banka hesaplarını, kredi kartlarını, nakit ve yatırımları tek yerde takip eden uygulama.
Hedef platformlar: **Android → iOS → Web** (tek kod tabanı).

## Proje belgeleri

| # | Belge | İçerik |
|---|---|---|
| 01 | [Rakip analizi](docs/01-rakip-analizi.md) | Play Store'daki rakipler, kullanıcı şikayetleri, bizim farkımız |
| 02 | [İsim önerileri](docs/02-isim-onerileri.md) | Yeni marka adı adayları ve değerlendirme |
| 03 | [İlk sürüm (MVP) kapsamı](docs/03-mvp-kapsami.md) | Özellikler, ekranlar, kullanıcı akışları, başarı ölçütleri |
| 04 | [Tasarım dili](docs/04-tasarim-dili.md) | Renkler, yazı tipi, Meshy 3D görsel rehberi |

## Alınan kararlar (karar günlüğü)

| Tarih | Karar |
|---|---|
| 2026-12-14 | Teknoloji: React Native + Expo (Android, iOS, Web tek kod). Veri önce telefonda şifreli, bulut sonra. |
| 2026-12-14 | Hedef kitle: **Genel** (herkes). Mesaj: "Türkiye'nin parasal gerçeklerine göre tasarlanmış finans uygulaması". |
| 2026-12-14 | Görsel stil: **Premium ve ciddi** (koyu tema ağırlıklı, altın/cam detaylar, sakin animasyon). |
| 2026-12-14 | İsim: "Hesap Cüzdanım" yerine **yeni isim** aranacak. |
| 2026-12-14 | Canlı 3D (Three.js) **Aşama 2**'de. İlk sürümde Meshy modelleri sabit görsel (PNG) olarak kullanılacak. |
| 2026-12-14 | Gelir modeli: Freemium + abonelik (aylık/yıllık). Reklam yok veya çok sınırlı. |

## Yol haritası

| Aşama | İçerik | Durum |
|---|---|---|
| 0. Planlama ve tasarım | Rakip analizi, isim, MVP kapsamı, tasarım dili, Figma ekranları, Meshy denemeleri | 🟡 Devam ediyor |
| 1. Android MVP | Hesaplar, kartlar, taksit, işlemler, bütçe, raporlar, güvenlik, yedekleme | ⚪ |
| 2. Premium | Yatırım takibi, canlı fiyatlar, enflasyon görünümü, abonelik, widget, canlı 3D | ⚪ |
| 3. iOS | Aynı koddan iOS sürümü | ⚪ |
| 4. Web | Web sürümü + bulut eşitleme | ⚪ |
| 5. Akıllı özellikler | Yapay zeka asistanı, fiş okuma, açık bankacılık ortaklığı | ⚪ |
