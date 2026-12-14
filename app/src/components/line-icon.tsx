import Svg, { Path } from 'react-native-svg';

/** İnce çizgi ikon (docs/04: kategori ve menü ikonları tek renk, ince çizgi). */
export function LineIcon({ d, size = 18, color, strokeWidth = 1.7 }: { d: string; size?: number; color: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} />
    </Svg>
  );
}

export const IconPaths = {
  banka: 'M3.5 9.5L12 4.5l8.5 5M5.5 10v7M9.5 10v7M14.5 10v7M18.5 10v7M3.5 19.5h17',
  kart: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h3',
  nakit: 'M4 7.5h14.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h11M16 13.5h.01',
  altin: 'M7 9.5h10l3 8.5H4zM9.5 9.5L12 5l2.5 4.5',
  bilgi: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  geri: 'M15 5l-7 7 7 7',
} as const;
