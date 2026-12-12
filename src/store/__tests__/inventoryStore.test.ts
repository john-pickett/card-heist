jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { keepPerks, useInventoryStore } from '../inventoryStore';

describe('inventoryStore', () => {
  beforeEach(() => {
    useInventoryStore.setState({ items: [] });
  });

  test('addItem appends a new inventory entry', () => {
    useInventoryStore.getState().addItem('inside-tip');
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'inside-tip', quantity: 1 }]);
  });

  test('addItem increments quantity when the item already exists', () => {
    useInventoryStore.setState({ items: [{ itemId: 'inside-tip', quantity: 2 }] });
    useInventoryStore.getState().addItem('inside-tip', 3);
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'inside-tip', quantity: 5 }]);
  });

  test('addItem ignores non-positive quantities', () => {
    useInventoryStore.getState().addItem('inside-tip', 0);
    useInventoryStore.getState().addItem('inside-tip', -2);
    expect(useInventoryStore.getState().items).toEqual([]);
  });

  test('removeItem decrements quantity by 1', () => {
    useInventoryStore.setState({ items: [{ itemId: 'false-alarm', quantity: 3 }] });
    useInventoryStore.getState().removeItem('false-alarm');
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'false-alarm', quantity: 2 }]);
  });

  test('removeItem removes the entry when quantity reaches 0', () => {
    useInventoryStore.setState({ items: [{ itemId: 'false-alarm', quantity: 1 }] });
    useInventoryStore.getState().removeItem('false-alarm');
    expect(useInventoryStore.getState().items).toEqual([]);
  });

  test('removeItem does nothing for an unknown item', () => {
    useInventoryStore.setState({ items: [{ itemId: 'false-alarm', quantity: 1 }] });
    useInventoryStore.getState().removeItem('unknown-item');
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'false-alarm', quantity: 1 }]);
  });

  test('removeItem ignores non-positive quantity values', () => {
    useInventoryStore.setState({ items: [{ itemId: 'false-alarm', quantity: 2 }] });
    useInventoryStore.getState().removeItem('false-alarm', 0);
    useInventoryStore.getState().removeItem('false-alarm', -1);
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'false-alarm', quantity: 2 }]);
  });

  test('clearInventory removes all items', () => {
    useInventoryStore.setState({ items: [{ itemId: 'false-alarm', quantity: 1 }] });
    useInventoryStore.getState().clearInventory();
    expect(useInventoryStore.getState().items).toEqual([]);
  });

  test('keepPerks drops legacy tools and job items without a refund', () => {
    const saved = [
      { itemId: 'fuzzy-math', quantity: 2 },
      { itemId: 'inside-switch', quantity: 3 },
      { itemId: 'offshore-account', quantity: 1 },
      { itemId: 'fixers-call', quantity: 1 },
      { itemId: 'penlight', quantity: 1 },
    ];
    expect(keepPerks(saved)).toEqual([{ itemId: 'fuzzy-math', quantity: 2 }, { itemId: 'penlight', quantity: 1 }]);
  });

  test('an old save migrates to perks only', async () => {
    const options = useInventoryStore.persist.getOptions();
    expect(options.version).toBe(1);
    const migrated = await options.migrate!({ items: [{ itemId: 'false-alarm', quantity: 1 }, { itemId: 'nitro', quantity: 1 }] }, 0);
    expect((migrated as { items: unknown }).items).toEqual([{ itemId: 'nitro', quantity: 1 }]);
    expect(await options.migrate!(undefined, 0)).toEqual({ items: [] });
  });
});
