import { requireOptionalNativeModule } from 'expo';

import type { OcrLine } from '@/lib/receipt';

type Native = { recognize(uri: string): Promise<{ width: number; height: number; lines: OcrLine[] }> };

const native = requireOptionalNativeModule<Native>('AkceOcr');

/** Bu cihazda fiş okunabiliyor mu (şimdilik yalnızca Android). */
export const ocrAvailable = native != null;

/** Fotoğraftaki yazıyı satır satır, konumlarıyla okur. Fotoğraf cihazdan çıkmaz. */
export async function recognizeText(uri: string): Promise<OcrLine[]> {
  if (!native) throw new Error('OCR bu cihazda yok');
  return (await native.recognize(uri)).lines;
}
