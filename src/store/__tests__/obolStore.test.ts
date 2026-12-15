jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { useObolStore } from '../obolStore';

function resetStore(overrides = {}) {
  useObolStore.setState({ balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0, transactions: {}, ...overrides });
}

describe('obolStore', () => {
  beforeEach(() => resetStore());

  test('earned grants count toward earnedTotal', () => {
    useObolStore.getState().grantObols(2, 'notoriety');
    useObolStore.getState().grantObols(1, 'story');
    expect(useObolStore.getState()).toMatchObject({ balance: 3, earnedTotal: 3, purchasedTotal: 0 });
  });

  test('purchases are tracked apart from earnings', () => {
    useObolStore.getState().payPurchase('tx1', 10);
    expect(useObolStore.getState()).toMatchObject({ balance: 10, earnedTotal: 0, purchasedTotal: 10 });
  });

  test('ignores zero, negative and fractional grants', () => {
    useObolStore.getState().grantObols(0, 'story');
    useObolStore.getState().grantObols(-3, 'story');
    useObolStore.getState().grantObols(1.5, 'story');
    expect(useObolStore.getState().balance).toBe(0);
  });

  test('spend succeeds when affordable', () => {
    resetStore({ balance: 5 });
    expect(useObolStore.getState().spendObols(5)).toBe(true);
    expect(useObolStore.getState()).toMatchObject({ balance: 0, spentTotal: 5 });
  });

  test('spend fails without changing state when short', () => {
    resetStore({ balance: 4 });
    expect(useObolStore.getState().spendObols(5)).toBe(false);
    expect(useObolStore.getState()).toMatchObject({ balance: 4, spentTotal: 0 });
  });

  test('spend rejects non-positive amounts', () => {
    resetStore({ balance: 4 });
    expect(useObolStore.getState().spendObols(0)).toBe(false);
    expect(useObolStore.getState().spendObols(-1)).toBe(false);
    expect(useObolStore.getState().balance).toBe(4);
  });

  test('resetObols clears everything', () => {
    resetStore({ balance: 4, earnedTotal: 3, purchasedTotal: 1, spentTotal: 2 });
    useObolStore.getState().resetObols();
    expect(useObolStore.getState()).toMatchObject({ balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0 });
  });
});
