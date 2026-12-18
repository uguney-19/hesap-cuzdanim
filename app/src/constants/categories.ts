import type { TxKind } from '@/lib/ledger';

export type Category = {
  id: string;
  label: string;
  kind: TxKind;
  icon: string;
  /** Kullanıcının eklediği kategori (v10 `categories` tablosu). */
  custom?: boolean;
  /** Gizlenmiş kullanıcı kategorisi: seçicilerde çıkmaz, eski işlemlerde adı görünür. */
  archived?: boolean;
};

/** Hazır set (docs/03). İkonlar 24×24 ince çizgi. Kullanıcı kategorileri "Diğer"in önüne eklenir. */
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

/**
 * Kategori renkleri: koyu zeminde okunan, birbirinden ayrılan mücevher tonları. Renk tek başına anlam taşımaz;
 * ikon ve ad her zaman yanında (docs/04).
 */
const CATEGORY_COLORS: Record<string, string> = {
  market: '#7FC8A9',
  restoran: '#F2A65A',
  ulasim: '#6EA8FE',
  akaryakit: '#F08A75',
  faturalar: '#E9C46A',
  kira: '#B39DDB',
  saglik: '#F48FB1',
  egitim: '#4DD0E1',
  giyim: '#CE93D8',
  teknoloji: '#90A4F8',
  eglence: '#FF8A65',
  abonelik: '#A78BFA',
  seyahat: '#4FC3F7',
  hediye: '#F06292',
  'diger-gider': '#9AA3B2',
  maas: '#4CC38A',
  'ek-gelir': '#81C784',
  'kira-geliri': '#AED581',
  iade: '#80CBC4',
  'diger-gelir': '#9AA3B2',
  transfer: '#6EA8FE',
};

const EXTRA_COLORS = ['#7FC8A9', '#F2A65A', '#90A4F8', '#F48FB1', '#4DD0E1', '#E9C46A', '#CE93D8', '#FF8A65', '#80CBC4', '#B39DDB'];

/** Kullanıcı kategorilerine kimliğinden türetilen, her açılışta aynı renk. */
export function categoryColor(id: string): string {
  const c = CATEGORY_COLORS[id];
  if (c) return c;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return EXTRA_COLORS[h % EXTRA_COLORS.length];
}

const DOTS = 'M6.5 12h.01M12 12h.01M17.5 12h.01';

export type CategoryIndex = {
  byId: (id: string) => Category;
  /** Seçicideki sıra: hazırlar, kullanıcınınkiler, en sonda "Diğer". Gizlenenler yalnız `includeArchived` ile. */
  of: (kind: TxKind, opts?: { includeArchived?: boolean }) => Category[];
  custom: Category[];
};

export function makeCategoryIndex(custom: Category[]): CategoryIndex {
  const map = new Map<string, Category>([...CATEGORIES, ...custom].map((c) => [c.id, c]));
  return {
    byId: (id) => map.get(id) ?? { id, label: id, kind: 'gider', icon: DOTS },
    of: (kind, opts) => {
      const base = CATEGORIES.filter((c) => c.kind === kind);
      const other = base.filter((c) => c.id.startsWith('diger-'));
      const mine = custom.filter((c) => c.kind === kind && (opts?.includeArchived || !c.archived));
      return [...base.filter((c) => !c.id.startsWith('diger-')), ...mine, ...other];
    },
    custom,
  };
}

/**
 * Bileşen dışı kullanım için (bildirim metinleri): app-state kullanıcı kategorilerini yükleyince günceller.
 * Ekranlarda `useCategories()` kullanılır; derleyicinin önbelleği ad değişikliğinde bayat kalmasın.
 */
let registry = makeCategoryIndex([]);
export const setCategoryRegistry = (custom: Category[]) => {
  registry = makeCategoryIndex(custom);
};
export const categoryById = (id: string): Category => registry.byId(id);

/** Yeni kategorinin varsayılan simgesi: etiket. */
export const DEFAULT_ICON = 'M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5zM8 8h.01';

/** Kullanıcı kategorisinde seçilebilecek simgeler: hazır setin simgeleri ve birkaç ek. */
export const ICON_CHOICES: string[] = [
  ...new Set([
    ...CATEGORIES.filter((c) => !c.id.startsWith('diger-')).map((c) => c.icon),
    DEFAULT_ICON,
    // kahve
    'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3.5c-.8 1 .8 2 0 3M12.5 3.5c-.8 1 .8 2 0 3',
    // spor
    'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10',
    // evcil hayvan
    'M8 13.5c1.2-2 2.5-3 4-3s2.8 1 4 3c1 1.7 1.5 3 .5 4.5-1 1.3-2.7.5-4.5.5s-3.5.8-4.5-.5c-1-1.5-.5-2.8.5-4.5zM5 9.5a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0M16 9.5a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0M8.5 6a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0M12.5 6a1.5 2 0 1 0 3 0 1.5 2 0 1 0-3 0',
    // kitap
    'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z',
    // oyun
    'M7 8h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1.8A3 3 0 0 1 3 13v-1a4 4 0 0 1 4-4zM8 10.5v3M6.5 12h3M15.5 11.5h.01M17.5 13h.01',
    // bakım-onarım
    'M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
    // sigorta
    'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
    // vergi, harç
    'M7 3h7l4 4v14H7zM14 3v4h4M10 16l5-5M10.5 11.5h.01M14.5 15.5h.01',
    // yatırım
    'M4 17l5-5 4 4 7-8M15 8h5v5',
    // ev eşyası
    'M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 18v2M19 18v2',
    // bakım, kuaför
    'M4 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M4 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7.5 8.5L20 18M7.5 15.5L20 6',
    // müzik
    'M9 18V5l11-2v13M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    // telefon
    'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
    // banka masrafı
    'M4 6.5h16v11H4zM4 9.5h16M7 14.5h3',
    // çocuk
    'M12 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 21v-6l-2-3 3-2h6l3 2-2 3v6M10 21v-4h4v4',
  ]),
];

/** Aynı türde aynı adlı kategori olmasın (büyük/küçük harf ve Türkçe i/İ farkı gözetilmez). */
export function labelTaken(index: CategoryIndex, kind: TxKind, label: string, exceptId?: string): boolean {
  const norm = (s: string) => s.trim().toLocaleLowerCase('tr-TR');
  return index.of(kind, { includeArchived: true }).some((c) => c.id !== exceptId && norm(c.label) === norm(label));
}
