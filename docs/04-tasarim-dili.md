# 04 · Tasarım Dili: "Premium ve Ciddi"

> His: **Özel bankacılık salonu.** Sakin, karanlık, kaliteli malzemeler (altın, füme cam, fırçalanmış metal). Bağırmayan renkler, net rakamlar.

## 1. Renk paleti (taslak; Figma'da test edilecek)

### Koyu tema (varsayılan)
| Rol | Renk | Kullanım |
|---|---|---|
| Zemin | `#0B0E13` (obsidyen) | Ekran arka planı |
| Yüzey 1 | `#141922` | Kartlar |
| Yüzey 2 | `#1C2330` | Açılan paneller, seçili öğe |
| Çizgi | `#2A3240` | Ayraçlar |
| Ana metin | `#F2EFE8` (fildişi) | Başlık ve rakamlar |
| İkincil metin | `#9AA3B2` | Açıklamalar |
| **Vurgu: Şampanya altını** | `#D6B676` | Ana buton, seçili sekme, önemli rakam. Az kullanılacak, ancak o zaman değerli görünür. |
| Gelir / artı | `#4CC38A` | |
| Gider / eksi | `#E5675B` | Saf kırmızı değil, daha yumuşak mercan |
| Uyarı | `#E9B949` | Yaklaşan ödeme |
| Bilgi | `#6EA8FE` | |

### Açık tema
Zemin `#F6F3ED` (sıcak fildişi), yüzey `#FFFFFF`, metin `#14181F`, vurgu altın biraz koyulaştırılır (`#B08D45`). Böylece beyaz zeminde okunur kalır.

## 2. Yazı tipi
- **Arayüz:** *Inter* veya *Manrope*. Ücretsiz, Türkçe karakterleri (ğ, ş, ı, İ) eksiksiz destekliyor.
- **Rakamlar:** Eşit genişlikli rakamlar (tabular). Tutarlar alt alta düzgün hizalanır.
- **Büyük tutarlar:** Ana sayfadaki net durum gibi tutarlar ince ağırlıkta, büyük puntoda (premium his).
- **Para biçimi:** `12.450,75 ₺`. Türkiye standardı: nokta binlik ayracı, virgül ondalık ayracı, ₺ sonda.

## 3. Biçim ve hareket
- Köşe yuvarlaklığı: kartlar 20px, butonlar 14px
- Gölge yerine **ince çizgi + hafif iç parlama** (koyu temada daha zarif)
- Animasyonlar kısa (200-300 ms), yumuşak. Zıplayan veya oyunsu hareket yok.
- Rakam değişimlerinde sayaç animasyonu. Bütçe çubukları dolarak gelir.
- Dokunuşlarda hafif titreşim geri bildirimi (kaydetme, silme)

## 4. İkon ve görsel stratejisi

| Öğe | Yöntem | Neden |
|---|---|---|
| Kategori ve menü ikonları | **İnce çizgi ikonlar** (tek renk) | Küçük boyutta 3D görsel bulanık ve kalabalık görünür. Çizgi ikon premium ve net. |
| Tanıtım ekranları, boş ekranlar, başarı anları | **Meshy 3D → PNG** | Uygulamanın "imza" görünümü |
| Uygulama ikonu ve logo | Meshy 3D sikke/obje → elle rötuş | Mağazada dikkat çeker |
| Ana sayfa servet görseli | Aşama 1: PNG. **Aşama 2: Canlı Three.js** | |

## 5. Meshy 3D görsel rehberi

### Tutarlılık kuralı
Bütün görseller **aynı malzeme, aynı ışık, aynı açı** ile üretilmeli. Farklı stillerde görseller uygulamayı ucuz gösterir.

### Tarif şablonu (Meshy "Text to 3D" için, İngilizce)
```
[NESNE], premium minimal 3D object, brushed champagne gold and smoked dark glass materials,
smooth rounded edges, subtle bevels, clean geometry, no text, no logo,
luxury fintech style, high detail, single object, centered
```
Malzemeyi her seferinde aynı yazacağız: **"brushed champagne gold + smoked dark glass"**.

### Işık ve kamera
Meshy'den gelen 3D modelleri (.glb) **ben tek tip stüdyo ışığı ve sabit kamera açısıyla** şeffaf PNG'ye çevireceğim:
- Sol üstten yumuşak ışık
- 3/4 açı
- Koyu zemin için hafif altın kenar ışığı

Böylece Meshy'nin kendi önizlemesindeki farklılıklar ortadan kalkar ve hepsi aynı setten çıkmış gibi görünür.

### İlk görsel listesi (MVP)
| # | Nesne (tarif için) | Nerede |
|---|---|---|
| 1 | `an ornate modern coin` (logo adayı, isim Akçe olursa) | Logo, uygulama ikonu |
| 2 | `a sleek bank vault door, slightly open` | Tanıtım 1: "Tüm paran tek yerde" |
| 3 | `a stack of three premium credit cards floating` | Tanıtım 2: "Kartların ve taksitlerin kontrolünde" |
| 4 | `a small ascending bar chart sculpture` | Tanıtım 3: "Geleceğini planla" |
| 5 | `a leather wallet with a gold clasp` | Boş ekran: henüz işlem yok |
| 6 | `a calendar block with a gold check mark` | Boş ekran: yaklaşan ödeme yok |
| 7 | `a padlock made of gold and dark glass` | Kilit / güvenlik ekranı |
| 8 | `a trophy cup, minimal` | Başarı: bütçe hedefi tuttu |

### Lisans
Meshy **ücretli plan** (Pro veya üstü) ile üretilecek. Ücretsiz plan çıktıları CC BY 4.0 lisanslı ve ticari kullanımda atıf gerektiriyor; ücretli planda model tamamen bize ait.

## 6. Erişilebilirlik
- Metin ve zemin kontrastı en az 4.5:1
- Gelir ve gideri sadece renkle değil, **+ / − işareti** ile de belirt (renk körlüğü)
- Sistem yazı boyutu büyütüldüğünde ekranlar bozulmamalı
- Tüm butonlar en az 44×44 px dokunma alanı
