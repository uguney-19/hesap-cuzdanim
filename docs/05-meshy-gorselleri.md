# 05 · Meshy Görsel Listesi

> **Durum (2026-12-14):** 8 model üretildi ve `assets/meshy/` klasörüne kondu. Ayrıntılar: [assets/meshy/README.md](../assets/meshy/README.md).
> PNG çıktıları hazır ve tıklanabilir ön izlemeye yerleştirildi (yapılacaklar listesindeki 1-4. adımların hepsi tamam). Sikkenin yeniden dokulanması denendi, sonuç daha kötü çıktığı için ilk sürüm kaldı.
>
> | Klasör | İçerik |
> |---|---|
> | `assets/images/illustrations/` | 8 görsel, şeffaf zemin: `01-sikke.png` (280 px), `@2x` (560 px), `@3x` (840 px). Expo bu adlandırmayı otomatik tanır. |
> | `assets/app-icon/icon.png` | 1024×1024 uygulama ikonu (iOS ve genel) |
> | `assets/app-icon/adaptive-icon-foreground.png` / `-background.png` | Android adaptive icon katmanları, 1024×1024. Sikke güvenli alanın içinde. |
> | `assets/app-icon/play-store-icon-512.png` | Play Store simgesi, 512×512 |
> | `assets/app-icon/play-feature-graphic-1024x500.png` | Play Store öne çıkan görsel |
> | `tools/meshy-render/` | Render betikleri: ışığı veya açıyı değiştirip hepsini yeniden üretmek için |

> 8 görsel, hepsi aynı malzeme ve stilde. Siz Meshy'de üretip `.glb` dosyasını indirirsiniz. Işığı, açıyı ve PNG çıktılarını ben ayarlarım.

## Adım adım (her görsel için aynı)

1. Meshy'de **Text to 3D** bölümünü açın.
2. Ayarları aşağıdaki gibi yapın. Meshy'nin ekranındaki adlar sürüme göre biraz farklı olabilir.
3. **Nesne tarifi** kutusuna o görselin tarifini yapıştırın. Kopyalarken İngilizce bırakın: Meshy İngilizce tarifte daha iyi sonuç verir.
4. Her tarif malzemeyi de içerir, tek başına yeterli. Doku (texture) için ayrı bir kutu çıkarsa oraya **ortak doku tarifini** yapıştırın.
5. Meshy birkaç taslak üretir. **Hatları en sade ve temiz olanı** seçin, sonra dokulu son hâlini üretin (Refine / Texture).
6. Yazı, harf, rakam ya da logo çıktıysa o taslağı atıp yeniden üretin.
7. **GLB** biçiminde indirin ve dosyayı aşağıdaki tablodaki adla kaydedin.

### Ayarlar

| Ayar | Değer | Neden |
|---|---|---|
| Model | En yeni sürüm (Meshy 7 / Latest) | En temiz yüzeyleri veriyor |
| Stil (Art style) | Realistic (Gerçekçi) | Metal ve cam yansımaları doğru çıksın |
| PBR | Açık | Metal parlaklığı ve pürüzlülük haritası gelsin; ışığı buna göre kurarım |
| HD doku | Açıksa açık | Yakın planda net görünsün |
| Poligon sayısı | Orta (yaklaşık 30.000) | PNG için yeterli; 2. aşamada canlı 3D'de de kullanılabilir |
| Simetri | Açık (kartlar ve grafik hariç) | Sikke, kilit, kupa gibi nesneler kusursuz dursun |

### Ortak doku tarifi (8 görselde de aynı)

```
brushed champagne gold metal with a soft satin finish, smoked dark tinted glass, deep charcoal accents, subtle reflections, clean surfaces, no text, no letters, no numbers, no logos, no patterns
```

## Görseller

| # | Dosya adı | Nerede kullanılacak |
|---|---|---|
| 1 | `01-sikke.glb` | Logo, uygulama ikonu, Play Store simgesi |
| 2 | `02-kasa.glb` | Tanıtım 1: "Tüm paran tek yerde" |
| 3 | `03-kartlar.glb` | Tanıtım 2: "Kartların ve taksitlerin kontrolünde" |
| 4 | `04-grafik.glb` | Tanıtım 3: "Geleceğini planla" |
| 5 | `05-cuzdan.glb` | Boş ekran: henüz işlem yok |
| 6 | `06-takvim.glb` | Boş ekran: yaklaşan ödeme yok |
| 7 | `07-kilit.glb` | Kilit kurulumu ve güvenlik ekranı |
| 8 | `08-kupa.glb` | Başarı anı: ay sonunda bütçe tuttu |

### 1 · Sikke (logo adayı)
Akçe, Osmanlı'nın gümüş sikkesinin adı. Ortadaki sekiz köşeli yıldız Anadolu'ya özgü bir motif; logo olarak harf kullanmadan "bize ait" bir his verir.
```
A thick modern coin with a raised eight-pointed star motif in the center, a smoked dark glass inlay ring and a finely reeded edge, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 2 · Kasa kapısı
```
A compact round bank vault door, slightly open, with a central spoke wheel handle and heavy locking bolts, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 3 · Kartlar
Simetriyi kapatın.
```
Three blank premium credit cards fanned out and floating in a loose stack, rounded corners, a small chip on the top card, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 4 · Yükselen grafik
Simetriyi kapatın.
```
A small sculpture of four rising bars of increasing height on a thin rounded base, with a smooth upward arrow arcing above them, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 5 · Cüzdan
```
A slim folded wallet in dark charcoal leather with a brushed champagne gold clasp, slightly open, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 6 · Takvim
```
A small desk calendar block with blank pages and a large raised check mark standing in front of it, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 7 · Kilit
```
A rounded padlock with a gold shackle, a smoked dark glass body and a small gold keyhole in the center, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

### 8 · Kupa
```
A minimal trophy cup with two slim handles on a short cylindrical smoked dark glass base, premium minimal 3D object, brushed champagne gold metal with satin finish and smoked dark tinted glass, smooth rounded edges, subtle bevels, clean geometry, no text, no letters, no numbers, no logo, luxury fintech style, high detail, single object, centered
```

## Dosyaları bana iletmek

GitHub'da proje sayfasını açın → **Add file › Upload files** → 8 `.glb` dosyasını sürükleyin → **Commit changes**. Dosyaları nereye yüklediğiniz fark etmez, ben doğru klasöre taşırım.

İsterseniz birkaçını yükleyip önce sonucu görebilirsiniz. İlk olarak sikke ve kilidi öneririm: malzeme tutarlı mı, ona bakarız.

## Ben ne yapacağım

1. Her modeli **aynı stüdyo ışığı ve aynı 3/4 kamera açısıyla** şeffaf zeminli PNG'ye çevireceğim: sol üstten yumuşak ışık, koyu zeminde hafif altın kenar ışığı.
2. Her görseli telefon ekranları için üç boyutta çıkaracağım (1x, 2x, 3x).
3. Sikkeden şunları hazırlayacağım:
   - Android uygulama ikonu (adaptive icon: ön ve arka katman)
   - Play Store simgesi (512×512)
   - Mağaza öne çıkan görseli (1024×500)
4. Görselleri tıklanabilir ön izlemedeki ekranlara (tanıtım, kilit, boş ekranlar) yerleştireceğim. Böylece uygulamaya girmeden önce nasıl durduklarını görürüz.

## Lisans

Meshy Pro ile üretilen modeller ticari kullanım için size ait. Ücretsiz planda üretilmiş eski bir model varsa onu kullanmayın, Pro ile yeniden üretin.
