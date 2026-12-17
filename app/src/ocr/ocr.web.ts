import type { OcrLine } from '@/lib/receipt';

import type { ReadResult, ReceiptPhoto } from './ocr';

const PHOTO_MAX_SIDE = 2000;
const PHOTO_QUALITY = 60;

/**
 * Web'de OCR yok. Geliştirmede uçtan uca deneme için sahte sonuç verilebilir:
 * `globalThis.__akceOcrFake = [{ text, left, top, right, bottom }, …]`, `globalThis.__akceQrFake = '{"ettn":…}'`.
 */
type Fakes = { __akceOcrFake?: OcrLine[]; __akceQrFake?: string };

export const ocrAvailable = __DEV__;

export async function readImage(_uri: string): Promise<ReadResult> {
  const g = globalThis as Fakes;
  if (!g.__akceOcrFake && !g.__akceQrFake) throw new Error('OCR bu cihazda yok');
  return { lines: g.__akceOcrFake ?? [], codes: g.__akceQrFake ? [g.__akceQrFake] : [] };
}

/** Web'de (geliştirme denemesi) tuval ile aynı işlem: küçült, gri ton, JPEG. */
export async function compressImage(uri: string): Promise<ReceiptPhoto | null> {
  try {
    const img = new Image();
    img.src = uri;
    await img.decode();
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.filter = 'grayscale(1)';
    ctx.drawImage(img, 0, 0, width, height);
    const url = canvas.toDataURL('image/jpeg', PHOTO_QUALITY / 100);
    return { data: url.slice(url.indexOf(',') + 1), width, height };
  } catch {
    return null;
  }
}
