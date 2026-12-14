import { useLocalSearchParams } from 'expo-router';

import { RequireUnlocked } from '@/components/guards';
import { TxForm } from '@/components/tx-form';

/** `?tur=transfer&hedef=<hesap>` (kart borcu öde) ya da `?hesap=<hesap>` ile hazır açılabilir. */
export default function IslemEkleScreen() {
  const { tur, hesap, hedef } = useLocalSearchParams<{ tur?: string; hesap?: string; hedef?: string }>();
  const kind = tur === 'gider' || tur === 'gelir' || tur === 'transfer' ? tur : undefined;
  return (
    <RequireUnlocked>
      <TxForm preset={{ kind, accountId: hesap, toId: hedef }} />
    </RequireUnlocked>
  );
}
