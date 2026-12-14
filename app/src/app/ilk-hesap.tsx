import { AccountForm } from '@/components/account-form';
import { RequireUnlocked } from '@/components/guards';

export default function IlkHesap() {
  return (
    <RequireUnlocked>
      <AccountForm mode="onboarding" />
    </RequireUnlocked>
  );
}
