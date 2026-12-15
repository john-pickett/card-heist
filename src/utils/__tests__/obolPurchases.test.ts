import { OBOL_PACKS } from '../../data/obolPacks';
import { useObolStore } from '../../store/obolStore';
import { unpaidPurchases } from '../obolPurchases';

const [small, , large] = OBOL_PACKS;
const tx = (id: string, productIdentifier: string, at: number) => ({
  transactionIdentifier: id,
  productIdentifier,
  purchaseDate: new Date(at).toISOString(),
});
const ids = (params: Partial<Parameters<typeof unpaidPurchases>[0]>) =>
  unpaidPurchases({ transactions: [], paid: {}, purchasesFrom: 1000, ...params }).map(p => p.id);

describe('unpaidPurchases', () => {
  test('the same pack bought twice pays twice; a paid transaction never pays again', () => {
    const transactions = [tx('a', small.productId, 2000), tx('b', small.productId, 3000)];
    expect(ids({ transactions })).toEqual(['a', 'b']);
    expect(ids({ transactions, paid: { a: 3 } })).toEqual(['b']);
  });

  test('purchases from before this install are left to the cloud save', () => {
    const transactions = [tx('old', large.productId, 500)];
    expect(ids({ transactions })).toEqual([]);
    expect(ids({ transactions, purchasesFrom: null })).toEqual([]);
  });

  test('the pack just bought pays even if its date looks old, and only the newest one', () => {
    const transactions = [tx('older', small.productId, 400), tx('new', small.productId, 900)];
    expect(ids({ transactions, justBought: small.productId })).toEqual(['new']);
    expect(ids({ transactions, justBought: small.productId, paid: { new: 3 } })).toEqual([]);
  });

  test('products this version does not know are ignored', () => {
    expect(ids({ transactions: [tx('x', 'cardheist.something_else', 2000)] })).toEqual([]);
  });
});

describe('payPurchase', () => {
  beforeEach(() => useObolStore.setState({ balance: 1, earnedTotal: 1, purchasedTotal: 0, spentTotal: 0, transactions: {}, purchasesFrom: null }));

  test('pays a transaction once and keeps it apart from earned Obols', () => {
    const { payPurchase } = useObolStore.getState();
    expect(payPurchase('a', 10)).toBe(true);
    expect(payPurchase('a', 10)).toBe(false);
    expect(useObolStore.getState()).toMatchObject({ balance: 11, earnedTotal: 1, purchasedTotal: 10, transactions: { a: 10 } });
  });

  test('a reset never lets an old transaction pay again', () => {
    useObolStore.getState().payPurchase('a', 10);
    useObolStore.getState().resetObols();
    expect(useObolStore.getState().payPurchase('a', 10)).toBe(false);
    expect(useObolStore.getState().balance).toBe(0);
  });

  test('purchase history starts once', () => {
    useObolStore.getState().startPurchaseHistory(5);
    useObolStore.getState().startPurchaseHistory(9);
    expect(useObolStore.getState().purchasesFrom).toBe(5);
  });
});
