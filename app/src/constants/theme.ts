/** Akçe tasarım dili (docs/04-tasarim-dili.md). Şimdilik yalnızca koyu tema. */
export const Colors = {
  background: '#0B0E13',
  surface1: '#141922',
  surface2: '#1C2330',
  line: '#2A3240',
  text: '#F2EFE8',
  textSecondary: '#9AA3B2',
  accent: '#D6B676',
  onAccent: '#14110A',
  income: '#4CC38A',
  expense: '#E5675B',
  warning: '#E9B949',
  info: '#6EA8FE',
} as const;

export const Fonts = {
  light: 'Manrope_300Light',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

/** #RRGGBB → rgba; parlama ve yarı saydam zeminler için. */
export function alpha(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Altın degradesi: açık → koyu (düğmeler, vurgular). */
export const Gold = { light: '#F3DDA6', mid: '#D6B676', deep: '#9C7A3C' } as const;

export const Radius = { card: 20, button: 14, chip: 11 } as const;

/** En küçük dokunma alanı (docs/04, erişilebilirlik). */
export const MinTouch = 44;
