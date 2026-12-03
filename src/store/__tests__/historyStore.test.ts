jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

import { HeistRecord } from '../../types/history';
import { computeStats, HISTORY_PERSIST_VERSION, migrateHistoryState, useHistoryStore } from '../historyStore';

function makeRecord(overrides: Partial<HeistRecord> = {}): HeistRecord {
  return {
    id: 'r1',
    date: '2026-01-01T00:00:00.000Z',
    locationId: 'bank',
    variants: { act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' },
    won: true,
    totalGold: 100,
    act1: {
      variant: 'sneak-in',
      elapsedMs: 14000,
      timedOut: false,
      baseBonus: 50,
      timingBonus: 50,
      bonusCutApplied: false,
      ticoApplied: false,
      totalMoves: 10,
    },
    act2: {
      variant: 'crack-the-vaults',
      score: 30,
      exactHits: 1,
      busts: 0,
      aceOnes: 1,
      aceElevens: 0,
      allInActive: false,
      offshoreAccountActive: false,
      fuzzyMathActive: false,
      deadlockActive: false,
      bishopApplied: false,
    },
    act3: {
      variant: 'escape',
      won: true,
      playerMelds: 3,
      playerSets: 1,
      playerRuns: 2,
      playerCardsDrawn: 6,
      policeMelds: 1,
      policeCardsDrawn: 3,
      turnsPlayed: 8,
    },
    durationMs: 60000,
    ...overrides,
  };
}

describe('historyStore', () => {
  beforeEach(() => {
    useHistoryStore.setState({ records: [], lifetimeGold: 0 });
  });

  test('recordHeist appends records and accumulates lifetimeGold', () => {
    const r1 = makeRecord({ id: 'a', totalGold: 120 });
    const r2 = makeRecord({ id: 'b', totalGold: 80, won: false });

    useHistoryStore.getState().recordHeist(r1);
    useHistoryStore.getState().recordHeist(r2);
    const state = useHistoryStore.getState();

    expect(state.records.map(r => r.id)).toEqual(['a', 'b']);
    expect(state.lifetimeGold).toBe(200);
  });

  test('clearHistory resets both records and lifetimeGold', () => {
    useHistoryStore.setState({
      records: [makeRecord({ id: 'existing' })],
      lifetimeGold: 999,
    });

    useHistoryStore.getState().clearHistory();
    const state = useHistoryStore.getState();

    expect(state.records).toEqual([]);
    expect(state.lifetimeGold).toBe(0);
  });
});

describe('computeStats', () => {
  test('returns zeroed/null-friendly stats for empty record list', () => {
    const stats = computeStats([]);

    expect(stats.overall.totalHeists).toBe(0);
    expect(stats.overall.winRate).toBe(0);
    expect(stats.overall.firstDate).toBeNull();
    expect(stats.overall.lastDate).toBeNull();
    expect(stats.overall.lowestWinGold).toBeNull();

    expect(stats.act1.bestMs).toBeNull();
    expect(stats.act1.avgMs).toBeNull();
    expect(stats.act2.highestScore).toBeNull();
    expect(stats.act2.avgScore).toBeNull();

    expect(stats.act3.plays).toBe(0);
    expect(stats.act3.avgTurns).toBeNull();
    expect(stats.act3.mostMelds).toBe(0);
  });

  test('computes overall streaks, win/loss values, and date bounds', () => {
    const records: HeistRecord[] = [
      makeRecord({ id: '1', date: '2026-01-01T00:00:00.000Z', won: true, totalGold: 50 }),
      makeRecord({ id: '2', date: '2026-01-02T00:00:00.000Z', won: true, totalGold: 75 }),
      makeRecord({ id: '3', date: '2026-01-03T00:00:00.000Z', won: false, totalGold: 0 }),
      makeRecord({ id: '4', date: '2026-01-04T00:00:00.000Z', won: true, totalGold: 120 }),
      makeRecord({ id: '5', date: '2026-01-05T00:00:00.000Z', won: true, totalGold: 90 }),
    ];

    const stats = computeStats(records);

    expect(stats.overall.totalHeists).toBe(5);
    expect(stats.overall.wins).toBe(4);
    expect(stats.overall.losses).toBe(1);
    expect(stats.overall.winRate).toBe(0.8);
    expect(stats.overall.highestGold).toBe(120);
    expect(stats.overall.lowestWinGold).toBe(50);
    expect(stats.overall.totalGold).toBe(335);
    expect(stats.overall.bestStreak).toBe(2);
    expect(stats.overall.currentStreak).toBe(2);
    expect(stats.overall.firstDate).toBe('2026-01-01T00:00:00.000Z');
    expect(stats.overall.lastDate).toBe('2026-01-05T00:00:00.000Z');
  });

  test('computes act1 timing tiers and timeout counters at boundaries', () => {
    const records: HeistRecord[] = [
      makeRecord({ id: 'e', act1: { variant: 'sneak-in', elapsedMs: 15000, timedOut: false, baseBonus: 50, timingBonus: 50, bonusCutApplied: false, ticoApplied: false, totalMoves: 1 } }),
      makeRecord({ id: 's', act1: { variant: 'sneak-in', elapsedMs: 30000, timedOut: false, baseBonus: 40, timingBonus: 40, bonusCutApplied: false, ticoApplied: false, totalMoves: 2 } }),
      makeRecord({ id: 'g', act1: { variant: 'sneak-in', elapsedMs: 60000, timedOut: false, baseBonus: 25, timingBonus: 25, bonusCutApplied: false, ticoApplied: false, totalMoves: 3 } }),
      makeRecord({ id: 'so', act1: { variant: 'sneak-in', elapsedMs: 90000, timedOut: false, baseBonus: 15, timingBonus: 15, bonusCutApplied: false, ticoApplied: false, totalMoves: 4 } }),
      makeRecord({ id: 'nb', act1: { variant: 'sneak-in', elapsedMs: 90001, timedOut: false, baseBonus: 10, timingBonus: 10, bonusCutApplied: false, ticoApplied: false, totalMoves: 5 } }),
      makeRecord({ id: 'to', act1: { variant: 'sneak-in', elapsedMs: null, timedOut: true, baseBonus: 0, timingBonus: 0, bonusCutApplied: false, ticoApplied: false, totalMoves: 6 } }),
    ];

    const stats = computeStats(records);

    expect(stats.act1.tierExcellent).toBe(1);
    expect(stats.act1.tierSuperb).toBe(1);
    expect(stats.act1.tierGreat).toBe(1);
    expect(stats.act1.tierSolid).toBe(1);
    expect(stats.act1.tierNotBad).toBe(1);
    expect(stats.act1.tierTimeout).toBe(1);
    expect(stats.act1.totalTimeouts).toBe(1);
    expect(stats.act1.totalMoves).toBe(21);
    expect(stats.act1.bestMs).toBe(15000);
    expect(stats.act1.worstMs).toBe(90001);
    expect(stats.act1.avgMs).toBeCloseTo((15000 + 30000 + 60000 + 90000 + 90001) / 5);
  });

  test('computes act2 and act3 aggregates while ignoring null act3 records', () => {
    const records: HeistRecord[] = [
      makeRecord({
        id: 'a',
        act2: { variant: 'crack-the-vaults', score: 20, exactHits: 1, busts: 0, aceOnes: 0, aceElevens: 1, allInActive: false, offshoreAccountActive: false, fuzzyMathActive: false, deadlockActive: false, bishopApplied: false },
        act3: { variant: 'escape', won: true, playerMelds: 2, playerSets: 1, playerRuns: 1, playerCardsDrawn: 5, policeMelds: 0, policeCardsDrawn: 2, turnsPlayed: 7 },
      }),
      makeRecord({
        id: 'b',
        act2: { variant: 'crack-the-vaults', score: 40, exactHits: 0, busts: 2, aceOnes: 2, aceElevens: 0, allInActive: false, offshoreAccountActive: false, fuzzyMathActive: false, deadlockActive: false, bishopApplied: false },
        act3: { variant: 'escape', won: false, playerMelds: 4, playerSets: 2, playerRuns: 2, playerCardsDrawn: 9, policeMelds: 2, policeCardsDrawn: 4, turnsPlayed: 10 },
      }),
      makeRecord({
        id: 'c',
        act2: { variant: 'crack-the-vaults', score: 10, exactHits: 3, busts: 1, aceOnes: 1, aceElevens: 1, allInActive: false, offshoreAccountActive: false, fuzzyMathActive: false, deadlockActive: false, bishopApplied: false },
        act3: null,
      }),
    ];

    const stats = computeStats(records);

    expect(stats.act2.highestScore).toBe(40);
    expect(stats.act2.lowestScore).toBe(10);
    expect(stats.act2.avgScore).toBeCloseTo((20 + 40 + 10) / 3);
    expect(stats.act2.totalExactHits).toBe(4);
    expect(stats.act2.totalBusts).toBe(3);
    expect(stats.act2.totalAceOnes).toBe(3);
    expect(stats.act2.totalAceElevens).toBe(2);

    expect(stats.act3.plays).toBe(2);
    expect(stats.act3.wins).toBe(1);
    expect(stats.act3.winRate).toBe(0.5);
    expect(stats.act3.totalPlayerMelds).toBe(6);
    expect(stats.act3.totalPlayerSets).toBe(3);
    expect(stats.act3.totalPlayerRuns).toBe(3);
    expect(stats.act3.totalPlayerCardsDrawn).toBe(14);
    expect(stats.act3.totalPoliceMelds).toBe(2);
    expect(stats.act3.totalPoliceCardsDrawn).toBe(6);
    expect(stats.act3.totalTurns).toBe(17);
    expect(stats.act3.avgTurns).toBe(8.5);
    expect(stats.act3.mostMelds).toBe(4);
    expect(stats.act3.mostCardsDrawn).toBe(9);
  });
  test('refundGold gives back spent gold without going below zero', () => {
    useHistoryStore.setState({ spentGold: 500 });
    useHistoryStore.getState().refundGold(300);
    expect(useHistoryStore.getState().spentGold).toBe(200);
    useHistoryStore.getState().refundGold(1000);
    expect(useHistoryStore.getState().spentGold).toBe(0);
    useHistoryStore.getState().refundGold(-50);
    expect(useHistoryStore.getState().spentGold).toBe(0);
  });

  describe('migrateHistoryState', () => {
    function legacyRecord(withAct3: boolean) {
      const { locationId: _l, variants: _v, act1, act2, act3, ...rest } = makeRecord();
      const strip = <T extends { variant: string }>({ variant: _x, ...r }: T) => r;
      return { ...rest, act1: strip(act1), act2: strip(act2), act3: withAct3 && act3 ? strip(act3) : null };
    }

    test('tags v0 records as Bank heists with bank variants', () => {
      const migrated = migrateHistoryState(
        { records: [legacyRecord(true), legacyRecord(false)], lifetimeGold: 500, spentGold: 0, unlockedPremiumTiers: [] },
        0,
      ) as { records: HeistRecord[]; lifetimeGold: number };

      expect(migrated.lifetimeGold).toBe(500);
      expect(migrated.records).toHaveLength(2);
      for (const r of migrated.records) {
        expect(r.locationId).toBe('bank');
        expect(r.variants).toEqual({ act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' });
        expect(r.act1.variant).toBe('sneak-in');
        expect(r.act2.variant).toBe('crack-the-vaults');
      }
      expect(migrated.records[0].act3?.variant).toBe('escape');
      expect(migrated.records[1].act3).toBeNull();
    });

    test('migrated records still feed computeStats', () => {
      const migrated = migrateHistoryState({ records: [legacyRecord(true)] }, 0) as { records: HeistRecord[] };
      const stats = computeStats(migrated.records);
      expect(stats.act1.bestMs).toBe(14000);
      expect(stats.act2.highestScore).toBe(30);
      expect(stats.act3.plays).toBe(1);
    });

    test('leaves current-version state untouched', () => {
      const state = { records: [makeRecord()] };
      expect(migrateHistoryState(state, HISTORY_PERSIST_VERSION)).toBe(state);
    });

    test('handles missing records array', () => {
      expect(migrateHistoryState({ lifetimeGold: 10 }, 0)).toEqual({ lifetimeGold: 10, records: [] });
    });
  });
});
