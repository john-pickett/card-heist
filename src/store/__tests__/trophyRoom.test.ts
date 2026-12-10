import { useHideoutStore } from '../hideoutStore';
import { useHistoryStore } from '../historyStore';
import { HeistRecord } from '../../types/history';

const bankWin = { locationId: 'bank', won: true, totalGold: 800 } as HeistRecord;

function resetStore(gold = 100_000, records: HeistRecord[] = [bankWin]) {
  useHideoutStore.setState({ roomTiers: {}, ownedGear: [], lastDrop: null, trophies: [], cardBacks: [], cardBack: 'classic' });
  useHistoryStore.setState({ lifetimeGold: gold, spentGold: 0, records });
}

describe('Trophy Room', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetStore();
  });

  test('buys a display piece after a win there', () => {
    expect(useHideoutStore.getState().buyTrophy('bank')).toBe(true);
    expect(useHideoutStore.getState().trophies).toEqual(['bank']);
    expect(useHistoryStore.getState().spentGold).toBe(2_000);
  });

  test('refuses a piece for a location never won, already owned, or unaffordable', () => {
    expect(useHideoutStore.getState().buyTrophy('jewelry')).toBe(false);
    useHideoutStore.getState().buyTrophy('bank');
    expect(useHideoutStore.getState().buyTrophy('bank')).toBe(false);
    expect(useHistoryStore.getState().spentGold).toBe(2_000);
    resetStore(1_999);
    expect(useHideoutStore.getState().buyTrophy('bank')).toBe(false);
  });

  test('buying a card back charges it and deals with it', () => {
    expect(useHideoutStore.getState().buyCardBack('gilded')).toBe(true);
    expect(useHideoutStore.getState().cardBacks).toEqual(['gilded']);
    expect(useHideoutStore.getState().cardBack).toBe('gilded');
    expect(useHistoryStore.getState().spentGold).toBe(18_000);
    expect(useHideoutStore.getState().buyCardBack('gilded')).toBe(false);
    expect(useHideoutStore.getState().buyCardBack('classic')).toBe(false);
  });

  test('refuses a card back when short of gold', () => {
    resetStore(24_999);
    expect(useHideoutStore.getState().buyCardBack('black-velvet')).toBe(false);
    expect(useHideoutStore.getState().cardBack).toBe('classic');
  });

  test('selects only owned backs', () => {
    useHideoutStore.getState().selectCardBack('pinstripe');
    expect(useHideoutStore.getState().cardBack).toBe('classic');
    useHideoutStore.getState().buyCardBack('pinstripe');
    useHideoutStore.getState().selectCardBack('classic');
    expect(useHideoutStore.getState().cardBack).toBe('classic');
    useHideoutStore.getState().selectCardBack('pinstripe');
    expect(useHideoutStore.getState().cardBack).toBe('pinstripe');
  });

  test('reset clears cosmetics', () => {
    useHideoutStore.getState().buyCardBack('pinstripe');
    useHideoutStore.getState().buyTrophy('bank');
    useHideoutStore.getState().resetHideout();
    const state = useHideoutStore.getState();
    expect([state.trophies, state.cardBacks, state.cardBack]).toEqual([[], [], 'classic']);
  });
});
