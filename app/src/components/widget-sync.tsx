import { useCallback, useEffect, useRef } from 'react';
import { AppState as RNAppState } from 'react-native';

import { useCategories } from '@/hooks/use-categories';
import { widgetData } from '@/lib/widget';
import { pushWidget, widgetAvailable, widgetCount } from '@/native/widget';
import { useAppState } from '@/state/app-state';
import { usePremium } from '@/state/premium';

/**
 * Ana ekran aracını uygulamanın verisiyle güncel tutar (Android). Kilit açıkken veri, ayar ya da Premium durumu
 * değişince ve uygulamaya her dönüşte yazar; kilitliyken dokunmaz (son özet kalır). Kurulum yoksa (veriler silindi)
 * araç "Akçe'yi aç" der.
 */
export function WidgetSync() {
  const { status, accounts, transactions, recurring, budgets, settings } = useAppState();
  const premium = usePremium();
  const { categoryById } = useCategories();
  // Planlar gelmeden Premium kapısı bilinmez; erken yazıp sonra "Premium" demek araçta göz kırpar.
  const gateKnown = premium.plansLoaded || !premium.available;
  const locked = premium.canSell && !premium.isPremium;

  const push = useCallback(() => {
    if (status === 'new') return pushWidget(null);
    if (status !== 'unlocked' || !gateKnown) return;
    pushWidget(
      widgetData({
        accounts,
        txs: transactions,
        recurring,
        budgets,
        hidden: settings.hideAmounts,
        locked,
        label: (r) => r.note || categoryById(r.category).label,
      }),
    );
  }, [status, gateKnown, accounts, transactions, recurring, budgets, settings.hideAmounts, locked, categoryById]);

  const latest = useRef(push);
  useEffect(() => {
    latest.current = push;
    currentPush = push;
    if (!widgetAvailable) return;
    const t = setTimeout(push, 600);
    return () => clearTimeout(t);
  }, [push]);

  // Araç başlatıcıdan yeni eklendiyse uygulamaya dönünce dolsun.
  useEffect(() => {
    if (!widgetAvailable) return;
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && widgetCount() > 0 && latest.current());
    return () => sub.remove();
  }, []);

  return null;
}

let currentPush: (() => void) | null = null;

/** "Ana ekrana ekle" sonrası: kullanıcı başlatıcıda onaylayana kadar (en çok ~20 sn) bekleyip aracı doldurur. */
export function fillAfterPin(tries = 10) {
  let n = 0;
  const tick = () => {
    if (widgetCount() > 0) return currentPush?.();
    if (++n < tries) setTimeout(tick, 2000);
  };
  setTimeout(tick, 1500);
}
