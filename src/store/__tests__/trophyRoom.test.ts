import { useHideoutStore } from '../hideoutStore';
import { useHistoryStore } from '../historyStore';
import { HeistRecord } from '../../types/history';
import { LocationId } from '../../types/location';
import { releaseFullGame, restoreRelease } from '../../constants/release';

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

  describe("the Collector's Mark", () => {
    const win = (locationId: LocationId) => ({ locationId, won: true, totalGold: 800 }) as HeistRecord;

    beforeEach(() => {
      restoreRelease();
      resetStore(100_000, [win('bank'), win('jewelry'), win('casino')]);
    });

    test('is given and dealt when the last released piece goes on the shelf', () => {
      useHideoutStore.getState().buyCardBack('pinstripe');
      useHideoutStore.getState().buyTrophy('bank');
      useHideoutStore.getState().buyTrophy('jewelry');
      expect(useHideoutStore.getState().cardBacks).toEqual(['pinstripe']);
      useHideoutStore.getState().buyTrophy('casino');
      expect(useHideoutStore.getState().cardBacks).toEqual(['pinstripe', 'collectors-mark']);
      expect(useHideoutStore.getState().cardBack).toBe('collectors-mark');
      expect(useHistoryStore.getState().spentGold).toBe(2_000 + 2_000 + 5_000 + 12_000);
    });

    test('a shelf filled earlier is paid once on claim', () => {
      useHideoutStore.setState({ trophies: ['bank', 'jewelry', 'casino'] });
      expect(useHideoutStore.getState().claimShelfReward()).toBe(true);
      expect(useHideoutStore.getState().claimShelfReward()).toBe(false);
      expect(useHideoutStore.getState().cardBacks).toEqual(['collectors-mark']);
    });

    test('is never given for a partial shelf, and never sold', () => {
      useHideoutStore.setState({ trophies: ['bank', 'jewelry'] });
      expect(useHideoutStore.getState().claimShelfReward()).toBe(false);
      expect(useHideoutStore.getState().buyCardBack('collectors-mark')).toBe(false);
      useHideoutStore.getState().selectCardBack('collectors-mark');
      expect(useHideoutStore.getState().cardBack).toBe('classic');
      expect(useHistoryStore.getState().spentGold).toBe(0);
    });

    test('is kept when a later release adds a location to the shelf', () => {
      useHideoutStore.setState({ trophies: ['bank', 'jewelry', 'casino'] });
      useHideoutStore.getState().claimShelfReward();
      releaseFullGame();
      useHideoutStore.getState().selectCardBack('classic');
      useHideoutStore.getState().selectCardBack('collectors-mark');
      expect(useHideoutStore.getState().cardBack).toBe('collectors-mark');
    });
  });

  test('reset clears cosmetics', () => {
    useHideoutStore.getState().buyCardBack('pinstripe');
    useHideoutStore.getState().buyTrophy('bank');
    useHideoutStore.getState().resetHideout();
    const state = useHideoutStore.getState();
    expect([state.trophies, state.cardBacks, state.cardBack]).toEqual([[], [], 'classic']);
  });
});
