import { createContext, useContext, useState, type ReactNode } from 'react';

export type AccountType = 'banka' | 'kart' | 'nakit' | 'altin';

export type Account = {
  id: string;
  type: AccountType;
  name: string;
  /** Banka, nakit, altın: güncel değer. Kart: limit (net duruma katılmaz). */
  amount: number;
};

type AppState = {
  pinSet: boolean;
  biometric: boolean;
  accounts: Account[];
  setPin: (pin: string, biometric: boolean) => void;
  addAccount: (a: Omit<Account, 'id'>) => void;
};

const Ctx = createContext<AppState | null>(null);

/**
 * Şimdilik bellekte tutulur. Şifreli kalıcı depolama (PIN özeti ve hesaplar)
 * bir sonraki adımda eklenecek; PIN'in kendisi hiçbir zaman saklanmayacak.
 */
export function AppStateProvider({ children }: { children: ReactNode }) {
  const [pinSet, setPinSet] = useState(false);
  const [biometric, setBiometric] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);

  const value: AppState = {
    pinSet,
    biometric,
    accounts,
    setPin: (_pin, bio) => {
      setPinSet(true);
      setBiometric(bio);
    },
    addAccount: (a) => setAccounts((prev) => [...prev, { ...a, id: String(Date.now()) }]),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppState, AppStateProvider içinde kullanılmalı');
  return v;
}

export function netWorth(accounts: Account[]): number {
  return accounts.filter((a) => a.type !== 'kart').reduce((s, a) => s + a.amount, 0);
}
