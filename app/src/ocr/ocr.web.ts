import type { OcrLine } from '@/lib/receipt';

import type { ReadResult } from './ocr';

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
