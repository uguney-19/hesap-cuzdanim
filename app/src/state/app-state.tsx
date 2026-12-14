import type { SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';

import { deleteAccount, insertAccount, listAccounts, updateAccount, type Account } from '@/storage/accounts';
import { deleteTransaction, insertTransaction, listTransactions, updateTransaction, type Transaction } from '@/storage/transactions';
import { authenticateBiometric, biometricAvailable } from '@/storage/biometric';
import { openDb } from '@/storage/db';
import { getBiometricPref, hasPin, resetFailures, savePin, verifyPin, type VerifyResult } from '@/storage/pin';

export type { Account, AccountType } from '@/storage/accounts';
export type { Transaction } from '@/storage/transactions';

/** Arka planda bu süreden uzun kalınca uygulama yeniden kilitlenir. */
const RELOCK_AFTER_MS = 30_000;

export type Status = 'loading' | 'error' | 'new' | 'locked' | 'unlocked';

type Ctx = {
  status: Status;
  error: string | null;
  encrypted: boolean;
  biometric: boolean;
  accounts: Account[];
  transactions: Transaction[];
  completeSetup: (pin: string, biometric: boolean) => Promise<void>;
  unlockWithPin: (pin: string) => Promise<VerifyResult>;
  unlockWithBiometric: () => Promise<boolean>;
  addAccount: (a: Omit<Account, 'id'>) => Promise<void>;
  updateAccount: (a: Pick<Account, 'id' | 'name' | 'openingKurus'>) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>) => Promise<void>;
  updateTransaction: (t: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
};

const AppStateContext = createContext<Ctx | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [encrypted, setEncrypted] = useState(false);
  const [biometric, setBiometric] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const backgroundAt = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const opened = await openDb();
        setDb(opened.db);
        setEncrypted(opened.encrypted);
        if (await hasPin()) {
          setBiometric((await getBiometricPref()) && (await biometricAvailable()));
          setStatus('locked');
        } else {
          setStatus('new');
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStatus('error');
      }
    })();
  }, []);

  // Arka plana geçince zamanı tut; dönüşte süre aşıldıysa kilitle ve bellekteki veriyi bırak.
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (next) => {
      if (next === 'background') backgroundAt.current = Date.now();
      if (next === 'active' && backgroundAt.current !== null) {
        const away = Date.now() - backgroundAt.current;
        backgroundAt.current = null;
        if (away > RELOCK_AFTER_MS) {
          setStatus((s) => (s === 'unlocked' ? 'locked' : s));
          setAccounts([]);
          setTransactions([]);
        }
      }
    });
    return () => sub.remove();
  }, []);

  const loadData = useCallback(async () => {
    if (!db) return;
    setAccounts(await listAccounts(db));
    setTransactions(await listTransactions(db));
  }, [db]);

  const value: Ctx = {
    status,
    error,
    encrypted,
    biometric,
    accounts,
    transactions,
    completeSetup: async (pin, bio) => {
      const useBio = bio && (await biometricAvailable());
      await savePin(pin, useBio);
      setBiometric(useBio);
      await loadData();
      setStatus('unlocked');
    },
    unlockWithPin: async (pin) => {
      const r = await verifyPin(pin);
      if (r.ok) {
        await loadData();
        setStatus('unlocked');
      }
      return r;
    },
    unlockWithBiometric: async () => {
      if (!biometric || !(await authenticateBiometric())) return false;
      await resetFailures();
      await loadData();
      setStatus('unlocked');
      return true;
    },
    addAccount: async (a) => {
      if (!db) return;
      const saved = await insertAccount(db, a);
      setAccounts((prev) => [...prev, saved]);
    },
    updateAccount: async (a) => {
      if (!db) return;
      await updateAccount(db, a);
      setAccounts((prev) => prev.map((x) => (x.id === a.id ? { ...x, ...a } : x)));
    },
    deleteAccount: async (id) => {
      if (!db) return;
      await deleteAccount(db, id);
      setTransactions((prev) => prev.filter((t) => t.accountId !== id && t.toAccountId !== id));
      setAccounts((prev) => prev.filter((a) => a.id !== id));
    },
    addTransaction: async (tx) => {
      if (!db) return;
      const saved = await insertTransaction(db, tx);
      setTransactions((prev) => [saved, ...prev]);
    },
    updateTransaction: async (tx) => {
      if (!db) return;
      await updateTransaction(db, tx);
      setTransactions((prev) => prev.map((t) => (t.id === tx.id ? tx : t)));
    },
    deleteTransaction: async (id) => {
      if (!db) return;
      await deleteTransaction(db, id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    },
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): Ctx {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState, AppStateProvider içinde kullanılmalı');
  return v;
}
