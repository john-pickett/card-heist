import { DISGUISE_BONUS_TIERS, DISGUISE_PASS_SCORE } from '../../constants/casinoBalance';
import { COMBINATION_BISHOP_MULTIPLIER, TRIPWIRES_BONUS_TIERS } from '../../constants/museumBalance';
import { MINT_ACT1_SCORE_FACTOR, MINT_ACT2_SCORE_FACTOR } from '../../constants/mintBalance';
import { RunConfig } from '../../types/location';
import { CombinationVault } from '../../types/combination';
import { TumblerSafe } from '../../types/tumblers';
import { Vault } from '../../types/vault';
import {
  heistTake,
  computeAct1Payout,
  computeAct2Payout,
  computeCombinationPayout,
  computeDisguisePayout,
  computeHeistPayout,
  computeJewelCasesPayout,
  computeShowroomPayout,
  computeTripwiresPayout,
  computeTumblersPayout,
  getBaseAct1Bonus,
  locationHaul,
  atRate,
  mintRates,
  runScore,
} from '../heistPayout';
import { JEWEL_PAYTABLE } from '../pokerHands';
import { vaultMultiplier } from '../vaultRules';

function vault(id: 0 | 1 | 2 | 3, target: Vault['target'], sum: number, isBusted = false): Vault {
  return { id, target, sum, isBusted, isStood: !isBusted, cards: [], targetRevealed: true };
}

describe('getBaseAct1Bonus', () => {
  test.each([
    [10_000, 500],
    [15_999, 500],
    [16_000, 400],
    [45_000, 250],
    [90_000, 150],
    [120_999, 100],
    [121_000, 0],
  ])('%ims → %i gold', (ms, gold) => {
    expect(getBaseAct1Bonus(ms, false)).toBe(gold);
  });

  test('timeout or missing time pays nothing', () => {
    expect(getBaseAct1Bonus(10_000, true)).toBe(0);
    expect(getBaseAct1Bonus(null, false)).toBe(0);
  });
});

describe('computeAct1Payout', () => {
  test('applies bonus cut then Tico', () => {
    const payout = computeAct1Payout({ startTime: 0, endTime: 20_000, timedOut: false, bonusCutActive: true, ticoActive: true });
    expect(payout).toEqual({ elapsedMs: 20_000, baseBonus: 400, timingBonus: 1200, bonusCutApplied: true, ticoApplied: true, goldWatchApplied: false });
  });

  test('multipliers do not apply on timeout', () => {
    const payout = computeAct1Payout({ startTime: 0, endTime: 200_000, timedOut: true, bonusCutActive: true, ticoActive: true });
    expect(payout.timingBonus).toBe(0);
    expect(payout.bonusCutApplied).toBe(false);
    expect(payout.ticoApplied).toBe(false);
    expect(payout.elapsedMs).toBeNull();
  });

  test("Tico's Gold Watch pays the slowest tier with Tico's cut on a timeout", () => {
    const payout = computeAct1Payout({ startTime: 0, endTime: null, timedOut: true, bonusCutActive: false, ticoActive: true, goldWatchActive: true });
    expect(payout).toMatchObject({ baseBonus: 100, timingBonus: 150, ticoApplied: true, goldWatchApplied: true, elapsedMs: null });
  });

  test('the Gold Watch leaves a timed finish alone', () => {
    const payout = computeAct1Payout({ startTime: 0, endTime: 20_000, timedOut: false, bonusCutActive: false, ticoActive: true, goldWatchActive: true });
    expect(payout).toMatchObject({ baseBonus: 400, goldWatchApplied: false });
  });
});

describe('computeAct2Payout', () => {
  const base = { fuzzyMathActive: false, deadlockActive: false, bishopActive: false };

  test('passes finalScore through and labels vaults', () => {
    const vaults = [vault(0, 13, 13), vault(1, 18, 15), vault(2, 21, 25, true)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 410 });
    expect(payout.score).toBe(410);
    expect(payout.vaultResults.map(v => v.result)).toEqual(['exact', 'under', 'busted']);
    expect(payout.vaultResults.map(v => v.gold)).toEqual([260, 150, 0]);
  });

  test('Bishop pays 6× on the largest exact vault, not the first', () => {
    const vaults = [vault(0, 13, 13), vault(1, 18, 18), vault(2, 21, 15)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 260 + 360 + 150, bishopActive: true });
    expect(payout.bishopApplied).toBe(true);
    expect(payout.vaultResults.map(v => v.bishopApplied)).toEqual([false, true, false]);
    expect(payout.vaultResults[1].gold).toBe(18 * 60);
    expect(payout.score).toBe(770 + (18 * 60 - 360));
  });

  test('All In no longer multiplies Bishop', () => {
    const vaults = [vault(0, 26, 26), vault(1, 36, 30), vault(2, 42, 40)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 520 + 300 + 400, bishopActive: true });
    expect(payout.score).toBe(1220 + (26 * 60 - 520));
  });

  test("Bishop's Signet Ring doubles the largest standing vault when none is exact", () => {
    const vaults = [vault(0, 13, 10), vault(1, 18, 16), vault(2, 21, 25, true)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 100 + 160, bishopActive: true, signetActive: true });
    expect(payout.signetApplied).toBe(true);
    expect(payout.vaultResults.map(v => !!v.signetApplied)).toEqual([false, true, false]);
    expect(payout.vaultResults[1].gold).toBe(320);
    expect(payout.score).toBe(260 + 160);
  });

  test('the Signet Ring stays out of it when Bishop has an exact vault', () => {
    const vaults = [vault(0, 13, 13), vault(1, 18, 16)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 260 + 160, bishopActive: true, signetActive: true });
    expect(payout.bishopApplied).toBe(true);
    expect(payout.signetApplied).toBe(false);
  });

  test('the Signet Ring needs Bishop on the job', () => {
    const payout = computeAct2Payout({ ...base, vaults: [vault(0, 13, 10)], finalScore: 100, signetActive: true });
    expect(payout.signetApplied).toBe(false);
    expect(payout.score).toBe(100);
  });

  test('Bishop does nothing without an exact vault', () => {
    const payout = computeAct2Payout({ ...base, vaults: [vault(0, 13, 10)], finalScore: 100, bishopActive: true });
    expect(payout.bishopApplied).toBe(false);
    expect(payout.score).toBe(100);
  });

  test('Deadlock widens the exact zone and pays ×3', () => {
    const payout = computeAct2Payout({ ...base, vaults: [vault(0, 18, 15)], finalScore: 450, deadlockActive: true });
    expect(payout.vaultResults[0].result).toBe('exact');
    expect(payout.vaultResults[0].gold).toBe(450);
  });

  test('Bishop and Deadlock do not stack: the larger multiplier wins', () => {
    const payout = computeAct2Payout({
      ...base,
      vaults: [vault(0, 42, 40)],
      finalScore: 40 * 30,
      deadlockActive: true,
      bishopActive: true,
    });
    // Deadlock alone pays 40*30 = 1200; with Bishop the vault pays 40*60 = 2400 (not both)
    expect(payout.score).toBe(2400);
    expect(payout.vaultResults[0].gold).toBe(2400);
  });

  test('Fuzzy Math counts up to 3 over the target as exact', () => {
    const payout = computeAct2Payout({ ...base, vaults: [vault(0, 18, 21), vault(1, 13, 12)], finalScore: 540, fuzzyMathActive: true });
    expect(payout.vaultResults.map(v => v.result)).toEqual(['exact', 'under']);
    expect(payout.vaultResults[0].gold).toBe(420);
  });
});

describe('vaultMultiplier', () => {
  const mods = { fuzzyMathActive: false, deadlockActive: true };
  test('applies only the single largest multiplier', () => {
    const v = { sum: 20, target: 21, isBusted: false };
    expect(vaultMultiplier(v, mods)).toBe(3);
    expect(vaultMultiplier(v, mods, true)).toBe(6);
    expect(vaultMultiplier({ ...v, sum: 10 }, mods, true)).toBe(1);
    expect(vaultMultiplier({ ...v, isBusted: true }, mods, true)).toBe(0);
  });
});

describe('computeHeistPayout', () => {
  test('a win pays the full score and never applies Jinx', () => {
    expect(computeHeistPayout({ totalScore: 1000, won: true, jinxActive: true })).toEqual({ payoutGold: 1000, jinxApplied: false });
  });

  test('a loss pays 33%, or 80% with Jinx', () => {
    expect(computeHeistPayout({ totalScore: 1000, won: false, jinxActive: false })).toEqual({ payoutGold: 330, jinxApplied: false });
    expect(computeHeistPayout({ totalScore: 1000, won: false, jinxActive: true })).toEqual({ payoutGold: 800, jinxApplied: true });
  });
});

describe('locationHaul', () => {
  test('the Bank pays the score as-is', () => {
    expect(locationHaul(1234, 'bank')).toBe(1234);
  });

  test('bigger locations multiply the haul, rounded', () => {
    expect(locationHaul(1000, 'jewelry')).toBe(1600);
    expect(locationHaul(333, 'jewelry')).toBe(533);
    expect(locationHaul(1000, 'casino')).toBe(2750);
    expect(locationHaul(1000, 'museum')).toBe(4000);
    expect(locationHaul(1000, 'mint')).toBe(6000);
  });

  test('a caught payout applies the loss rate to the multiplied haul', () => {
    const haul = locationHaul(1000, 'casino');
    expect(computeHeistPayout({ totalScore: haul, won: false, jinxActive: false }).payoutGold).toBe(Math.round(2750 * 0.33));
  });
});

describe('runScore', () => {
  const mintRun = (act1: RunConfig['act1'], act2: RunConfig['act2']): RunConfig => ({ locationId: 'mint', act1, act2, act3: 'escape' });

  test('adds the act scores as-is away from the Mint', () => {
    expect(runScore(300, 700, { locationId: 'bank', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' })).toBe(1000);
    expect(runScore(300, 700, { locationId: 'museum', act1: 'tripwires', act2: 'combination', act3: 'sewer-tunnels' })).toBe(1000);
  });

  test('scales each game at the Mint, rounding each act', () => {
    expect(runScore(400, 500, mintRun('sneak-in', 'crack-the-vaults'))).toBe(500 + 1250);
    expect(runScore(333, 777, mintRun('showroom', 'jewel-cases'))).toBe(Math.round(333 * 1.28) + Math.round(777 * 1.6));
  });

  test('the Museum games are the yardstick, so they keep their score at the Mint', () => {
    expect(runScore(450, 1150, mintRun('tripwires', 'combination'))).toBe(1600);
  });

  test('every Mint factor is at least 1, so no game pays less than at home', () => {
    for (const f of [...Object.values(MINT_ACT1_SCORE_FACTOR), ...Object.values(MINT_ACT2_SCORE_FACTOR)]) expect(f).toBeGreaterThanOrEqual(1);
  });
});

describe('mintRates', () => {
  test('only the Mint has rates, one per scored act', () => {
    expect(mintRates({ locationId: 'museum', act1: 'tripwires', act2: 'combination', act3: 'sewer-tunnels' })).toBeNull();
    expect(mintRates({ locationId: 'mint', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' })).toEqual({
      act1: MINT_ACT1_SCORE_FACTOR['sneak-in'],
      act2: MINT_ACT2_SCORE_FACTOR['crack-the-vaults'],
    });
  });

  test('atRate rounds, and no rate leaves the gold alone', () => {
    expect(atRate(333, 1.28)).toBe(426);
    expect(atRate(333)).toBe(333);
  });
});

describe('The Appraiser in Jewel Cases', () => {
  const cases = [
    { result: 'two-pair' as const, nearMissPaid: false, gold: JEWEL_PAYTABLE['two-pair'] },
    { result: 'flush' as const, nearMissPaid: false, gold: JEWEL_PAYTABLE.flush },
  ];

  test('Two Pair pays like a Pair; other hands are unchanged', () => {
    const pay = computeJewelCasesPayout({ cases, bishopActive: false, morrowActive: false, appraiserActive: true });
    expect(pay.caseResults.map(c => c.gold)).toEqual([JEWEL_PAYTABLE.pair, JEWEL_PAYTABLE.flush]);
  });

  test('without it Two Pair pays in full', () => {
    const pay = computeJewelCasesPayout({ cases, bishopActive: false, morrowActive: false });
    expect(pay.caseResults[0].gold).toBe(JEWEL_PAYTABLE['two-pair']);
  });

  test('a Deadlock near miss pays as Two Pair, so it also drops to a Pair', () => {
    const pay = computeJewelCasesPayout({
      cases: [{ result: 'nothing', nearMissPaid: true, gold: 0 }],
      bishopActive: false,
      morrowActive: false,
      appraiserActive: true,
    });
    expect(pay.caseResults[0].gold).toBe(JEWEL_PAYTABLE.pair);
  });
});

describe('Sharp Eyes in the Disguise', () => {
  const base = { startTime: 0, endTime: 60_000, timedOut: false, bonusCutActive: false, ticoActive: false };

  test('a raised pass mark spots a score that would pass normally', () => {
    expect(computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + 2 }).spotted).toBe(false);
    const raised = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + 2, passScore: DISGUISE_PASS_SCORE + 8 });
    expect(raised.spotted).toBe(true);
    expect(raised.baseBonus).toBe(0);
    expect(raised.passScore).toBe(DISGUISE_PASS_SCORE + 8);
  });

  test('the bonus tiers count from the raised pass mark', () => {
    const normal = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + 12 });
    const raised = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + 20, passScore: DISGUISE_PASS_SCORE + 8 });
    expect(raised.baseBonus).toBe(normal.baseBonus);
  });
});

describe('computeShowroomPayout', () => {
  test('uses the Showroom tiers', () => {
    const p = computeShowroomPayout({ startTime: 0, endTime: 25_000, failed: false, bonusCutActive: false, ticoActive: false });
    expect(p.baseBonus).toBe(500);
    expect(computeShowroomPayout({ startTime: 0, endTime: 100_000, failed: false, bonusCutActive: false, ticoActive: false }).baseBonus).toBe(100);
  });

  test('a tripped alarm or timeout pays nothing', () => {
    const p = computeShowroomPayout({ startTime: 0, endTime: 10_000, failed: true, bonusCutActive: true, ticoActive: true });
    expect(p).toMatchObject({ timingBonus: 0, elapsedMs: null, bonusCutApplied: false, ticoApplied: false });
  });

  test("a tripped alarm with Tico's Gold Watch pays the slowest Showroom tier", () => {
    const p = computeShowroomPayout({ startTime: 0, endTime: 10_000, failed: true, bonusCutActive: false, ticoActive: true, goldWatchActive: true });
    expect(p).toMatchObject({ baseBonus: 100, timingBonus: 150, goldWatchApplied: true });
  });

  test('Bonus Cut and Tico apply as in Sneak In', () => {
    const p = computeShowroomPayout({ startTime: 0, endTime: 30_000, failed: false, bonusCutActive: true, ticoActive: true });
    expect(p.timingBonus).toBe(400 * 2 * 1.5);
  });
});

describe('computeJewelCasesPayout', () => {
  const c = (result: 'nothing' | 'pair' | 'flush', nearMissPaid = false) => ({
    result,
    nearMissPaid,
    gold: JEWEL_PAYTABLE[nearMissPaid ? 'two-pair' : result],
  });
  const none = { bishopActive: false, morrowActive: false };

  test('sums the paytable', () => {
    const p = computeJewelCasesPayout({ ...none, cases: [c('nothing'), c('pair'), c('flush')] });
    expect(p.score).toBe(JEWEL_PAYTABLE.nothing + JEWEL_PAYTABLE.pair + JEWEL_PAYTABLE.flush);
    expect(p.bishopApplied).toBe(false);
  });

  test('Bishop pays the best case 2.5x', () => {
    const p = computeJewelCasesPayout({ ...none, bishopActive: true, cases: [c('pair'), c('flush'), c('nothing')] });
    expect(p.caseResults.map(r => r.bishopApplied)).toEqual([false, true, false]);
    expect(p.caseResults[1].gold).toBe(JEWEL_PAYTABLE.flush * 2.5);
  });

  test('Morrow pays pair or better 1.5x, near misses included', () => {
    const p = computeJewelCasesPayout({ ...none, morrowActive: true, cases: [c('nothing'), c('pair'), c('nothing', true)] });
    expect(p.caseResults.map(r => r.gold)).toEqual([JEWEL_PAYTABLE.nothing, JEWEL_PAYTABLE.pair * 1.5, Math.round(JEWEL_PAYTABLE['two-pair'] * 1.5)]);
    expect(p.morrowApplied).toBe(true);
  });

  test('Bishop and Morrow do not stack on the same case', () => {
    const p = computeJewelCasesPayout({ bishopActive: true, morrowActive: true, cases: [c('flush'), c('pair'), c('nothing')] });
    expect(p.caseResults.map(r => r.gold)).toEqual([JEWEL_PAYTABLE.flush * 2.5, JEWEL_PAYTABLE.pair * 1.5, JEWEL_PAYTABLE.nothing]);
  });
});

describe('computeDisguisePayout', () => {
  const base = { startTime: 0, endTime: 60_000, timedOut: false, bonusCutActive: false, ticoActive: false };
  const top = DISGUISE_BONUS_TIERS[0];

  test('pays by points over the pass line and keeps the finish time', () => {
    const p = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + top.minOver });
    expect(p).toMatchObject({ elapsedMs: 60_000, baseBonus: top.bonus, timingBonus: top.bonus, spotted: false });
  });

  test('a score under the line is spotted and pays nothing', () => {
    const p = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE - 1, bonusCutActive: true, ticoActive: true });
    expect(p).toMatchObject({ spotted: true, baseBonus: 0, timingBonus: 0, bonusCutApplied: false, ticoApplied: false });
  });

  test('running out of time pays nothing and is not a spotting', () => {
    const p = computeDisguisePayout({ ...base, score: 200, timedOut: true });
    expect(p).toMatchObject({ elapsedMs: null, spotted: false, timingBonus: 0 });
  });

  test('Bonus Cut and Tico multiply the bonus like the other break-ins', () => {
    const p = computeDisguisePayout({ ...base, score: DISGUISE_PASS_SCORE + top.minOver, bonusCutActive: true, ticoActive: true });
    expect(p.timingBonus).toBe(Math.round(top.bonus * 2 * 1.5));
    expect(p.bonusCutApplied && p.ticoApplied).toBe(true);
  });
});

describe('computeTumblersPayout', () => {
  const safe = (status: TumblerSafe['status'], clicks: number): TumblerSafe => ({
    id: 0,
    name: `Safe ${status}`,
    ladder: [100, 250, 500],
    clicks,
    status,
  });

  test('banked and cracked safes pay their bag; jammed ones pay nothing', () => {
    const { score, safeResults } = computeTumblersPayout([safe('cracked', 3), safe('banked', 1), safe('jammed', 2)]);
    expect(score).toBe(600);
    expect(safeResults).toEqual([
      { name: 'Safe cracked', clicks: 3, depth: 3, status: 'cracked', gold: 500, bishopApplied: false },
      { name: 'Safe banked', clicks: 1, depth: 3, status: 'banked', gold: 100, bishopApplied: false },
      { name: 'Safe jammed', clicks: 2, depth: 3, status: 'jammed', gold: 0, bishopApplied: false },
    ]);
  });

  test('Bishop pays the richest cracked safe 2.5x and never touches banked ones', () => {
    const richer = { ...safe('cracked', 3), ladder: [100, 250, 800] };
    const { score, safeResults, bishopApplied } = computeTumblersPayout([safe('cracked', 3), richer, safe('banked', 2)], true);
    expect(bishopApplied).toBe(true);
    expect(safeResults.map(r => r.bishopApplied)).toEqual([false, true, false]);
    expect(safeResults[1].gold).toBe(2000);
    expect(score).toBe(500 + 2000 + 250);
  });

  test('Bishop does nothing without a cracked safe', () => {
    const { score, bishopApplied } = computeTumblersPayout([safe('banked', 2)], true);
    expect(bishopApplied).toBe(false);
    expect(score).toBe(250);
  });
});

describe('computeTripwiresPayout', () => {
  const base = { startTime: 0, endTime: 50_000, timedOut: false, bonusCutActive: false, ticoActive: false };
  const top = TRIPWIRES_BONUS_TIERS[0];

  test('pays by entry score once a sensor is down', () => {
    expect(computeTripwiresPayout({ ...base, score: top.minScore, sensors: 1 })).toMatchObject({
      elapsedMs: 50_000,
      baseBonus: top.bonus,
      timingBonus: top.bonus,
      spotted: false,
    });
  });

  test('a timeout still pays for what was cleared', () => {
    const p = computeTripwiresPayout({ ...base, score: top.minScore, sensors: 2, timedOut: true });
    expect(p).toMatchObject({ elapsedMs: null, baseBonus: top.bonus, spotted: false });
  });

  test('no sensor down is spotted and pays nothing, multipliers included', () => {
    const p = computeTripwiresPayout({ ...base, score: 999, sensors: 0, bonusCutActive: true, ticoActive: true });
    expect(p).toMatchObject({ spotted: true, timingBonus: 0, bonusCutApplied: false, ticoApplied: false });
  });

  test('Bonus Cut and Tico multiply the bonus', () => {
    const p = computeTripwiresPayout({ ...base, score: top.minScore, sensors: 3, bonusCutActive: true, ticoActive: true });
    expect(p.timingBonus).toBe(Math.round(top.bonus * 2 * 1.5));
  });
});

describe('computeCombinationPayout', () => {
  const guesses = (n: number) => Array.from({ length: n }, () => ({ ranks: [], clues: [], free: false }));
  const vault = (name: string, value: number, cracked: boolean, used: number): CombinationVault => ({
    id: 0,
    name,
    dial: [],
    par: 3,
    value,
    step: 100,
    floor: 50,
    code: [],
    guesses: guesses(used),
    crossedOff: [],
    cracked,
  });

  test('each vault pays its loot; a locked one pays nothing', () => {
    const { score, vaultResults, bishopApplied } = computeCombinationPayout([vault('A', 300, true, 3), vault('B', 500, true, 5), vault('C', 800, false, 4)]);
    expect(vaultResults.map(v => [v.gold, v.withinPar])).toEqual([[300, true], [300, false], [0, false]]);
    expect(vaultResults[1]).toMatchObject({ name: 'B', cracked: true, guesses: 5, par: 3 });
    expect(score).toBe(600);
    expect(bishopApplied).toBe(false);
  });

  test('Bishop pays the richest vault cracked within par, never one cracked late', () => {
    const { score, vaultResults } = computeCombinationPayout([vault('A', 300, true, 2), vault('B', 900, true, 4)], true);
    expect(vaultResults.map(v => v.bishopApplied)).toEqual([true, false]);
    expect(score).toBe(Math.round(300 * COMBINATION_BISHOP_MULTIPLIER) + 800);
  });

  test('Bishop does nothing when no vault is cracked within par', () => {
    expect(computeCombinationPayout([vault('A', 300, true, 5)], true).bishopApplied).toBe(false);
  });
});

describe('heistTake', () => {
  const base = { act1Gold: 400, act2Gold: 600, entryFee: 250, bankroll: 0, rerollGold: 0 };

  test('a won heist drops nothing and takes home the payout less the fee', () => {
    expect(heistTake({ ...base, haul: 1600, payoutGold: 1600, won: true })).toEqual({
      subtotal: 1000,
      caughtDeduction: 0,
      takeHome: 1350,
    });
  });

  test('a caught heist shows the bags dropped', () => {
    const take = heistTake({ ...base, haul: 1600, payoutGold: 528, won: false });
    expect(take.caughtDeduction).toBe(1072);
    expect(take.takeHome).toBe(278);
  });

  test('a tip on a win is not counted as a deduction', () => {
    expect(heistTake({ ...base, haul: 1600, payoutGold: 2100, won: true }).caughtDeduction).toBe(0);
  });

  test('the stake and rework gold come out of the take home and can push it below zero', () => {
    const take = heistTake({ ...base, bankroll: 500, rerollGold: 500, haul: 1600, payoutGold: 528, won: false });
    expect(take.takeHome).toBe(-722);
  });
});
