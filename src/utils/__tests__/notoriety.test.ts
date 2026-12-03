import { HeistRecord } from '../../types/history';
import {
  CAUGHT_XP_RATE,
  CLEAN_ESCAPE_XP,
  computeHeistNotoriety,
  FAST_BREAK_IN_XP,
  levelForXp,
  levelProgress,
  locationsUnlockedAt,
  NotorietyInput,
  OBOLS_PER_LEVEL,
  OBOLS_PER_UNLOCK_LEVEL,
  PERFECT_HIT_XP,
  previewNotorietyGain,
  rankTitle,
  rewardsForLevels,
  xpForLevel,
} from '../notoriety';

function heist(overrides: Partial<NotorietyInput> = {}): NotorietyInput {
  return {
    locationId: 'bank',
    won: true,
    act1: {
      variant: 'sneak-in',
      elapsedMs: 45_000,
      timedOut: false,
      baseBonus: 250,
      timingBonus: 250,
      bonusCutApplied: false,
      ticoApplied: false,
      totalMoves: 10,
    },
    act2: {
      variant: 'crack-the-vaults',
      score: 300,
      exactHits: 0,
      busts: 1,
      aceOnes: 0,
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
      policeMelds: 0,
      policeCardsDrawn: 0,
      turnsPlayed: 6,
      alertMoves: 1,
    },
    ...overrides,
  } as HeistRecord;
}

describe('computeHeistNotoriety', () => {
  test('a plain Bank escape earns the base only', () => {
    expect(computeHeistNotoriety(heist())).toEqual({ base: 100, fastBreakIn: 0, perfectHits: 0, cleanEscape: 0, total: 100 });
  });

  test('getting caught keeps 40% of the base', () => {
    const r = computeHeistNotoriety(heist({ won: false }));
    expect(r.base).toBe(Math.round(100 * CAUGHT_XP_RATE));
  });

  test('bigger locations pay more base XP', () => {
    expect(computeHeistNotoriety(heist({ locationId: 'museum' })).base).toBe(300);
    expect(computeHeistNotoriety(heist({ locationId: 'mint', won: false })).base).toBe(160);
  });

  test('fast break-in bonus at exactly 30s, not after, not on timeout', () => {
    const at = (elapsedMs: number | null, timedOut = false) =>
      computeHeistNotoriety(heist({ act1: { ...heist().act1, elapsedMs, timedOut } })).fastBreakIn;
    expect(at(30_000)).toBe(FAST_BREAK_IN_XP);
    expect(at(30_001)).toBe(0);
    expect(at(null, true)).toBe(0);
  });

  test('each exact vault adds XP, even when caught', () => {
    const r = computeHeistNotoriety(heist({ won: false, act2: { ...heist().act2, exactHits: 3 } }));
    expect(r.perfectHits).toBe(3 * PERFECT_HIT_XP);
  });

  test('clean escape needs a win with zero alert moves', () => {
    const clean = heist({ act3: { ...heist().act3!, alertMoves: 0 } });
    expect(computeHeistNotoriety(clean).cleanEscape).toBe(CLEAN_ESCAPE_XP);
    expect(computeHeistNotoriety({ ...clean, won: false }).cleanEscape).toBe(0);
  });

  test('a bought escape gets the full base but no clean bonus', () => {
    const bought = heist({ act3: { ...heist().act3!, won: false, alertMoves: 0 } });
    const r = computeHeistNotoriety(bought);
    expect(r.base).toBe(100);
    expect(r.cleanEscape).toBe(0);
  });

  test('legacy records without alertMoves never get the clean bonus', () => {
    const { alertMoves: _a, ...legacyAct3 } = heist().act3!;
    expect(computeHeistNotoriety(heist({ act3: legacyAct3 })).cleanEscape).toBe(0);
  });

  test('no act 3 record means no clean bonus', () => {
    expect(computeHeistNotoriety(heist({ act3: null })).cleanEscape).toBe(0);
  });

  test('total sums every part', () => {
    const r = computeHeistNotoriety(
      heist({
        act1: { ...heist().act1, elapsedMs: 10_000 },
        act2: { ...heist().act2, exactHits: 2 },
        act3: { ...heist().act3!, alertMoves: 0 },
      }),
    );
    expect(r.total).toBe(100 + FAST_BREAK_IN_XP + 2 * PERFECT_HIT_XP + CLEAN_ESCAPE_XP);
  });
});

describe('levels', () => {
  test('curve: level 1 at 0, then 100 × (L−1)^1.75', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(4)).toBe(684);
    expect(xpForLevel(8)).toBe(3_012);
    expect(xpForLevel(13)).toBe(7_737);
    expect(xpForLevel(20)).toBe(17_291);
  });

  test('levelForXp is the highest level reached', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(683)).toBe(3);
    expect(levelForXp(684)).toBe(4);
  });

  test('levelProgress reports progress inside the level', () => {
    const p = levelProgress(150);
    expect(p.level).toBe(2);
    expect(p.xpIntoLevel).toBe(50);
    expect(p.xpForNextLevel).toBe(xpForLevel(3) - 100);
    expect(p.fraction).toBeCloseTo(50 / (xpForLevel(3) - 100));
  });

  test('rank titles by level, with numbered Legends past 20', () => {
    expect(rankTitle(1)).toBe('Nobody');
    expect(rankTitle(3)).toBe('Nobody');
    expect(rankTitle(4)).toBe('Small-Timer');
    expect(rankTitle(8)).toBe('Known Face');
    expect(rankTitle(13)).toBe('Made');
    expect(rankTitle(20)).toBe('Legend');
    expect(rankTitle(21)).toBe('Legend II');
    expect(rankTitle(24)).toBe('Legend V');
  });
});

describe('rewards', () => {
  test('locations unlock at 4, 8, 13 and 20; never the Bank', () => {
    expect(locationsUnlockedAt(1)).toEqual([]);
    expect(locationsUnlockedAt(4)).toEqual(['jewelry']);
    expect(locationsUnlockedAt(8)).toEqual(['casino']);
    expect(locationsUnlockedAt(13)).toEqual(['museum']);
    expect(locationsUnlockedAt(20)).toEqual(['mint']);
    expect(locationsUnlockedAt(5)).toEqual([]);
  });

  test('one Obol per level, two on unlock levels', () => {
    expect(rewardsForLevels(1, 2).obols).toBe(OBOLS_PER_LEVEL);
    expect(rewardsForLevels(3, 4)).toEqual({ fromLevel: 3, toLevel: 4, obols: OBOLS_PER_UNLOCK_LEVEL, unlockedLocationIds: ['jewelry'] });
  });

  test('multi-level jumps add up every level crossed', () => {
    const r = rewardsForLevels(1, 8);
    expect(r.obols).toBe(5 * OBOLS_PER_LEVEL + 2 * OBOLS_PER_UNLOCK_LEVEL);
    expect(r.unlockedLocationIds).toEqual(['jewelry', 'casino']);
  });

  test('about 23 Obols by level 20', () => {
    expect(rewardsForLevels(1, 20).obols).toBe(23);
  });

  test('no level change, no reward', () => {
    expect(rewardsForLevels(5, 5)).toEqual({ fromLevel: 5, toLevel: 5, obols: 0, unlockedLocationIds: [] });
  });

  test('previewNotorietyGain works from raw XP', () => {
    expect(previewNotorietyGain(600, 100)).toEqual({ fromLevel: 3, toLevel: 4, obols: 2, unlockedLocationIds: ['jewelry'] });
    expect(previewNotorietyGain(0, 50).toLevel).toBe(1);
  });
});
