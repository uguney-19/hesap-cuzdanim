import { requireOptionalNativeModule } from 'expo';

import type { OcrLine } from '@/lib/receipt';

export type ReadResult = { lines: OcrLine[]; codes: string[] };
/** Saklanacak fiş görüntüsü: gri tonlu JPEG, base64. */
export type ReceiptPhoto = { data: string; width: number; height: number };

/** Uzun kenar 2000 piksel, JPEG kalitesi 60: fiş yazısı okunaklı kalır, görüntü çoğunlukla 100-300 KB. */
export const PHOTO_MAX_SIDE = 2000;
export const PHOTO_QUALITY = 60;

type Native = {
  recognize(uri: string): Promise<{ width: number; height: number; lines: OcrLine[]; codes?: string[] }>;
  compress?(uri: string, maxSide: number, quality: number): Promise<ReceiptPhoto>;
};

const native = requireOptionalNativeModule<Native>('AkceOcr');

/** Bu cihazda fiş okunabiliyor mu (şimdilik yalnızca Android). */
export const ocrAvailable = native != null;

/** Fotoğraftaki yazıyı satır satır (konumlarıyla) ve karekodları okur. Fotoğraf cihazdan çıkmaz. */
export async function readImage(uri: string): Promise<ReadResult> {
  if (!native) throw new Error('OCR bu cihazda yok');
  const r = await native.recognize(uri);
  return { lines: r.lines, codes: r.codes ?? [] };
}

/** Fotoğrafın küçültülmüş, gri tonlu kopyası (veritabanına yazılmak için). Yapılamazsa null. */
export async function compressImage(uri: string): Promise<ReceiptPhoto | null> {
  if (!native?.compress) return null;
  try {
    return await native.compress(uri, PHOTO_MAX_SIDE, PHOTO_QUALITY);
  } catch {
    return null;
  }
}
