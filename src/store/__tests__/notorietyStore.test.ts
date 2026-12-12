jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { HeistRecord } from '../../types/history';
import { CALLING_CARD_OBOLS, computeHeistNotoriety, levelForXp, OBOLS_PER_LEVEL, RETURNING_PLAYER_LEVEL, xpForLevel } from '../../utils/notoriety';
import { useNotorietyStore } from '../notorietyStore';
import { useObolStore } from '../obolStore';
import { restoreRelease } from '../../constants/release';

function resetStore(overrides = {}) {
  useNotorietyStore.setState({ xp: 0, rewardedLevel: 1, backfilled: false, ladderReworked: false, returningPlayer: false, callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [], ...overrides });
  useObolStore.setState({ balance: 0, earnedTotal: 0, purchasedTotal: 0, spentTotal: 0 });
}

function record(won: boolean, exactHits = 0): HeistRecord {
  return {
    id: 'r',
    date: '2026-01-01T00:00:00.000Z',
    locationId: 'bank',
    variants: { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' },
    won,
    totalGold: 100,
    act1: { variant: 'sneak-in', elapsedMs: 50_000, timedOut: false, baseBonus: 0, timingBonus: 0, bonusCutApplied: false, ticoApplied: false, totalMoves: 1 },
    act2: { variant: 'crack-the-vaults', score: 0, exactHits, busts: 0, aceOnes: 0, aceElevens: 0, allInActive: false, offshoreAccountActive: false, fuzzyMathActive: false, deadlockActive: false, bishopApplied: false },
    act3: { variant: 'escape', won, playerMelds: 0, playerSets: 0, playerRuns: 0, playerCardsDrawn: 0, policeMelds: 0, policeCardsDrawn: 0, turnsPlayed: 0 },
    durationMs: 1,
  };
}

describe('notorietyStore', () => {
  beforeEach(() => resetStore());

  test('awardXp without a level-up grants nothing', () => {
    const reward = useNotorietyStore.getState().awardXp(50);
    expect(reward.obols).toBe(0);
    expect(useNotorietyStore.getState().xp).toBe(50);
    expect(useObolStore.getState().balance).toBe(0);
  });

  test('awardXp pays Obols for each level crossed', () => {
    const reward = useNotorietyStore.getState().awardXp(xpForLevel(5));
    expect(reward).toEqual({ fromLevel: 1, toLevel: 5, obols: 5, unlockedLocationIds: ['jewelry'] });
    expect(useNotorietyStore.getState().rewardedLevel).toBe(5);
    expect(useObolStore.getState()).toMatchObject({ balance: 5, earnedTotal: 5 });
  });

  test('a level already rewarded is never paid twice', () => {
    resetStore({ xp: 0, rewardedLevel: 6 });
    const reward = useNotorietyStore.getState().awardXp(xpForLevel(7));
    expect(reward.fromLevel).toBe(6);
    expect(reward.obols).toBe(1);
    expect(useObolStore.getState().balance).toBe(1);
  });

  test('negative awards are ignored', () => {
    resetStore({ xp: 200 });
    useNotorietyStore.getState().awardXp(-500);
    expect(useNotorietyStore.getState().xp).toBe(200);
  });

  test('backfill puts a player with past heists at level 2, however many they pulled', () => {
    const records = Array.from({ length: 200 }, (_, i) => record(true, i % 3));
    expect(records.reduce((s, r) => s + computeHeistNotoriety(r).total, 0)).toBeGreaterThan(xpForLevel(10));
    useNotorietyStore.getState().backfillFromHistory(records);
    useNotorietyStore.getState().backfillFromHistory(records);
    expect(useNotorietyStore.getState()).toMatchObject({
      xp: xpForLevel(RETURNING_PLAYER_LEVEL),
      rewardedLevel: RETURNING_PLAYER_LEVEL,
      backfilled: true,
      returningPlayer: true,
    });
    expect(levelForXp(useNotorietyStore.getState().xp)).toBe(2);
    expect(useObolStore.getState().balance).toBe(OBOLS_PER_LEVEL);
  });

  test('backfill lifts a single past heist to level 2', () => {
    useNotorietyStore.getState().backfillFromHistory([record(false)]);
    expect(levelForXp(useNotorietyStore.getState().xp)).toBe(2);
    expect(useNotorietyStore.getState().returningPlayer).toBe(true);
  });

  test('backfill with no history leaves a new player at level 1', () => {
    useNotorietyStore.getState().backfillFromHistory([]);
    expect(useNotorietyStore.getState()).toMatchObject({ xp: 0, rewardedLevel: 1, backfilled: true, returningPlayer: false });
    expect(useObolStore.getState().balance).toBe(0);
  });

  test('calling card grants its Obol once', () => {
    useNotorietyStore.getState().claimCallingCard();
    useNotorietyStore.getState().claimCallingCard();
    expect(useNotorietyStore.getState().callingCardSeen).toBe(true);
    expect(useObolStore.getState()).toMatchObject({ balance: CALLING_CARD_OBOLS, earnedTotal: CALLING_CARD_OBOLS });
  });

  test('resetNotoriety starts fresh and skips backfill', () => {
    resetStore({ xp: 5000, rewardedLevel: 7, callingCardSeen: true });
    useNotorietyStore.getState().resetNotoriety();
    expect(useNotorietyStore.getState()).toMatchObject({ xp: 0, rewardedLevel: 1, backfilled: true, callingCardSeen: false, lastPageSeen: false, locationIntrosSeen: [] });
  });

  test('location intros are marked once', () => {
    useNotorietyStore.getState().markLocationIntroSeen('jewelry');
    useNotorietyStore.getState().markLocationIntroSeen('jewelry');
    useNotorietyStore.getState().markLocationIntroSeen('casino');
    expect(useNotorietyStore.getState().locationIntrosSeen).toEqual(['jewelry', 'casino']);
  });

  test('The Last Page is marked seen once and cleared by a reset', () => {
    useNotorietyStore.getState().markLastPageSeen();
    expect(useNotorietyStore.getState().lastPageSeen).toBe(true);
    useNotorietyStore.getState().resetNotoriety();
    expect(useNotorietyStore.getState().lastPageSeen).toBe(false);
  });
});

describe('applyLadderRework', () => {
  beforeEach(() => {
    restoreRelease();
    resetStore();
  });

  test('a save at level 4 that had the Jewelers open is lifted to level 5 and paid for it', () => {
    resetStore({ xp: xpForLevel(4), rewardedLevel: 4 });
    useNotorietyStore.getState().applyLadderRework();
    expect(levelForXp(useNotorietyStore.getState().xp)).toBe(5);
    expect(useObolStore.getState().balance).toBe(2);
    expect(useNotorietyStore.getState().ladderReworked).toBe(true);
  });

  test('runs once per save', () => {
    resetStore({ xp: xpForLevel(4), rewardedLevel: 4, ladderReworked: true });
    useNotorietyStore.getState().applyLadderRework();
    expect(levelForXp(useNotorietyStore.getState().xp)).toBe(4);
  });

  test('a save below the old Jewelers level is left alone', () => {
    resetStore({ xp: xpForLevel(3), rewardedLevel: 3 });
    useNotorietyStore.getState().applyLadderRework();
    expect(levelForXp(useNotorietyStore.getState().xp)).toBe(3);
    expect(useObolStore.getState().balance).toBe(0);
  });
});
