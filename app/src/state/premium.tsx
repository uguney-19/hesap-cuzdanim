import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, AppState as RNAppState } from 'react-native';

import { billing } from '@/billing/billing';
import {
  BILLING_ALREADY_OWNED,
  BILLING_OK,
  billingErrorText,
  choosePlans,
  manageUrl,
  PREMIUM_PRODUCT,
  premiumStatus,
  toAcknowledge,
  type Plan,
  type PremiumStatus,
  type StorePurchase,
} from '@/lib/premium';
import { useAppState } from '@/state/app-state';

const PACKAGE = 'com.southware.akce';

type Ctx = {
  /** Bu cihazda Google Play ile satın alma var mı (web'de ve Play Store'suz telefonda yok). */
  available: boolean;
  status: PremiumStatus;
  isPremium: boolean;
  /** Google Play'den okunan planlar; okunamadıysa boş. */
  plans: Plan[];
  plansLoaded: boolean;
  /**
   * Satın alınabiliyor mu: planlar Google Play'den geldi. Gelmediyse (internet yok, ürün henüz yayında değil)
   * ücretsiz sürümün sınırları da uygulanmaz; kullanıcı alamayacağı bir şey için engellenmez.
   */
  canSell: boolean;
  busy: boolean;
  loadPlans: () => Promise<string | null>;
  /** Satın alma penceresini açar; hata metni ya da null döner. */
  buy: (plan: Plan) => Promise<string | null>;
  /** Google Play'den yeniden sorar ("Satın alımları geri yükle"). */
  restore: () => Promise<{ status: PremiumStatus; error: string | null }>;
  manage: () => void;
};

const PremiumContext = createContext<Ctx | null>(null);

export function PremiumProvider({ children }: { children: ReactNode }) {
  const { allowLeave } = useAppState();
  const [status, setStatus] = useState<PremiumStatus>('yok');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansLoaded, setPlansLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const acking = useRef(new Set<string>());

  /** Satın alımları işler: onaylanmamışları onaylar, durumu günceller. */
  const apply = useCallback(async (purchases: StorePurchase[]) => {
    if (!billing) return;
    for (const token of toAcknowledge(purchases)) {
      if (acking.current.has(token)) continue;
      acking.current.add(token);
      try {
        await billing.acknowledge(token);
      } catch {
        // Bir sonraki açılışta yeniden denenir (Google 3 gün bekler).
      } finally {
        acking.current.delete(token);
      }
    }
    setStatus(premiumStatus(purchases));
  }, []);

  const refresh = useCallback(async (): Promise<{ status: PremiumStatus; error: string | null }> => {
    if (!billing) return { status: 'yok', error: billingErrorText(3) };
    try {
      const r = await billing.getPurchases();
      if (r.code !== BILLING_OK) return { status, error: billingErrorText(r.code) };
      await apply(r.purchases);
      return { status: premiumStatus(r.purchases), error: null };
    } catch {
      return { status, error: billingErrorText(6) };
    }
  }, [apply, status]);

  const loadPlans = useCallback(async (): Promise<string | null> => {
    if (!billing) return billingErrorText(3);
    try {
      const r = await billing.getProducts([PREMIUM_PRODUCT]);
      setPlans(choosePlans(r.products));
      setPlansLoaded(true);
      return r.code === BILLING_OK ? null : billingErrorText(r.code);
    } catch {
      setPlansLoaded(true);
      return billingErrorText(6);
    }
  }, []);

  // Açılışta ve uygulamaya her dönüşte: abonelik iptal edilmiş ya da yenilenmiş olabilir.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);
  useEffect(() => {
    if (!billing) return;
    void refreshRef.current();
    billing.getProducts([PREMIUM_PRODUCT]).then(
      (r) => {
        setPlans(choosePlans(r.products));
        setPlansLoaded(true);
      },
      () => setPlansLoaded(true),
    );
    const sub = RNAppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshRef.current();
    });
    // Satın alma penceresi dışında gelen değişiklik (bekleyen ödeme tamamlandı gibi).
    const updates = billing.addListener('onPurchasesUpdated', (body) => {
      if (body.code === BILLING_OK) void apply(body.purchases);
    });
    return () => {
      sub.remove();
      updates.remove();
    };
  }, [apply]);

  const value: Ctx = {
    available: !!billing,
    status,
    isPremium: status === 'var',
    plans,
    plansLoaded,
    canSell: plans.length > 0,
    busy,
    loadPlans,
    buy: async (plan) => {
      if (!billing) return billingErrorText(3);
      setBusy(true);
      // Google Play penceresi uygulamanın üstünde açılır: dönüşte kilit ekranı çıkmasın.
      allowLeave();
      try {
        const r = await billing.purchase(PREMIUM_PRODUCT, plan.offerToken);
        if (r.code === BILLING_OK) await apply(r.purchases);
        else if (r.code === BILLING_ALREADY_OWNED) await refresh();
        return billingErrorText(r.code);
      } catch {
        return billingErrorText(6);
      } finally {
        setBusy(false);
      }
    },
    restore: async () => {
      setBusy(true);
      try {
        return await refresh();
      } finally {
        setBusy(false);
      }
    },
    manage: () => {
      allowLeave();
      void Linking.openURL(manageUrl(PACKAGE));
    },
  };

  return <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>;
}

export function usePremium(): Ctx {
  const v = useContext(PremiumContext);
  if (!v) throw new Error('usePremium, PremiumProvider içinde kullanılmalı');
  return v;
}
