import { COUNT_HOLD_MS, COUNT_STEP_MS } from '../../constants/celebrationBalance';
import { haulCelebration, countAt, payoutSteps } from '../payoutCelebration';

type Heist = Parameters<typeof haulCelebration>[0];
const heist = (totalGold: number, over: Partial<Heist> = {}): Heist => ({ locationId: 'bank', won: true, totalGold, ...over });
const usual = [heist(1000), heist(1000), heist(1000)];

describe('haulCelebration', () => {
  test.each([
    [1399, null],
    [1400, 'nice'],
    [2000, 'big'],
    [3000, 'legendary'],
  ])('a haul of %i against a usual 1,000 is %s', (gold, tier) => {
    expect(haulCelebration(heist(gold), usual).tier).toBe(tier);
  });

  test('a lost heist is never celebrated', () => {
    expect(haulCelebration(heist(9000, { won: false }), usual)).toEqual({ tier: null, record: null });
  });

  test('tiers wait for three wins, and losses do not count toward them', () => {
    const early = [heist(1000), heist(1000), heist(100, { won: false })];
    expect(haulCelebration(heist(9000), early).tier).toBeNull();
  });

  test('losses do not drag the usual haul down', () => {
    const losses = Array.from({ length: 8 }, () => heist(100, { won: false }));
    expect(haulCelebration(heist(1200), [...usual, ...losses]).tier).toBeNull();
  });

  test('tip gold and the Bankrolled cut count toward a record but not a tier', () => {
    expect(haulCelebration(heist(3000, { tipBonus: 2000 }), usual)).toEqual({ tier: null, record: 'overall' });
    expect(haulCelebration(heist(1500, { bankroll: 500 }), usual)).toEqual({ tier: null, record: 'overall' });
  });

  test('a first win at a location is not a record, and a tie is not either', () => {
    expect(haulCelebration(heist(5000, { locationId: 'jewelry' }), usual).record).toBeNull();
    expect(haulCelebration(heist(1000), usual).record).toBeNull();
  });

  test('a best at one location below the best ever is a location record', () => {
    const records = [...usual, heist(8000, { locationId: 'jewelry' })];
    expect(haulCelebration(heist(1100), records).record).toBe('location');
    expect(haulCelebration(heist(8001), records).record).toBe('overall');
  });
});

describe('payoutSteps', () => {
  const base = { act1Gold: 400, act2Gold: 600, haul: 1000, totalGold: 1000, tipGold: 0, won: true, locationLabel: 'Location payout' };

  test('leaves out lines that change nothing', () => {
    expect(payoutSteps(base).map(s => s.label)).toEqual(['Act One', 'Act Two']);
    expect(payoutSteps({ ...base, act1Gold: 0, haul: 600, totalGold: 600 })).toEqual([{ label: 'Act Two', total: 600 }]);
  });

  test('counts the location, the Bankrolled cut and the tip', () => {
    expect(payoutSteps({ ...base, haul: 2000, totalGold: 3500, tipGold: 500 })).toEqual([
      { label: 'Act One', total: 400 },
      { label: 'Act Two', total: 1000 },
      { label: 'Location payout', total: 2000 },
      { label: 'Bankrolled cut', total: 3000 },
      { label: 'Tip', total: 3500 },
    ]);
  });

  test('a loss ends on the dropped bags', () => {
    expect(payoutSteps({ ...base, won: false, totalGold: 330 }).at(-1)).toEqual({ label: 'Dropped bags', total: 330 });
  });

  test('an empty-handed heist has nothing to count', () => {
    expect(payoutSteps({ ...base, act1Gold: 0, act2Gold: 0, haul: 0, totalGold: 0 })).toEqual([]);
  });
});

describe('countAt', () => {
  const steps = [{ label: 'a', total: 100 }, { label: 'b', total: 40 }];
  const line = COUNT_STEP_MS + COUNT_HOLD_MS;

  test('counts up, holds, then counts down to the last total', () => {
    expect(countAt(steps, 0)).toEqual({ index: 0, gold: 0, done: false });
    expect(countAt(steps, COUNT_STEP_MS / 2)).toEqual({ index: 0, gold: 50, done: false });
    expect(countAt(steps, line - 1)).toEqual({ index: 0, gold: 100, done: false });
    expect(countAt(steps, line + COUNT_STEP_MS / 2)).toEqual({ index: 1, gold: 70, done: false });
    expect(countAt(steps, line * 10)).toEqual({ index: 1, gold: 40, done: true });
  });

  test('no lines is done at once', () => {
    expect(countAt([], 0)).toEqual({ index: 0, gold: 0, done: true });
  });
});
