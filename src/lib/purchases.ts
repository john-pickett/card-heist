import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PURCHASES_ERROR_CODE, PurchasesStoreProduct } from 'react-native-purchases';
import { ObolPack, PACKS_ON_SALE } from '../data/obolPacks';
import { useObolStore } from '../store/obolStore';
import { unpaidPurchases } from '../utils/obolPurchases';
import { providers } from './account';
import { track } from './analytics';

// 'pending': the store has the order but not the money yet (a parent's approval, a slow card).
// The Obols arrive on their own once it clears
export type PurchaseResult = 'bought' | 'pending' | 'cancelled' | 'failed';

const apiKey = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

// Off in dev: Expo Go has no native store. A development build can opt in to test sandbox purchases
const enabled = !__DEV__ || process.env.EXPO_PUBLIC_DEV_PURCHASES === '1';

const PRODUCT_IDS = PACKS_ON_SALE.map(p => p.productId);

let configured = false;
let products: Record<string, PurchasesStoreProduct> = {};
let loading: Promise<void> | null = null;
let failed = false;
const listeners = new Set<() => void>();

// The only place bought Obols are paid out. Each transaction pays once, whether it arrives with the
// purchase, after the app was closed halfway, or days later
function payOut(info: CustomerInfo, justBought?: string) {
  const store = useObolStore.getState();
  store.startPurchaseHistory(Date.parse(info.requestDate) || Date.now());
  const { transactions: paid, purchasesFrom } = useObolStore.getState();
  for (const { id, pack } of unpaidPurchases({ transactions: info.nonSubscriptionTransactions, paid, purchasesFrom, justBought })) {
    if (store.payPurchase(id, pack.obols)) track('iap_granted', { offer: pack.id, obols: pack.obols });
  }
}

// Obols are only sold where they can be backed up, so a build without sign-in has no store.
// Call once the Obol store has loaded its save: paying out before that would be overwritten
export function initPurchases() {
  if (configured || !enabled || !apiKey || providers().length === 0) return;
  try {
    Purchases.configure({ apiKey });
  } catch (e) {
    if (__DEV__) console.warn('[purchases]', e);
    return;
  }
  configured = true;
  Purchases.addCustomerInfoUpdateListener(info => payOut(info));
  Purchases.getCustomerInfo().then(info => payOut(info), () => {});
  void loadProducts();
}

const RETRY_DELAYS_MS = [1000, 2000, 4000];
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Right after configure, the store can fail or return nothing on the first ask
async function fetchProducts(): Promise<PurchasesStoreProduct[] | null> {
  for (let attempt = 0; ; attempt++) {
    try {
      const list = await Purchases.getProducts(PRODUCT_IDS, Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      const found = list.filter(p => PRODUCT_IDS.includes(p.identifier));
      if (found.length > 0) return found;
      if (__DEV__) console.warn('[purchases] no products returned');
    } catch (e) {
      if (__DEV__) console.warn('[purchases]', e);
    }
    if (attempt >= RETRY_DELAYS_MS.length) return null;
    await wait(RETRY_DELAYS_MS[attempt]);
  }
}

function loadProducts(): Promise<void> {
  if (!configured || Object.keys(products).length > 0) return Promise.resolve();
  if (!loading) {
    failed = false;
    loading = fetchProducts().then(found => {
      loading = null;
      if (found) products = Object.fromEntries(found.map(p => [p.identifier, p]));
      else failed = true;
      listeners.forEach(l => l());
    });
    listeners.forEach(l => l());
  }
  return loading;
}

// The store's own localized prices by product id; `loading` until it answers or gives up
export function usePrices(): { prices: Partial<Record<string, string>>; loading: boolean } {
  const [, bump] = useState(0);
  useEffect(() => {
    const listener = () => bump(n => n + 1);
    listeners.add(listener);
    void loadProducts();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  const prices = Object.fromEntries(Object.entries(products).map(([id, p]) => [id, p.priceString]));
  return { prices, loading: configured && Object.keys(prices).length === 0 && !failed };
}

export async function buyPack(pack: ObolPack, from: string): Promise<PurchaseResult> {
  const product = products[pack.productId];
  if (!configured || !product) return 'failed';
  track('iap_started', { offer: pack.id, from });
  const paidBefore = Object.keys(useObolStore.getState().transactions).length;
  try {
    const { customerInfo } = await Purchases.purchaseStoreProduct(product);
    payOut(customerInfo, pack.productId);
    track('iap_purchased', { offer: pack.id, price: product.price, currency: product.currencyCode });
    return Object.keys(useObolStore.getState().transactions).length > paidBefore ? 'bought' : 'pending';
  } catch (e) {
    const { code, userCancelled } = e as { code?: string; userCancelled?: boolean | null };
    const result: PurchaseResult =
      code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR ? 'pending' : userCancelled ? 'cancelled' : 'failed';
    track(`iap_${result}`, { offer: pack.id });
    return result;
  }
}

// This build can sell Obols
export function purchasesAvailable(): boolean {
  return configured;
}

// The store has answered with prices, so an offer can be acted on right now
export function purchasesReady(): boolean {
  return configured && Object.keys(products).length > 0;
}
