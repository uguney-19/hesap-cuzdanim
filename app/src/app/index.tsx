import { Redirect } from 'expo-router';

import { useAppState } from '@/state/app-state';

export default function Index() {
  const { pinSet } = useAppState();
  return <Redirect href={pinSet ? '/ana-sayfa' : '/tanitim'} />;
}
