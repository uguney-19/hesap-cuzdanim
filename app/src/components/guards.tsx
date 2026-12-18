import { Redirect, router, usePathname } from 'expo-router';
import { useEffect, type ReactNode } from 'react';

import { useAppState } from '@/state/app-state';

/** Kilit açılınca kaldığı yerden devam edilen ekranlar (ana ekran aracındaki "+" ve "Premium"). */
const RESUMABLE = new Set(['/islem-ekle', '/premium']);
let pendingRoute: string | null = null;

/** Kilit açılınca: ana sayfa, üstüne kilitten önce açılmak istenen ekran varsa o. */
export function goAfterUnlock() {
  const next = pendingRoute;
  pendingRoute = null;
  router.replace('/ana-sayfa');
  // Ana sayfa yerleştikten sonra açılır; kilit ekranının kendi yönlendirmesi bunu ezmesin.
  if (next) setTimeout(() => router.push(next as '/islem-ekle'), 350);
}

/** Kilit açık değilse içeriği göstermez; kilitliyse kilit ekranına, kurulum yoksa başa gönderir. */
export function RequireUnlocked({ children }: { children: ReactNode }) {
  const { status } = useAppState();
  const pathname = usePathname();
  useEffect(() => {
    if (status === 'locked' && RESUMABLE.has(pathname)) pendingRoute = pathname;
  }, [status, pathname]);
  if (status === 'locked') return <Redirect href="/kilit-ac" />;
  if (status !== 'unlocked') return <Redirect href="/" />;
  return <>{children}</>;
}
