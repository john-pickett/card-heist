import { BANKROLL_PAYOUT_MULTIPLIER } from '../../constants/bankrollBalance';
import { bankrollModifiers, bankrollRun, bankrollStake } from '../bankroll';
import { computeHeistPayout, LOSS_PAYOUT_RATE } from '../heistPayout';
import { recentPayouts } from '../tips';

describe('bankrollStake', () => {
  test('is half the median recent payout, rounded to 250', () => {
    expect(bankrollStake([1_000, 3_000, 2_000])).toBe(1_000);
    expect(bankrollStake([2_600])).toBe(1_250);
  });

  test('never drops below the floor', () => {
    expect(bankrollStake([])).toBe(250);
    expect(bankrollStake([100, 50])).toBe(250);
  });
});

describe('bankrollModifiers', () => {
  test('heats every game of the job', () => {
    expect(bankrollModifiers({ act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' })).toEqual(['silent-alarm', 'heavy-doors', 'double-patrol']);
  });

  test('keeps a Mint job modifier without doubling it', () => {
    const mods = bankrollModifiers({ act1: 'showroom', act2: 'tumblers', act3: 'the-chase', modifiers: ['roadblock'] });
    expect(mods).toEqual(['roadblock', 'hair-trigger', 'trimmed-deck']);
  });

  test('bankrollRun records the stake', () => {
    const run = bankrollRun({ locationId: 'bank', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' }, 750);
    expect(run.bankroll).toBe(750);
    expect(run.modifiers).toHaveLength(3);
  });
});

describe('Bankrolled payout', () => {
  test('a win pays the bigger cut', () => {
    expect(computeHeistPayout({ totalScore: 1_000, won: true, jinxActive: false, bankrolled: true }).payoutGold).toBe(1_000 * BANKROLL_PAYOUT_MULTIPLIER);
  });

  test('a loss pays the usual loss rate', () => {
    expect(computeHeistPayout({ totalScore: 1_000, won: false, jinxActive: false, bankrolled: true }).payoutGold).toBe(Math.round(1_000 * LOSS_PAYOUT_RATE));
  });

  test('recent payouts count a won Bankrolled job at its usual cut', () => {
    const records = [
      { totalGold: 2_000 * BANKROLL_PAYOUT_MULTIPLIER + 500, tipBonus: 500, won: true, bankroll: 1_000 },
      { totalGold: 330, won: false, bankroll: 1_000 },
      { totalGold: 900, won: true },
    ];
    expect(recentPayouts(records)).toEqual([2_000, 330, 900]);
  });
});
