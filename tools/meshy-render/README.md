# Meshy render

Meshy modellerini (`assets/meshy/*.glb`) aynı stüdyo ışığı ve 3/4 açıyla şeffaf PNG'ye çevirir.

- Işık: sol üstten yumuşak ana ışık, sağdan zayıf dolgu, arkadan iki şampanya altını kenar ışığı, stüdyo ortam yansıması (PBR metal için).
- Kamera: 28° görüş açısı, 14° yukarıdan, nesne Y ekseninde -30° döndürülmüş. `04-grafik` 150° döndürülür (arka yüzden bakılır), böylece soldan sağa yükselir.
- İkon sikkesi daha önden çekilir (-16°, 6° yukarıdan), küçük boyutta yıldız okunsun diye.

```bash
cd tools/meshy-render
npm install
ln -sfn ../../assets/meshy models
node shoot.js jobs-master.json        # master/*.png (2048 px)
cd ../.. && python3 tools/meshy-render/post.py   # 1x/2x/3x + uygulama ikonları
cd tools/meshy-render && cp ../../assets/images/illustrations/01-sikke@3x.png coin.png \
  && node feature.js ../../assets/app-icon/play-feature-graphic-1024x500.png
```

Chromium + Playwright gerekir. Bulut oturumunda hazır; kendi bilgisayarınızda `npm i -D playwright && npx playwright install chromium`.
