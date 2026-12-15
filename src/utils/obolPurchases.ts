import { ObolPack, obolPackForProduct } from '../data/obolPacks';

export interface StoreTransaction {
  transactionIdentifier: string;
  productIdentifier: string;
  purchaseDate: string;
}

export interface UnpaidPurchase {
  id: string;
  pack: ObolPack;
}

// Which Obol packs the store says were bought but haven't been paid out on this save. Purchases from
// before this install belong to the cloud save, so they are skipped; the one just bought never is
export function unpaidPurchases(params: {
  transactions: readonly StoreTransaction[];
  paid: Record<string, number>;
  purchasesFrom: number | null;
  justBought?: string;
}): UnpaidPurchase[] {
  const { transactions, paid, purchasesFrom, justBought } = params;
  const at = (t: StoreTransaction) => Date.parse(t.purchaseDate);
  const newest = transactions
    .filter(t => t.productIdentifier === justBought)
    .reduce<StoreTransaction | null>((best, t) => (!best || at(t) > at(best) ? t : best), null);

  const unpaid = new Map<string, UnpaidPurchase>();
  for (const t of transactions) {
    const pack = obolPackForProduct(t.productIdentifier);
    if (!pack || t.transactionIdentifier in paid) continue;
    const sinceInstall = purchasesFrom !== null && at(t) >= purchasesFrom;
    if (sinceInstall || t === newest) unpaid.set(t.transactionIdentifier, { id: t.transactionIdentifier, pack });
  }
  return [...unpaid.values()];
}
