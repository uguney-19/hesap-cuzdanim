import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { RequireUnlocked } from '@/components/guards';
import { TxForm } from '@/components/tx-form';
import { useAppState } from '@/state/app-state';

export default function IslemDuzenleScreen() {
  return (
    <RequireUnlocked>
      <Edit />
    </RequireUnlocked>
  );
}

function Edit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { transactions } = useAppState();
  // Açılıştaki hâli tutulur: silince ekran kapanana kadar form yerinde kalsın, araya yönlendirme girmesin.
  const [tx] = useState(() => transactions.find((t) => t.id === id));
  if (!tx) return <Redirect href="/islemler" />;
  return <TxForm key={tx.id} editing={tx} />;
}
