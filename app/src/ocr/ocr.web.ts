import type { OcrLine } from '@/lib/receipt';

/**
 * Web'de OCR yok. Geliştirmede uçtan uca deneme için sahte satırlar verilebilir:
 * `globalThis.__akceOcrFake = [{ text, left, top, right, bottom }, …]`.
 */
const fake = () => (globalThis as { __akceOcrFake?: OcrLine[] }).__akceOcrFake;

export const ocrAvailable = __DEV__;

export async function recognizeText(_uri: string): Promise<OcrLine[]> {
  const lines = fake();
  if (!lines) throw new Error('OCR bu cihazda yok');
  return lines;
}
