// Real money is phone-only. Opening the web dev build with ?obols turns on a pretend store, to try
// the screens without one
import { OBOL_PACKS, ObolPack } from '../data/obolPacks';
import { useObolStore } from '../store/obolStore';

export type PurchaseResult = 'bought' | 'pending' | 'cancelled' | 'failed';

const PRETEND_PRICES = ['$0.99', '$2.99', '$4.99'];
const pretend = __DEV__ && typeof window !== 'undefined' && new URLSearchParams(window.location?.search).has('obols');

export function initPurchases() {}

export function usePrices(): { prices: Partial<Record<string, string>>; loading: boolean } {
  return {
    prices: pretend ? Object.fromEntries(OBOL_PACKS.map((p, i) => [p.productId, PRETEND_PRICES[i]])) : {},
    loading: false,
  };
}

export async function buyPack(pack: ObolPack, _from: string): Promise<PurchaseResult> {
  if (!pretend) return 'failed';
  await new Promise(resolve => setTimeout(resolve, 600));
  useObolStore.getState().payPurchase(`pretend-${Date.now()}`, pack.obols);
  return 'bought';
}

export function purchasesAvailable(): boolean {
  return pretend;
}

export function purchasesReady(): boolean {
  return pretend;
}
