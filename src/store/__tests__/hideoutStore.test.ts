import { useHideoutStore } from '../hideoutStore';
import { useHistoryStore } from '../historyStore';
import { useInventoryStore } from '../inventoryStore';

function resetStore(gold = 100_000) {
  useHideoutStore.setState({ roomTiers: {}, lastDrop: null });
  useHistoryStore.setState({ lifetimeGold: gold, spentGold: 0 });
  useInventoryStore.setState({ items: [] });
}

describe('hideoutStore', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetStore();
  });

  test('buys the next tier and charges its price', () => {
    expect(useHideoutStore.getState().buyRoomTier('workshop', 3)).toBe(true);
    expect(useHideoutStore.getState().roomTiers.workshop).toBe(1);
    expect(useHistoryStore.getState().spentGold).toBe(5_000);
    useHideoutStore.getState().buyRoomTier('workshop', 3);
    expect(useHideoutStore.getState().roomTiers.workshop).toBe(2);
    expect(useHistoryStore.getState().spentGold).toBe(20_000);
  });

  test('refuses a room below its Notoriety level', () => {
    expect(useHideoutStore.getState().buyRoomTier('bunk-room', 5)).toBe(false);
    expect(useHistoryStore.getState().spentGold).toBe(0);
  });

  test('refuses when short of gold', () => {
    resetStore(4_999);
    expect(useHideoutStore.getState().buyRoomTier('workshop', 3)).toBe(false);
    expect(useHideoutStore.getState().roomTiers.workshop).toBeUndefined();
  });

  test('refuses once the room is finished', () => {
    useHideoutStore.setState({ roomTiers: { workshop: 3 } });
    expect(useHideoutStore.getState().buyRoomTier('workshop', 20)).toBe(false);
    expect(useHistoryStore.getState().spentGold).toBe(0);
  });

  test('afterHeist adds the Workshop drop to the inventory and remembers it', () => {
    useHideoutStore.setState({ roomTiers: { workshop: 3 } });
    const drop = useHideoutStore.getState().afterHeist({ notorietyLevel: 10, won: true, usedItems: { 'smoke-bomb': 1 }, random: () => 0 });
    expect(drop.supplied).not.toBeNull();
    expect(drop.salvaged).toEqual(['smoke-bomb']);
    const total = useInventoryStore.getState().items.reduce((n, e) => n + e.quantity, 0);
    expect(total).toBe(2);
    expect(useHideoutStore.getState().lastDrop).toEqual(drop);
  });

  test('applyDrop adds a rolled drop and an empty one clears the last', () => {
    useHideoutStore.getState().applyDrop({ supplied: 'smoke-bomb', salvaged: ['smoke-bomb'] });
    expect(useInventoryStore.getState().items).toEqual([{ itemId: 'smoke-bomb', quantity: 2 }]);
    expect(useHideoutStore.getState().lastDrop).toEqual({ supplied: 'smoke-bomb', salvaged: ['smoke-bomb'] });
    useHideoutStore.getState().applyDrop({ supplied: null, salvaged: [] });
    expect(useHideoutStore.getState().lastDrop).toBeNull();
  });

  test('afterHeist without a Workshop does nothing', () => {
    const drop = useHideoutStore.getState().afterHeist({ notorietyLevel: 10, won: true, usedItems: { 'smoke-bomb': 1 } });
    expect(drop).toEqual({ supplied: null, salvaged: [] });
    expect(useInventoryStore.getState().items).toEqual([]);
    expect(useHideoutStore.getState().lastDrop).toBeNull();
  });
});
