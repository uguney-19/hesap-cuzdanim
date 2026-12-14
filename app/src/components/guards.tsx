import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useAppState } from '@/state/app-state';

/** Kilit açık değilse içeriği göstermez; kilitliyse kilit ekranına, kurulum yoksa başa gönderir. */
export function RequireUnlocked({ children }: { children: ReactNode }) {
  const { status } = useAppState();
  if (status === 'locked') return <Redirect href="/kilit-ac" />;
  if (status !== 'unlocked') return <Redirect href="/" />;
  return <>{children}</>;
}
