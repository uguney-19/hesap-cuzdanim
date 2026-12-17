import { requireOptionalNativeModule } from 'expo';

import type { StorePurchase, SubProduct } from '@/lib/premium';

type Listener = { remove(): void };
type PurchasesBody = { code: number; purchases: StorePurchase[] };

export type BillingNative = {
  getProducts(ids: string[]): Promise<{ code: number; products: SubProduct[] }>;
  getPurchases(): Promise<PurchasesBody>;
  purchase(productId: string, offerToken: string): Promise<PurchasesBody>;
  acknowledge(token: string): Promise<number>;
  addListener(event: 'onPurchasesUpdated', fn: (body: PurchasesBody) => void): Listener;
};

declare global {
  // Web'de geliştirme sırasında sahte Google Play (deneme betikleri ekler).
  var __akceBillingFake: BillingNative | undefined;
}

/**
 * Android: uygulamanın yerel modülü (Google Play Faturalandırma). Web'de ve Play Store'suz cihazda yok;
 * o zaman Premium satın alınamaz ve ücretsiz sürümün sınırları da uygulanmaz.
 */
export const billing: BillingNative | null =
  requireOptionalNativeModule<BillingNative>('AkceBilling') ?? (__DEV__ ? (globalThis.__akceBillingFake ?? null) : null);
