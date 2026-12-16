import { COUNT_HOLD_MS, COUNT_STEP_MS } from '../../constants/celebrationBalance';
import { LOSS_COPY } from '../../constants/celebrationCopy';
import { PayoutStep } from '../../types/celebration';
import { commiseration, haulCelebration, countAt, payoutSteps } from '../payoutCelebration';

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
  const base: Parameters<typeof payoutSteps>[0] = {
    variants: { act1: 'showroom', act2: 'jewel-cases', act3: 'rooftop-run' },
    act1Gold: 400, act2Gold: 600, haul: 1000, totalGold: 1000, tipGold: 0, won: true, boughtOut: false,
    jinxApplied: false, locationLabel: 'Location payout', entryFee: 0, bankroll: 0, rerollGold: 0,
  };
  const rows = (over: Partial<typeof base>) =>
    payoutSteps({ ...base, ...over }).map(s => [s.label, s.result ?? s.amount, s.total]);

  test('names every act, even one that paid nothing, and leaves out empty adjustments', () => {
    expect(rows({ act1Gold: 0, haul: 600, totalGold: 600 })).toEqual([
      ['Act One · The Showroom', 0, 0],
      ['Act Two · Jewel Cases', 600, 600],
      ['Act Three · Rooftop Run', 'Escaped', 600],
    ]);
  });

  test('adds the location, the Bankrolled cut and the tip after the acts', () => {
    expect(rows({ haul: 2000, totalGold: 3500, tipGold: 500 }).slice(3)).toEqual([
      ['Location payout', 1000, 2000],
      ['Bankrolled cut', 1000, 3000],
      ['Tip', 500, 3500],
    ]);
  });

  test('a loss shows what was left behind', () => {
    const steps = payoutSteps({ ...base, won: false, haul: 2000, totalGold: 660 });
    expect(steps[2].result).toBe('Caught');
    expect(steps.at(-1)).toEqual({
      kind: 'left-behind', label: 'Left behind', amount: -1340, total: 660, detail: `You kept 33% of ${(2000).toLocaleString()}`,
    });
    expect(payoutSteps({ ...base, won: false, jinxApplied: true, totalGold: 800 }).at(-1)?.detail).toMatch(/^Jinx kept 80%/);
  });

  test('a bought escape leaves nothing behind', () => {
    expect(rows({ boughtOut: true }).at(-1)).toEqual(['Act Three · Rooftop Run', 'Bought out', 1000]);
  });

  test('gold paid up front leaves the payout alone and closes on the take home', () => {
    expect(rows({ entryFee: 300, bankroll: 500, rerollGold: 1000 }).slice(3)).toEqual([
      ["Notary's fee", -300, 1000],
      ['Bankroll stake', -500, 1000],
      ['Reworking the job', -1000, 1000],
      ['Taking home', -800, 1000],
    ]);
  });

  test('a lost Bankrolled job shows the stake but no cut', () => {
    expect(rows({ won: false, totalGold: 330, bankroll: 500 }).slice(3)).toEqual([
      ['Left behind', -670, 330],
      ['Bankroll stake', -500, 330],
      ['Taking home', -170, 330],
    ]);
  });
});

describe('commiseration', () => {
  test.each([
    [0, undefined],
    [749, undefined],
    [750, LOSS_COPY.sting.title],
    [2000, LOSS_COPY.heartbreak.title],
    [4000, LOSS_COPY.brutal.title],
  ])('%i gold left behind', (gold, title) => {
    expect(commiseration(gold)?.title).toBe(title);
  });

  test('picks any of the lines for the tier', () => {
    const { lines } = LOSS_COPY.brutal;
    expect(commiseration(9000, () => 0)?.line).toBe(lines[0]);
    expect(commiseration(9000, () => 0.999)?.line).toBe(lines.at(-1));
  });
});

describe('countAt', () => {
  const steps: PayoutStep[] = [
    { kind: 'gold', label: 'a', amount: 100, total: 100 },
    { kind: 'left-behind', label: 'b', amount: -60, total: 40 },
  ];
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
