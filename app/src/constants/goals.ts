/** Hedef simgeleri: veritabanında anahtar saklanır (ad ≤ 32), çizim burada. */
export const GOAL_ICONS = {
  hedef: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10zM12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2z',
  ev: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  araba: 'M4 13l2-5.5h12L20 13v5H4zM4 13h16M7 18v2M17 18v2M7.5 15.5h.01M16.5 15.5h.01',
  tatil: 'M3 20h18M12 20V9M5 9a7 5 0 0 1 14 0z',
  egitim: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
  dugun: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  telefon: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  acil: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
  yatirim: 'M4 17l5-5 4 4 7-8M15 8h5v5',
  hediye: 'M4 10h16v4H4zM6 14v6h12v-6M12 10v10M12 10c-2-3-6-4-6-1.5S10 10 12 10zM12 10c2-3 6-4 6-1.5S14 10 12 10z',
} as const;

export type GoalIcon = keyof typeof GOAL_ICONS;
export const goalIcon = (key: string): string => GOAL_ICONS[key as GoalIcon] ?? GOAL_ICONS.hedef;

/** Hızlı başlangıç önerileri (ad ve simge). */
export const GOAL_PRESETS: { name: string; icon: GoalIcon }[] = [
  { name: 'Acil durum fonu', icon: 'acil' },
  { name: 'Tatil', icon: 'tatil' },
  { name: 'Ev peşinatı', icon: 'ev' },
  { name: 'Araba', icon: 'araba' },
  { name: 'Yeni telefon', icon: 'telefon' },
  { name: 'Eğitim', icon: 'egitim' },
];
