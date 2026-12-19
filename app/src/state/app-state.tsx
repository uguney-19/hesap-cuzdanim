import type { SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState as RNAppState } from 'react-native';

import { deleteAccount, insertAccount, listAccounts, updateAccount, type Account, type AccountEdit } from '@/storage/accounts';
import { deleteReceiptPhoto, getReceiptPhoto } from '@/storage/receipt-photos';
import { deleteTransaction, insertTransaction, listTransactions, updateTransaction, type Transaction } from '@/storage/transactions';
import { authenticateBiometric, biometricAvailable } from '@/storage/biometric';
import { listBudgets, replaceBudgets, type Budget } from '@/storage/budgets';
import { catchUpRecurring, deleteRecurring, insertRecurring, listRecurring, updateRecurring, type RecurringRule } from '@/storage/recurring';
import { localDate, monthKey, type EntryKind, type PriceMap } from '@/lib/ledger';
import { budgetAlerts, planReminders } from '@/lib/reminders';
import { categoryById, setCategoryRegistry, type Category } from '@/constants/categories';
import { deleteOrArchiveCategory, insertCategory, listCategories, updateCategory as saveCategory } from '@/storage/categories';
import { cancelAll as cancelAllNotifications, notifyNow, syncReminders } from '@/notify/notify';
import { DB_VERSION, openDb, wipeDb } from '@/storage/db';
import { dumpDb, restoreDb } from '@/storage/backup';
import type { BackupPayload } from '@/lib/backup';
import type { ReceiptPhoto } from '@/storage/receipt-photos';
import { setSecureWindow } from '@/native/secure-window';
import { snoozeDate } from '@/lib/backup-reminder';
import { clearPin, getBiometricPref, hasPin, resetFailures, savePin, setBiometricPref, verifyPin, type VerifyResult } from '@/storage/pin';
import { isStale, priceMap, readPriceCache, rollPrices, type PriceCache } from '@/lib/assets';
import { fetchPrices } from '@/prices/fetch';
import { readPriceMonths, recordPriceMonth, type PriceMonths } from '@/lib/real-value';
import { deleteGoal, deleteGoalMove, insertGoal, insertGoalMoves, listGoalMoves, listGoals, updateGoal, type Goal, type GoalInput, type GoalMove } from '@/storage/goals';
import { detectPayday, payPeriod, readPeriodPlan, type PeriodPlan } from '@/lib/plan';
import { DEFAULT_SETTINGS, loadMeta, loadSettings, saveMeta, saveSetting, type Settings } from '@/storage/settings';

export type { Account, AccountType } from '@/storage/accounts';
export type { Transaction } from '@/storage/transactions';
export type { RecurringRule } from '@/storage/recurring';
export type { Budget } from '@/storage/budgets';
export type { Goal, GoalMove } from '@/storage/goals';

/**
 * Uygulamanın kendi açtığı dış ekranlarda (dosya seçici, paylaşım, bildirim izni, telefon ayarları)
 * bu süreye kadar kilitlenmez; işlem yarıda kalmasın.
 */
const LEAVE_GRACE_MS = 15 * 60_000;

export type Status = 'loading' | 'error' | 'new' | 'locked' | 'unlocked';

type Ctx = {
  status: Status;
  error: string | null;
  encrypted: boolean;
  biometric: boolean;
  accounts: Account[];
  transactions: Transaction[];
  recurring: RecurringRule[];
  budgets: Budget[];
  completeSetup: (pin: string, biometric: boolean) => Promise<void>;
  unlockWithPin: (pin: string) => Promise<VerifyResult>;
  unlockWithBiometric: () => Promise<boolean>;
  addAccount: (a: Omit<Account, 'id'>) => Promise<void>;
  updateAccount: (a: AccountEdit) => Promise<void>;
  deleteAccount: (id: string) => Promise<void>;
  /**
   * `repeatMonthly`: aynı gün her ay tekrarlanacak bir kural da açar (bu işlem ilk tekrar sayılır).
   */
  addTransaction: (t: Omit<Transaction, 'id' | 'createdAt'>, opts?: { repeatMonthly?: boolean }) => Promise<void>;
  /** İşlemin eski sürümlerde saklanan fiş görüntüsü (yoksa null). */
  receiptPhoto: (txId: string) => Promise<ReceiptPhoto | null>;
  removeReceiptPhoto: (txId: string) => Promise<void>;
  updateRecurring: (r: RecurringRule) => Promise<void>;
  deleteRecurring: (id: string) => Promise<void>;
  updateTransaction: (t: Transaction) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  /** Bütçenin tamamını değiştirir; listede olmayan kategorinin bütçesi kalkar. */
  saveBudgets: (b: Budget[]) => Promise<void>;
  settings: Settings;
  setHideAmounts: (v: boolean) => Promise<void>;
  updateSetting: <K extends keyof Settings>(key: K, v: Settings[K]) => Promise<void>;
  /** Her kilitlenmede artar; kilit ekranı parmak izini her kilitte yalnız bir kez kendiliğinden sorar. */
  lockId: number;
  /**
   * Uygulama birazdan kendisi başka bir ekrana geçecek (paylaşım, dosya seçici, izin, ayarlar):
   * dönüşte otomatik kilit uygulanmaz (en çok 15 dk).
   */
  allowLeave: () => void;
  /** Cihazda parmak izi / yüz tanıma kurulu mu. */
  biometricSupported: boolean;
  /** Açarken önce biyometrik doğrulama ister; başarısızsa false döner, ayar değişmez. */
  setBiometricEnabled: (v: boolean) => Promise<boolean>;
  /** Mevcut PIN'i doğrular; yanlış deneme sayacı ve bekleme süresi kilit ekranıyla ortak. */
  checkPin: (pin: string) => Promise<VerifyResult>;
  changePin: (pin: string) => Promise<void>;
  /** Bütün verileri, anahtarı ve PIN'i siler; uygulama ilk açılış hâline döner. Geri alınamaz. */
  wipeAll: () => Promise<void>;
  /** Son şifreli yedeğin zamanı (ISO); hiç alınmadıysa null. */
  lastBackupAt: string | null;
  /** Yedeklenecek bütün satırlar. Şifreleme ekranda yapılır. */
  backupPayload: () => Promise<BackupPayload>;
  markBackedUp: (at: string) => Promise<void>;
  /** Yedek hatırlatması "Sonra" dendiyse bu tarihe (YYYY-AA-GG) kadar susar. */
  backupSnoozeUntil: string | null;
  snoozeBackup: () => Promise<void>;
  /** Kullanıcının eklediği kategoriler (gizlenenler dahil). Ekranlarda `useCategories()` ile. */
  customCategories: Category[];
  addCategory: (c: { kind: EntryKind; label: string; icon: string }) => Promise<Category | null>;
  updateCategory: (c: Category) => Promise<void>;
  /** Kullanılıyorsa gizler, kullanılmıyorsa siler. */
  removeCategory: (id: string) => Promise<'deleted' | 'archived' | null>;
  /** Geri yüklenebilecek en yeni şema sürümü. */
  schemaVersion: number;
  /** Bu cihazdaki verileri yedektekiyle değiştirir (tek işlemde) ve yeniden yükler. PIN değişmez. */
  restoreBackup: (p: BackupPayload) => Promise<void>;
  /** Altın/döviz: varlık kodu → 1 birimin TL fiyatı (önbellekten; yoksa boş). */
  prices: PriceMap;
  priceCache: PriceCache;
  /** Ay ay son görülen fiyatlar (geçmiş değerleme için; tablo dışında kalan aylar). */
  priceMonths: PriceMonths;
  pricesLoading: boolean;
  /** Son yenileme denemesi başarısızsa ileti (eski fiyatlar gösterilmeye devam eder). */
  pricesError: string | null;
  /**
   * Fiyatlar 15 dakikadan eskiyse (ya da `force`) yeniler. Altın/döviz hesabı yoksa hiçbir istek yapılmaz;
   * `codes`: henüz hesabı olmayan varlıklar da (hesap eklerken güncel değeri göstermek için).
   */
  refreshPrices: (opts?: { force?: boolean; codes?: string[] }) => Promise<void>;
  /** Birikim hedefleri ve elle eklenen/çıkarılan tutarları (en yenisi önce). */
  goals: Goal[];
  goalMoves: GoalMove[];
  addGoal: (g: GoalInput) => Promise<Goal | null>;
  updateGoal: (g: Goal) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  addGoalMoves: (moves: { goalId: string; amountKurus: number; date: string }[]) => Promise<void>;
  deleteGoalMove: (id: string) => Promise<void>;
  /** Maaş günü ekranında kaydedilen dönem planı (birikim tutarı). */
  periodPlan: PeriodPlan | null;
  savePeriodPlan: (p: PeriodPlan) => Promise<void>;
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
  const [recurring, setRecurring] = useState<RecurringRule[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [backupSnoozeUntil, setBackupSnoozeUntil] = useState<string | null>(null);
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  const [priceCache, setPriceCache] = useState<PriceCache>({ raw: null, prev: null });
  const [pricesLoading, setPricesLoading] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const priceCacheRef = useRef(priceCache);
  const [priceMonths, setPriceMonths] = useState<PriceMonths>({});
  const priceMonthsRef = useRef(priceMonths);
  const priceBusy = useRef(false);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalMoves, setGoalMoves] = useState<GoalMove[]>([]);
  const [periodPlan, setPeriodPlan] = useState<PeriodPlan | null>(null);
  useEffect(() => setCategoryRegistry(customCategories), [customCategories]);
  // Ekran görüntüsü engeli: ayar veritabanından yüklenince (kilit açılınca) uygulanır.
  useEffect(() => setSecureWindow(settings.blockScreenshots), [settings.blockScreenshots]);
  const backgroundAt = useRef<number | null>(null);
  const leaveAllowed = useRef(false);
  const autoLockMs = useRef(DEFAULT_SETTINGS.autoLockMin * 60_000);
  const [lockId, setLockId] = useState(0);
  useEffect(() => {
    autoLockMs.current = settings.autoLockMin * 60_000;
  }, [settings.autoLockMin]);

  useEffect(() => {
    (async () => {
      try {
        const opened = await openDb();
        setDb(opened.db);
        setEncrypted(opened.encrypted);
        const supported = await biometricAvailable();
        setBiometricSupported(supported);
        if (await hasPin()) {
          setBiometric((await getBiometricPref()) && supported);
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
        const allowed = leaveAllowed.current;
        leaveAllowed.current = false;
        if (allowed && away < LEAVE_GRACE_MS) return;
        if (away >= autoLockMs.current) {
          setStatus((s) => (s === 'unlocked' ? 'locked' : s));
          // Kilit ekranındayken dönülse de parmak izi yeniden sorulsun (arka plana geçince sistem istemi kapanır).
          setLockId((n) => n + 1);
          setAccounts([]);
          setTransactions([]);
          setRecurring([]);
          setBudgets([]);
          setGoals([]);
          setGoalMoves([]);
        }
      }
    });
    return () => sub.remove();
  }, []);

  // Bildirim planı: kilit açıkken veri ya da ayar değişince baştan kurulur (kısa gecikmeyle, art arda değişiklikler tek seferde).
  useEffect(() => {
    if (status !== 'unlocked') return;
    const t = setTimeout(() => {
      const now = new Date();
      const today = localDate(now);
      const pay = detectPayday(settings.payday, recurring, transactions, today);
      const paydays: string[] = [];
      if (pay.day) {
        const period = payPeriod(pay.day, today, transactions);
        if (periodPlan?.start !== period.start) paydays.push(period.start);
        paydays.push(period.next);
      }
      const plan = planReminders({
        cards: accounts.filter((a) => a.type === 'kart'),
        txs: transactions,
        prefs: {
          payments: settings.notifyPayments,
          statement: settings.notifyStatement,
          daily: settings.notifyDaily,
          budget: settings.notifyBudget,
          payday: settings.notifyPayday,
        },
        hideAmounts: settings.hideAmounts,
        today,
        nowMinutes: now.getHours() * 60 + now.getMinutes(),
        paydays,
      });
      syncReminders(plan).catch((e) => console.warn('[Akçe] bildirimler kurulamadı', e));
    }, 800);
    return () => clearTimeout(t);
  }, [status, accounts, transactions, settings, recurring, periodPlan]);

  const loadData = useCallback(async () => {
    if (!db) return;
    // Vakti gelen tekrarlar (kira, maaş, abonelik) önce işleme dönüşür.
    await catchUpRecurring(db, localDate());
    setAccounts(await listAccounts(db));
    setTransactions(await listTransactions(db));
    setRecurring(await listRecurring(db));
    setBudgets(await listBudgets(db));
    setSettings(await loadSettings(db));
    setLastBackupAt(await loadMeta(db, 'lastBackupAt'));
    setBackupSnoozeUntil(await loadMeta(db, 'backupSnoozeUntil'));
    setCustomCategories(await listCategories(db));
    const cache = readPriceCache(await loadMeta(db, 'prices'));
    priceCacheRef.current = cache;
    setPriceCache(cache);
    const months = readPriceMonths(await loadMeta(db, 'priceMonths'));
    priceMonthsRef.current = months;
    setPriceMonths(months);
    setGoals(await listGoals(db));
    setGoalMoves(await listGoalMoves(db));
    setPeriodPlan(readPeriodPlan(await loadMeta(db, 'periodPlan')));
  }, [db]);

  // Altın/döviz fiyatları: yalnızca varlık hesabı varken ve önbellek eskiyse ağa çıkılır.
  const assetKey = [...new Set(accounts.map((a) => a.asset).filter(Boolean))].sort().join(',');
  const refreshPrices = useCallback(
    async (opts?: { force?: boolean; codes?: string[] }) => {
      const codes = [...new Set([...(assetKey ? assetKey.split(',') : []), ...(opts?.codes ?? [])])];
      const force = opts?.force ?? false;
      if (!db || priceBusy.current || codes.length === 0) return;
      const cache = priceCacheRef.current;
      const known = priceMap(cache.raw);
      if (!force && !isStale(cache.raw, new Date()) && codes.every((c) => known[c] != null)) return;
      priceBusy.current = true;
      setPricesLoading(true);
      try {
        const fresh = await fetchPrices(codes);
        if (fresh) {
          const next = rollPrices(priceCacheRef.current, fresh);
          priceCacheRef.current = next;
          setPriceCache(next);
          await saveMeta(db, 'prices', JSON.stringify(next));
          const months = recordPriceMonth(priceMonthsRef.current, fresh, localDate(new Date(fresh.at)));
          priceMonthsRef.current = months;
          setPriceMonths(months);
          await saveMeta(db, 'priceMonths', JSON.stringify(months));
        }
        setPricesError(null);
      } catch (e) {
        setPricesError(e instanceof Error ? e.message : String(e));
      } finally {
        priceBusy.current = false;
        setPricesLoading(false);
      }
    },
    [db, assetKey],
  );
  useEffect(() => {
    if (status !== 'unlocked' || !assetKey) return;
    const t = setTimeout(() => refreshPrices(), 400);
    const sub = RNAppState.addEventListener('change', (next) => {
      if (next === 'active') refreshPrices();
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [status, assetKey, refreshPrices]);

  const value: Ctx = {
    status,
    error,
    encrypted,
    biometric,
    accounts,
    transactions,
    recurring,
    budgets,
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
      setRecurring((prev) => prev.filter((r) => r.accountId !== id));
      setGoals((prev) => prev.map((g) => (g.accountId === id ? { ...g, accountId: null } : g)));
      setAccounts((prev) => prev.filter((a) => a.id !== id));
    },
    addTransaction: async (tx, opts) => {
      if (!db) return;
      const saved = await insertTransaction(db, tx);
      setTransactions((prev) => [saved, ...prev]);
      // Bütçe eşiği (%80 ya da limit) bu işlemle geçildiyse bir kez haber ver.
      if (settings.notifyBudget && budgets.length > 0 && tx.kind === 'gider') {
        const month = monthKey(localDate());
        const alerts = budgetAlerts(budgets, transactions, [saved, ...transactions], month, (c) => categoryById(c).label, settings.hideAmounts);
        for (const a of alerts) notifyNow(a.title, a.body).catch(() => {});
      }
      if (opts?.repeatMonthly && tx.kind !== 'transfer') {
        const rule = await insertRecurring(db, {
          accountId: tx.accountId,
          kind: tx.kind,
          amountKurus: tx.amountKurus,
          category: tx.category,
          note: tx.note,
          day: Number(tx.date.slice(8, 10)),
          startDate: tx.date,
          lastDate: tx.date,
        });
        setRecurring((prev) => [...prev, rule]);
        // Geçmiş bir tarihle açıldıysa aradaki aylar hemen yazılsın.
        if ((await catchUpRecurring(db, localDate())) > 0) await loadData();
      }
    },
    updateRecurring: async (r) => {
      if (!db) return;
      await updateRecurring(db, r);
      setRecurring((prev) => prev.map((x) => (x.id === r.id ? r : x)));
    },
    deleteRecurring: async (id) => {
      if (!db) return;
      await deleteRecurring(db, id);
      setRecurring((prev) => prev.filter((x) => x.id !== id));
    },
    updateTransaction: async (tx) => {
      if (!db) return;
      await updateTransaction(db, tx);
      setTransactions((prev) => prev.map((t) => (t.id === tx.id ? tx : t)));
    },
    receiptPhoto: async (txId) => (db ? getReceiptPhoto(db, txId) : null),
    removeReceiptPhoto: async (txId) => {
      if (!db) return;
      await deleteReceiptPhoto(db, txId);
      setTransactions((prev) => prev.map((t) => (t.id === txId ? { ...t, hasPhoto: false } : t)));
    },
    deleteTransaction: async (id) => {
      if (!db) return;
      await deleteTransaction(db, id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    },
    saveBudgets: async (b) => {
      if (!db) return;
      const clean = b.filter((x) => x.limitKurus > 0);
      await replaceBudgets(db, clean);
      setBudgets(clean);
    },
    settings,
    setHideAmounts: async (v) => {
      if (!db) return;
      await saveSetting(db, 'hideAmounts', v);
      setSettings((prev) => ({ ...prev, hideAmounts: v }));
    },
    updateSetting: async (key, v) => {
      if (!db) return;
      await saveSetting(db, key, v);
      setSettings((prev) => ({ ...prev, [key]: v }));
    },
    lockId,
    allowLeave: () => {
      leaveAllowed.current = true;
    },
    biometricSupported,
    setBiometricEnabled: async (v) => {
      if (v && !(biometricSupported && (await authenticateBiometric()))) return false;
      await setBiometricPref(v);
      setBiometric(v);
      return true;
    },
    checkPin: (pin) => verifyPin(pin),
    changePin: async (pin) => {
      await savePin(pin, biometric);
    },
    wipeAll: async () => {
      if (db) await wipeDb(db);
      await clearPin();
      await cancelAllNotifications().catch(() => {});
      setDb(null);
      setAccounts([]);
      setTransactions([]);
      setRecurring([]);
      setBudgets([]);
      setSettings(DEFAULT_SETTINGS);
      setBiometric(false);
      setLastBackupAt(null);
      setBackupSnoozeUntil(null);
      setCustomCategories([]);
      priceCacheRef.current = { raw: null, prev: null };
      setPriceCache(priceCacheRef.current);
      priceMonthsRef.current = {};
      setPriceMonths({});
      setGoals([]);
      setGoalMoves([]);
      setPeriodPlan(null);
      // Yeni, boş ve yeni anahtarla şifreli veritabanı.
      const opened = await openDb();
      setDb(opened.db);
      setEncrypted(opened.encrypted);
      setStatus('new');
    },
    lastBackupAt,
    backupPayload: async () => {
      if (!db) throw new Error('Veritabanı açık değil.');
      return dumpDb(db);
    },
    markBackedUp: async (at) => {
      if (!db) return;
      await saveMeta(db, 'lastBackupAt', at);
      setLastBackupAt(at);
    },
    backupSnoozeUntil,
    snoozeBackup: async () => {
      if (!db) return;
      const until = snoozeDate(localDate());
      await saveMeta(db, 'backupSnoozeUntil', until);
      setBackupSnoozeUntil(until);
    },
    customCategories,
    addCategory: async (c) => {
      if (!db) return null;
      const saved = await insertCategory(db, c);
      setCustomCategories((prev) => [...prev, saved]);
      return saved;
    },
    updateCategory: async (c) => {
      if (!db) return;
      await saveCategory(db, c);
      setCustomCategories((prev) => prev.map((x) => (x.id === c.id ? c : x)));
    },
    removeCategory: async (id) => {
      if (!db) return null;
      const r = await deleteOrArchiveCategory(db, id);
      setCustomCategories((prev) => (r === 'deleted' ? prev.filter((x) => x.id !== id) : prev.map((x) => (x.id === id ? { ...x, archived: true } : x))));
      return r;
    },
    schemaVersion: DB_VERSION,
    restoreBackup: async (p) => {
      if (!db) throw new Error('Veritabanı açık değil.');
      await restoreDb(db, p);
      // Geri yüklenen veri, yedeğin alındığı an itibarıyla yedekli.
      await saveMeta(db, 'lastBackupAt', p.createdAt);
      await loadData();
    },
    prices: priceMap(priceCache.raw),
    priceCache,
    priceMonths,
    pricesLoading,
    pricesError,
    refreshPrices,
    goals,
    goalMoves,
    addGoal: async (g) => {
      if (!db) return null;
      const saved = await insertGoal(db, g);
      setGoals((prev) => [...prev, saved]);
      return saved;
    },
    updateGoal: async (g) => {
      if (!db) return;
      await updateGoal(db, g);
      setGoals((prev) => prev.map((x) => (x.id === g.id ? g : x)));
    },
    deleteGoal: async (id) => {
      if (!db) return;
      await deleteGoal(db, id);
      setGoals((prev) => prev.filter((x) => x.id !== id));
      setGoalMoves((prev) => prev.filter((m) => m.goalId !== id));
    },
    addGoalMoves: async (moves) => {
      if (!db) return;
      const saved = await insertGoalMoves(db, moves);
      setGoalMoves((prev) => [...saved.reverse(), ...prev]);
    },
    deleteGoalMove: async (id) => {
      if (!db) return;
      await deleteGoalMove(db, id);
      setGoalMoves((prev) => prev.filter((m) => m.id !== id));
    },
    periodPlan,
    savePeriodPlan: async (p) => {
      if (!db) return;
      await saveMeta(db, 'periodPlan', JSON.stringify(p));
      setPeriodPlan(p);
    },
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): Ctx {
  const v = useContext(AppStateContext);
  if (!v) throw new Error('useAppState, AppStateProvider içinde kullanılmalı');
  return v;
}
