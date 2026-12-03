import { Vault } from '../../types/vault';
import {
  computeAct1Payout,
  computeAct2Payout,
  computeHeistPayout,
  getBaseAct1Bonus,
} from '../heistPayout';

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
    expect(payout).toEqual({ elapsedMs: 20_000, baseBonus: 400, timingBonus: 1200, bonusCutApplied: true, ticoApplied: true });
  });

  test('multipliers do not apply on timeout', () => {
    const payout = computeAct1Payout({ startTime: 0, endTime: 200_000, timedOut: true, bonusCutActive: true, ticoActive: true });
    expect(payout.timingBonus).toBe(0);
    expect(payout.bonusCutApplied).toBe(false);
    expect(payout.ticoApplied).toBe(false);
    expect(payout.elapsedMs).toBeNull();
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

  test('Bishop quadruples the highest-paying exact vault, not the first', () => {
    const vaults = [vault(0, 13, 13), vault(1, 18, 18), vault(2, 21, 15)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 260 + 360 + 150, bishopActive: true });
    expect(payout.bishopApplied).toBe(true);
    expect(payout.vaultResults.map(v => v.bishopApplied)).toEqual([false, true, false]);
    expect(payout.vaultResults[1].gold).toBe(360 * 4);
    expect(payout.score).toBe(770 + 360 * 3);
  });

  test('All In no longer multiplies Bishop', () => {
    const vaults = [vault(0, 26, 26), vault(1, 36, 30), vault(2, 42, 40)];
    const payout = computeAct2Payout({ ...base, vaults, finalScore: 520 + 300 + 400, bishopActive: true });
    expect(payout.score).toBe(1220 + 520 * 3);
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

  test('Fuzzy Math counts up to 3 over the target as exact', () => {
    const payout = computeAct2Payout({ ...base, vaults: [vault(0, 18, 21), vault(1, 13, 12)], finalScore: 540, fuzzyMathActive: true });
    expect(payout.vaultResults.map(v => v.result)).toEqual(['exact', 'under']);
    expect(payout.vaultResults[0].gold).toBe(420);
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
