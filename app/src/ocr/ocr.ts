import { requireOptionalNativeModule } from 'expo';

import type { OcrLine } from '@/lib/receipt';

export type ReadResult = { lines: OcrLine[]; codes: string[] };

type Native = { recognize(uri: string): Promise<{ width: number; height: number; lines: OcrLine[]; codes?: string[] }> };

const native = requireOptionalNativeModule<Native>('AkceOcr');

/** Bu cihazda fiş okunabiliyor mu (şimdilik yalnızca Android). */
export const ocrAvailable = native != null;

/** Fotoğraftaki yazıyı satır satır (konumlarıyla) ve karekodları okur. Fotoğraf cihazdan çıkmaz. */
export async function readImage(uri: string): Promise<ReadResult> {
  if (!native) throw new Error('OCR bu cihazda yok');
  const r = await native.recognize(uri);
  return { lines: r.lines, codes: r.codes ?? [] };
}
