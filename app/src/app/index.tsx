import { Redirect } from 'expo-router';

import { useAppState } from '@/state/app-state';

export default function Index() {
  const { status } = useAppState();
  if (status === 'unlocked') return <Redirect href="/ana-sayfa" />;
  if (status === 'locked') return <Redirect href="/kilit-ac" />;
  return <Redirect href="/tanitim" />;
}
