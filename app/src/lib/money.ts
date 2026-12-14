/** "Tutarları gizle" açıkken ekranda tutarın yerine. Ekranlar biçimlendiriciyi useMoney()'den alır. */
export const MASK = '••• ₺';

/** Girdi kutusu için ₺'siz: 186350.5 → "186.350,50". Gizli modda da gerçek tutar (düzenlerken). */
export const formatPlain = (value: number, decimals = 2) => formatTL(value, decimals).replace(' ₺', '');

/** Türkiye biçimi: nokta binlik, virgül ondalık, ₺ sonda. Intl'e bağlı kalmadan. */
export function formatTL(value: number, decimals = 2): string {
  const sign = value < 0 ? '−' : '';
  const fixed = Math.abs(value).toFixed(decimals);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped}${frac ? ',' + frac : ''} ₺`;
}

/** "186.350,00" ya da "186350,5" → 186350.5. Geçersizse null. */
export function parseTL(input: string): number | null {
  const cleaned = input.replace(/\s|₺/g, '').replace(/\./g, '').replace(',', '.');
  if (cleaned === '' || !/^-?\d+(\.\d{0,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}
