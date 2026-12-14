import { Redirect, useLocalSearchParams } from 'expo-router';

import { AccountForm } from '@/components/account-form';
import { RequireUnlocked } from '@/components/guards';
import { useAppState } from '@/state/app-state';

export default function HesapDuzenleScreen() {
  return (
    <RequireUnlocked>
      <Edit />
    </RequireUnlocked>
  );
}

function Edit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAppState().accounts.find((a) => a.id === id);
  if (!account) return <Redirect href="/hesaplar" />;
  return <AccountForm key={account.id} mode="edit" account={account} />;
}
