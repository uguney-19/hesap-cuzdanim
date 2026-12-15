import { useMemo } from 'react';

import { makeCategoryIndex, type CategoryIndex } from '@/constants/categories';
import { useAppState } from '@/state/app-state';

/**
 * Hazır ve kullanıcı kategorileri. Kullanıcı bir kategoriyi yeniden adlandırınca dönen nesne değişir;
 * React Compiler'ın önbelleği eski adı göstermesin diye ekranlar etiketi buradan alır.
 */
export function useCategories(): CategoryIndex & { categoryById: CategoryIndex['byId'] } {
  const { customCategories } = useAppState();
  return useMemo(() => {
    const index = makeCategoryIndex(customCategories);
    return { ...index, categoryById: index.byId };
  }, [customCategories]);
}
