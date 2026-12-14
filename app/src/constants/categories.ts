import type { TxKind } from '@/lib/ledger';

export type Category = { id: string; label: string; kind: TxKind; icon: string };

/** MVP'deki hazır set (docs/03). Kullanıcı kategorileri sonraki dilimde. İkonlar 24×24 ince çizgi. */
export const CATEGORIES: Category[] = [
  { id: 'market', label: 'Market', kind: 'gider', icon: 'M4 5h2l2 10h10l2-7H7.2M9.5 19.5h.01M16.5 19.5h.01' },
  { id: 'restoran', label: 'Restoran & Kafe', kind: 'gider', icon: 'M5 4v6a3 3 0 0 0 6 0V4M8 4v16M17 4c-1.7 1-2.5 3-2.5 6h2.5v10' },
  { id: 'ulasim', label: 'Ulaşım', kind: 'gider', icon: 'M6 16.5V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v9.5M6 12h12M8 19.5l1-3M16 19.5l-1-3M8.5 14.5h.01M15.5 14.5h.01' },
  { id: 'akaryakit', label: 'Akaryakıt', kind: 'gider', icon: 'M5 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M4 20h12M7.5 8h5M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V9l-3-3' },
  { id: 'faturalar', label: 'Faturalar', kind: 'gider', icon: 'M13 3L6 13.5h5.5L10.5 21 18 10.5h-5.5z' },
  { id: 'kira', label: 'Kira', kind: 'gider', icon: 'M4 10.5L12 4l8 6.5V20H4zM10 20v-5h4v5' },
  { id: 'saglik', label: 'Sağlık', kind: 'gider', icon: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10zM12 9.5v5M9.5 12h5' },
  { id: 'egitim', label: 'Eğitim', kind: 'gider', icon: 'M3 9l9-4.5L21 9l-9 4.5zM7 11v5c3 2 7 2 10 0v-5M21 9v5' },
  { id: 'giyim', label: 'Giyim', kind: 'gider', icon: 'M9 4l3 2.5L15 4l5 3-2 4-2-1v10H8V10l-2 1-2-4z' },
  { id: 'teknoloji', label: 'Teknoloji', kind: 'gider', icon: 'M7.5 3.5h9a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.5zM11 17.5h2' },
  { id: 'eglence', label: 'Eğlence', kind: 'gider', icon: 'M4 7h16v10H4zM9 10l5 2-5 2zM8 4l4 3 4-3' },
  { id: 'abonelik', label: 'Abonelikler', kind: 'gider', icon: 'M19 12a7 7 0 1 1-2-4.9M19 4v4h-4' },
  { id: 'seyahat', label: 'Seyahat', kind: 'gider', icon: 'M10.5 13.5L4 11l1.5-1.5 7 1 4-4c1-1 2.5-1.5 3-1s0 2-1 3l-4 4 1 7L14 21l-2.5-6.5L8 18v2.5L6.5 22 5 19l-3-1.5L3.5 16H6z' },
  { id: 'hediye', label: 'Hediye', kind: 'gider', icon: 'M4 9h16v4H4zM5.5 13v7h13v-7M12 9v11M12 9c-1-3-5-4-5-1.5S10 9 12 9zM12 9c1-3 5-4 5-1.5S14 9 12 9z' },
  { id: 'diger-gider', label: 'Diğer', kind: 'gider', icon: 'M6.5 12h.01M12 12h.01M17.5 12h.01' },
  { id: 'maas', label: 'Maaş', kind: 'gelir', icon: 'M4 7.5h16v10H4zM12 15a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM7 10.5v1M17 13.5v1' },
  { id: 'ek-gelir', label: 'Ek gelir', kind: 'gelir', icon: 'M12 5v14M5 12h14' },
  { id: 'kira-geliri', label: 'Kira geliri', kind: 'gelir', icon: 'M4 10.5L12 4l8 6.5V20H4zM12 11v6M10 13h3.5a1.5 1.5 0 0 1 0 3H10' },
  { id: 'iade', label: 'İade', kind: 'gelir', icon: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3' },
  { id: 'diger-gelir', label: 'Diğer', kind: 'gelir', icon: 'M6.5 12h.01M12 12h.01M17.5 12h.01' },
];

export const categoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? { id, label: id, kind: 'gider', icon: 'M6.5 12h.01M12 12h.01M17.5 12h.01' };

export const categoriesOf = (kind: TxKind) => CATEGORIES.filter((c) => c.kind === kind);
