import { BANKROLL_XP_BONUS } from '../../constants/bankrollBalance';
import { CHASE_CLEAN_POLICE_TRICKS, DISGUISE_PASS_SCORE, DISGUISE_SHARP_OVER } from '../../constants/casinoBalance';
import {
  ChaseRecord,
  CrackTheVaultsRecord,
  DisguiseRecord,
  EscapeRecord,
  JewelCasesRecord,
  RooftopRecord,
  ShowroomRecord,
  SneakInRecord,
  TumblersRecord,
  TripwiresRecord,
  CombinationRecord,
  SewerTunnelsRecord,
} from '../../types/history';
import { SEWER_CLEAN_GAP, TRIPWIRES_FAST_LEFT_MS } from '../../constants/museumBalance';
import {
  CAUGHT_XP_RATE,
  CLEAN_ESCAPE_XP,
  computeHeistNotoriety,
  FAST_BREAK_IN_XP,
  levelForXp,
  levelProgress,
  locationsUnlockedAt,
  notorietyLadder,
  NotorietyInput,
  otherUnlocksAt,
  otherUnlocksBetween,
  OBOLS_PER_LEVEL,
  OBOLS_PER_UNLOCK_LEVEL,
  PERFECT_HIT_XP,
  previewNotorietyGain,
  rankTitle,
  reworkCatchUpLevel,
  rewardsForLevels,
  xpForLevel,
} from '../notoriety';
import { restoreRelease } from '../../constants/release';

const BANK_ACT1: SneakInRecord = {
  variant: 'sneak-in',
  elapsedMs: 45_000,
  timedOut: false,
  baseBonus: 250,
  timingBonus: 250,
  bonusCutApplied: false,
  ticoApplied: false,
  totalMoves: 10,
};

const BANK_ACT2: CrackTheVaultsRecord = {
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
};

const BANK_ACT3: EscapeRecord = {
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
};

const SHOWROOM: ShowroomRecord = {
  variant: 'showroom',
  elapsedMs: 60_000,
  timedOut: false,
  tripped: false,
  baseBonus: 250,
  timingBonus: 250,
  bonusCutApplied: false,
  ticoApplied: false,
  mismatches: 4,
  totalFlips: 24,
};

const JEWEL_CASES: JewelCasesRecord = {
  variant: 'jewel-cases',
  score: 600,
  cases: [
    { hand: 'pair', gold: 150, nearMissPaid: false, bishopApplied: false },
    { hand: 'two-pair', gold: 300, nearMissPaid: false, bishopApplied: false },
    { hand: 'flush', gold: 800, nearMissPaid: false, bishopApplied: false },
  ],
  pasteSwapActive: false,
  deadlockActive: false,
  bishopApplied: false,
  morrowApplied: false,
};

const ROOFTOP: RooftopRecord = {
  variant: 'rooftop-run',
  won: true,
  cardsPlayed: 6,
  cardsDrawn: 2,
  eightsPlayed: 1,
  turnsPlayed: 8,
  alertMoves: 0,
};

const DISGUISE: DisguiseRecord = {
  variant: 'disguise',
  elapsedMs: 60_000,
  timedOut: false,
  spotted: false,
  score: DISGUISE_PASS_SCORE + DISGUISE_SHARP_OVER,
  baseBonus: 450,
  timingBonus: 450,
  bonusCutApplied: false,
  ticoApplied: false,
};

const TUMBLERS: TumblersRecord = {
  variant: 'tumblers',
  score: 1_200,
  safes: [
    { name: 'A', clicks: 3, depth: 3, status: 'cracked', gold: 845 },
    { name: 'B', clicks: 2, depth: 4, status: 'banked', gold: 405 },
    { name: 'C', clicks: 1, depth: 5, status: 'jammed', gold: 0 },
  ],
  calls: 7,
  rightCalls: 6,
  deadlockActive: false,
  bishopApplied: false,
};

const CHASE: ChaseRecord = {
  variant: 'the-chase',
  won: true,
  playerTricks: 6,
  policeTricks: CHASE_CLEAN_POLICE_TRICKS,
  trumpWins: 2,
  tricksPlayed: 6 + CHASE_CLEAN_POLICE_TRICKS,
};

const TRIPWIRES: TripwiresRecord = {
  variant: 'tripwires',
  elapsedMs: 55_000,
  timedOut: false,
  spotted: false,
  score: 480,
  sensors: 3,
  cleared: 28,
  remainingMs: TRIPWIRES_FAST_LEFT_MS,
  baseBonus: 500,
  timingBonus: 500,
  bonusCutApplied: false,
  ticoApplied: false,
};

const COMBINATION: CombinationRecord = {
  variant: 'combination',
  score: 1_000,
  vaults: [
    { name: 'A', cracked: true, guesses: 3, par: 3, withinPar: true, gold: 320, bishopApplied: false },
    { name: 'B', cracked: true, guesses: 5, par: 3, withinPar: false, gold: 160, bishopApplied: false },
    { name: 'C', cracked: false, guesses: 4, par: 4, withinPar: false, gold: 0, bishopApplied: false },
  ],
  poolLeft: 4,
  codeBookActive: false,
  deadlockActive: false,
  professorActive: false,
  bishopApplied: false,
};

const SEWER: SewerTunnelsRecord = { variant: 'sewer-tunnels', won: true, cardsHome: 32, movesMade: 30, closestGap: SEWER_CLEAN_GAP };

function heist(overrides: Partial<NotorietyInput> = {}): NotorietyInput {
  return { locationId: 'bank', won: true, act1: BANK_ACT1, act2: BANK_ACT2, act3: BANK_ACT3, ...overrides };
}

describe('computeHeistNotoriety', () => {
  test('a plain Bank escape earns the base only', () => {
    expect(computeHeistNotoriety(heist())).toEqual({ base: 100, fastBreakIn: 0, perfectHits: 0, cleanEscape: 0, bankroll: 0, total: 100 });
  });

  test('a won Bankrolled job adds half the total on top', () => {
    const r = computeHeistNotoriety(heist({ bankroll: 500 }));
    expect(r.bankroll).toBe(Math.round(r.base * BANKROLL_XP_BONUS));
    expect(r.total).toBe(r.base + r.bankroll);
  });

  test('a lost Bankrolled job earns no bonus', () => {
    expect(computeHeistNotoriety(heist({ won: false, bankroll: 500 })).bankroll).toBe(0);
  });

  test('getting caught keeps 40% of the base', () => {
    const r = computeHeistNotoriety(heist({ won: false }));
    expect(r.base).toBe(Math.round(100 * CAUGHT_XP_RATE));
  });

  test("Jinx's Lucky Coin pays the full base on a lost heist", () => {
    expect(computeHeistNotoriety(heist({ won: false, luckyCoinApplied: true })).base).toBe(100);
  });

  test('bigger locations pay more base XP', () => {
    expect(computeHeistNotoriety(heist({ locationId: 'museum' })).base).toBe(300);
    expect(computeHeistNotoriety(heist({ locationId: 'mint', won: false })).base).toBe(160);
  });

  test('fast break-in bonus at exactly 30s, not after, not on timeout', () => {
    const at = (elapsedMs: number | null, timedOut = false) =>
      computeHeistNotoriety(heist({ act1: { ...BANK_ACT1, elapsedMs, timedOut } })).fastBreakIn;
    expect(at(30_000)).toBe(FAST_BREAK_IN_XP);
    expect(at(30_001)).toBe(0);
    expect(at(null, true)).toBe(0);
  });

  test('each exact vault adds XP, even when caught', () => {
    const r = computeHeistNotoriety(heist({ won: false, act2: { ...BANK_ACT2, exactHits: 3 } }));
    expect(r.perfectHits).toBe(3 * PERFECT_HIT_XP);
  });

  test('clean escape needs a win with zero alert moves', () => {
    const clean = heist({ act3: { ...BANK_ACT3, alertMoves: 0 } });
    expect(computeHeistNotoriety(clean).cleanEscape).toBe(CLEAN_ESCAPE_XP);
    expect(computeHeistNotoriety({ ...clean, won: false }).cleanEscape).toBe(0);
  });

  test('a bought escape gets the full base but no clean bonus', () => {
    const bought = heist({ act3: { ...BANK_ACT3, won: false, alertMoves: 0 } });
    const r = computeHeistNotoriety(bought);
    expect(r.base).toBe(100);
    expect(r.cleanEscape).toBe(0);
  });

  test('legacy records without alertMoves never get the clean bonus', () => {
    const { alertMoves: _a, ...legacyAct3 } = BANK_ACT3;
    expect(computeHeistNotoriety(heist({ act3: legacyAct3 })).cleanEscape).toBe(0);
  });

  test('Jewelry Store: fast Showroom, strong Jewel Cases hands and a clean Rooftop Run all count', () => {
    const jewelry = heist({ locationId: 'jewelry', act1: { ...SHOWROOM, elapsedMs: 35_000 }, act2: JEWEL_CASES, act3: ROOFTOP });
    const r = computeHeistNotoriety(jewelry);
    expect(r.base).toBe(150);
    expect(r.fastBreakIn).toBe(FAST_BREAK_IN_XP);
    expect(r.perfectHits).toBe(2 * PERFECT_HIT_XP);
    expect(r.cleanEscape).toBe(CLEAN_ESCAPE_XP);
  });

  test('Showroom fast bonus needs a finish within 40s', () => {
    const at = (elapsedMs: number | null) =>
      computeHeistNotoriety(heist({ act1: { ...SHOWROOM, elapsedMs } })).fastBreakIn;
    expect(at(40_000)).toBe(FAST_BREAK_IN_XP);
    expect(at(40_001)).toBe(0);
    expect(at(null)).toBe(0);
  });

  test('Rooftop Run with an alert move is not clean', () => {
    expect(computeHeistNotoriety(heist({ act3: { ...ROOFTOP, alertMoves: 1 } })).cleanEscape).toBe(0);
  });

  test('Casino: a sharp disguise, each cracked safe and a clean chase all count', () => {
    const r = computeHeistNotoriety(heist({ locationId: 'casino', act1: DISGUISE, act2: TUMBLERS, act3: CHASE }));
    expect(r.base).toBe(200);
    expect(r.fastBreakIn).toBe(FAST_BREAK_IN_XP);
    expect(r.perfectHits).toBe(PERFECT_HIT_XP);
    expect(r.cleanEscape).toBe(CLEAN_ESCAPE_XP);
  });

  test('a disguise just under the sharp line, or out of time, earns no break-in bonus', () => {
    const at = (score: number, timedOut = false) =>
      computeHeistNotoriety(heist({ act1: { ...DISGUISE, score, timedOut } })).fastBreakIn;
    expect(at(DISGUISE_PASS_SCORE + DISGUISE_SHARP_OVER - 1)).toBe(0);
    expect(at(DISGUISE_PASS_SCORE + DISGUISE_SHARP_OVER, true)).toBe(0);
  });

  test('under Sharp Eyes the sharp line counts from the raised pass mark', () => {
    const sharp = (score: number) =>
      computeHeistNotoriety(heist({ act1: { ...DISGUISE, score, passScore: DISGUISE_PASS_SCORE + 8 } })).fastBreakIn;
    expect(sharp(DISGUISE_PASS_SCORE + DISGUISE_SHARP_OVER)).toBe(0);
    expect(sharp(DISGUISE_PASS_SCORE + 8 + DISGUISE_SHARP_OVER)).toBeGreaterThan(0);
  });

  test('the chase is not clean once the police take one trick too many', () => {
    const act3 = { ...CHASE, policeTricks: CHASE_CLEAN_POLICE_TRICKS + 1 };
    expect(computeHeistNotoriety(heist({ act3 })).cleanEscape).toBe(0);
  });

  test('no act 3 record means no clean bonus', () => {
    expect(computeHeistNotoriety(heist({ act3: null })).cleanEscape).toBe(0);
  });

  test('total sums every part', () => {
    const r = computeHeistNotoriety(
      heist({
        act1: { ...BANK_ACT1, elapsedMs: 10_000 },
        act2: { ...BANK_ACT2, exactHits: 2 },
        act3: { ...BANK_ACT3, alertMoves: 0 },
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

  test('rank titles by level, with numbered Legends past 18', () => {
    expect(rankTitle(1)).toBe('Nobody');
    expect(rankTitle(4)).toBe('Nobody');
    expect(rankTitle(5)).toBe('Small-Timer');
    expect(rankTitle(8)).toBe('Known Face');
    expect(rankTitle(12)).toBe('Made');
    expect(rankTitle(18)).toBe('Legend');
    expect(rankTitle(19)).toBe('Legend II');
    expect(rankTitle(22)).toBe('Legend V');
  });
});

describe('rewards', () => {
  test('locations unlock at 5, 12, 18 and 25; never the Bank', () => {
    expect(locationsUnlockedAt(1)).toEqual([]);
    expect(locationsUnlockedAt(5)).toEqual(['jewelry']);
    expect(locationsUnlockedAt(12)).toEqual(['casino']);
    expect(locationsUnlockedAt(18)).toEqual(['museum']);
    expect(locationsUnlockedAt(25)).toEqual(['mint']);
    expect(locationsUnlockedAt(4)).toEqual([]);
    expect(locationsUnlockedAt(8)).toEqual([]);
  });

  test('one Obol per level, two on unlock levels and when crew can be hired', () => {
    expect(rewardsForLevels(1, 2).obols).toBe(OBOLS_PER_LEVEL);
    expect(rewardsForLevels(4, 5)).toEqual({ fromLevel: 4, toLevel: 5, obols: OBOLS_PER_UNLOCK_LEVEL, unlockedLocationIds: ['jewelry'] });
    expect(rewardsForLevels(7, 8)).toEqual({ fromLevel: 7, toLevel: 8, obols: OBOLS_PER_UNLOCK_LEVEL, unlockedLocationIds: [] });
  });

  test('multi-level jumps add up every level crossed', () => {
    const r = rewardsForLevels(1, 12);
    expect(r.obols).toBe(8 * OBOLS_PER_LEVEL + 3 * OBOLS_PER_UNLOCK_LEVEL);
    expect(r.unlockedLocationIds).toEqual(['jewelry', 'casino']);
  });

  test('29 Obols by the Mint at level 25', () => {
    expect(rewardsForLevels(1, 25).obols).toBe(29);
  });

  test('no level change, no reward', () => {
    expect(rewardsForLevels(5, 5)).toEqual({ fromLevel: 5, toLevel: 5, obols: 0, unlockedLocationIds: [] });
  });

  test('previewNotorietyGain works from raw XP', () => {
    expect(previewNotorietyGain(xpForLevel(5) - 50, 100)).toEqual({ fromLevel: 4, toLevel: 5, obols: 2, unlockedLocationIds: ['jewelry'] });
    expect(previewNotorietyGain(0, 50).toLevel).toBe(1);
  });
});

describe('notorietyLadder', () => {
  test('runs to level 25 for a new player, one rung per level', () => {
    const ladder = notorietyLadder(1, true);
    expect(ladder.map(r => r.level)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    expect(ladder[0]).toMatchObject({ reached: true, current: true, milestones: [] });
  });

  test('extends one level past the current level beyond 25', () => {
    expect(notorietyLadder(27, true).at(-1)!.level).toBe(28);
  });

  test('hides milestones until the level is reached', () => {
    const level5 = notorietyLadder(3, true)[4];
    expect(level5.reached).toBe(false);
    expect(level5.milestones).toEqual([
      { kind: 'rank', revealed: false, label: null },
      { kind: 'location', revealed: false, label: null },
      { kind: 'market', revealed: false, label: null },
    ]);
  });

  test('reveals rank and location once reached', () => {
    const level12 = notorietyLadder(13, true)[11];
    expect(level12.milestones).toEqual([
      { kind: 'rank', revealed: true, label: 'Made' },
      { kind: 'location', revealed: true, label: 'The Golden Meridian' },
    ]);
  });

  test('plain levels carry no milestones', () => {
    expect(notorietyLadder(1, true)[13].milestones).toEqual([]);
  });

  test('shows the market, premium stock and crew hiring on their levels', () => {
    const ladder = notorietyLadder(20, true);
    expect(ladder[2].milestones).toEqual([{ kind: 'market', revealed: true, label: "The Notary's offers" }]);
    expect(ladder[4].milestones).toContainEqual({ kind: 'market', revealed: true, label: 'Better offers from the Notary' });
    expect(ladder[7].milestones).toEqual([
      { kind: 'rank', revealed: true, label: 'Known Face' },
      { kind: 'crew', revealed: true, label: 'Hire a crew' },
    ]);
  });
});

describe('otherUnlocksAt', () => {
  test('crew hiring is one milestone at level 8; no crew member has a level of their own', () => {
    const crewLevels = Array.from({ length: 25 }, (_, i) => i + 1)
      .flatMap(level => otherUnlocksAt(level).filter(m => m.kind === 'crew').map(() => level));
    expect(crewLevels).toEqual([8]);
  });

  test('specialists are not listed: they arrive with their location', () => {
    expect(otherUnlocksAt(12)).toEqual([]);
  });

  test('the Hideout opens at level 2', () => {
    expect(otherUnlocksAt(2)).toEqual([{ kind: 'hideout', label: 'The Hideout' }]);
  });

  test('tier 1 opens with the market, so it has no milestone of its own', () => {
    expect(otherUnlocksAt(3)).toEqual([{ kind: 'market', label: "The Notary's offers" }]);
  });
});

describe('otherUnlocksBetween', () => {
  test('lists every unlock in the levels gained, in order', () => {
    expect(otherUnlocksBetween(4, 8)).toEqual([
      { kind: 'market', label: 'Better offers from the Notary' },
      { kind: 'crew', label: 'Hire a crew' },
    ]);
  });

  test('nothing when no level was gained', () => {
    expect(otherUnlocksBetween(6, 6)).toEqual([]);
  });
});

describe('Museum Notoriety', () => {
  const museum = (overrides: Partial<NotorietyInput> = {}) =>
    heist({ locationId: 'museum', act1: TRIPWIRES, act2: COMBINATION, act3: SEWER, ...overrides });

  test('all three sensors with time to spare, vaults within par and a clean drain run all count', () => {
    const r = computeHeistNotoriety(museum());
    expect(r).toMatchObject({ base: 300, fastBreakIn: FAST_BREAK_IN_XP, perfectHits: PERFECT_HIT_XP, cleanEscape: CLEAN_ESCAPE_XP });
  });

  test('the fast break-in needs every sensor and enough clock left', () => {
    expect(computeHeistNotoriety(museum({ act1: { ...TRIPWIRES, sensors: 2 } })).fastBreakIn).toBe(0);
    expect(computeHeistNotoriety(museum({ act1: { ...TRIPWIRES, remainingMs: TRIPWIRES_FAST_LEFT_MS - 1 } })).fastBreakIn).toBe(0);
  });

  test('a clean escape needs the police kept far enough back', () => {
    expect(computeHeistNotoriety(museum({ act3: { ...SEWER, closestGap: SEWER_CLEAN_GAP - 1 } })).cleanEscape).toBe(0);
  });
});

describe('notorietyLadder with held-back locations', () => {
  beforeEach(restoreRelease);

  test('marks a reached location that is held back as coming soon', () => {
    const ladder = notorietyLadder(18, true);
    expect(ladder[17].milestones).toContainEqual({ kind: 'location', revealed: true, label: 'The Halloway Museum of Art', comingSoon: true });
    expect(ladder[4].milestones).toContainEqual({ kind: 'location', revealed: true, label: 'Ashgrove Fine Jewelers' });
  });

  test('level rewards still pay for held-back location levels', () => {
    expect(rewardsForLevels(11, 12)).toEqual({ fromLevel: 11, toLevel: 12, obols: 2, unlockedLocationIds: ['casino'] });
  });
});

describe('reworkCatchUpLevel', () => {
  beforeEach(restoreRelease);

  test('a save that had the Jewelers open at level 4 is lifted to level 5', () => {
    expect(reworkCatchUpLevel(4)).toBe(5);
  });

  test('saves below the old level, or already past the new one, stay where they are', () => {
    expect(reworkCatchUpLevel(3)).toBe(3);
    expect(reworkCatchUpLevel(6)).toBe(6);
  });

  test('held-back locations never lift a save', () => {
    expect(reworkCatchUpLevel(13)).toBe(13);
  });
});

describe('the ladder and the Hideout requirement', () => {
  const casinoAt = (level: number, owned: boolean) =>
    notorietyLadder(level, owned)[11].milestones.find(m => m.kind === 'location')!;

  test('a reached Casino says it needs the Hideout until it is bought', () => {
    expect(casinoAt(12, false).needsHideout).toBe(true);
    expect(casinoAt(12, true).needsHideout).toBeUndefined();
  });

  test('an unreached Casino gives nothing away', () => {
    expect(casinoAt(11, false)).toEqual({ kind: 'location', revealed: false, label: null });
  });
});
