import { TIP_MIN_GAP } from '../../constants/tipBalance';
import { advanceTips, bestOpenLocation, NO_TIPS, recentPayouts, tipBonus, tipCandidates, tipPayout } from '../tips';

const always = () => 0;
const never = () => 0.99;

describe('tips', () => {
  test('no tips while the Bank is the only open location', () => {
    expect(tipCandidates(1, true)).toEqual([]);
    expect(advanceTips({ tip: null, heistsSinceTip: 10 }, 3, true, [], always)).toEqual({ tip: null, upcoming: null, heistsSinceTip: 10 });
  });

  test('once the Jewelry Store opens, the Bank is the step back', () => {
    expect(bestOpenLocation(5, true)).toBe('jewelry');
    expect(tipCandidates(5, true)).toEqual(['bank']);
  });

  test('bonus never drops below the best open location floor', () => {
    expect(tipBonus(5, true, [])).toBe(1_500);
    expect(tipBonus(5, true, [200, 300, 400])).toBe(1_500);
  });

  test('bonus is the median recent payout, rounded to 250', () => {
    expect(tipBonus(5, true, [6_100, 100, 4_000, 5_000, 9_000])).toBe(5_000);
    expect(tipBonus(5, true, [4_000, 5_000])).toBe(4_500);
  });

  test('a rolled tip uses recent payouts', () => {
    expect(advanceTips({ tip: null, heistsSinceTip: 5 }, 5, true, [6_000], always).upcoming).toEqual({ locationId: 'bank', bonus: 6_000 });
  });

  test('recent payouts: the last 10 heists, without tip gold', () => {
    const records = Array.from({ length: 12 }, (_, i) => ({ totalGold: i * 100 }));
    expect(recentPayouts(records)).toEqual([200, 300, 400, 500, 600, 700, 800, 900, 1_000, 1_100]);
    expect(recentPayouts([{ totalGold: 2_000, tipBonus: 1_500 }])).toEqual([500]);
  });

  test('no tip rolls until the gap has passed', () => {
    let state = NO_TIPS;
    for (let i = 1; i < TIP_MIN_GAP; i++) {
      state = advanceTips(state, 5, true, [], always);
      expect(state).toEqual({ tip: null, upcoming: null, heistsSinceTip: i });
    }
    expect(advanceTips(state, 5, true, [], always).upcoming).toEqual({ locationId: 'bank', bonus: 1_500 });
  });

  test('a rolled tip is upcoming for a heist, then goes live', () => {
    const rolled = advanceTips({ tip: null, heistsSinceTip: 5 }, 5, true, [], always);
    expect(rolled.tip).toBeNull();
    const live = advanceTips(rolled, 5, true, [], always);
    expect(live.tip).toEqual({ locationId: 'bank', bonus: 1_500 });
    expect(live.upcoming).toBeNull();
  });

  test('a tip goes live 3 heists after the last one at the earliest, as before tips rolled ahead', () => {
    let state = advanceTips({ tip: { locationId: 'bank', bonus: 1_500 }, heistsSinceTip: 4 }, 5, true, [], always);
    let heists = 0;
    while (!state.tip) {
      state = advanceTips(state, 5, true, [], always);
      heists++;
    }
    expect(heists).toBe(3);
  });

  test('saves from before upcoming tips still roll', () => {
    expect(advanceTips({ tip: null, heistsSinceTip: 5 }, 5, true, [], always).upcoming).not.toBeNull();
  });

  test('after the gap, the roll can still miss', () => {
    expect(advanceTips({ tip: null, heistsSinceTip: 5 }, 5, true, [], never)).toEqual({ tip: null, upcoming: null, heistsSinceTip: 6 });
  });

  test('a tip lasts one heist, then the gap starts over', () => {
    const state = { tip: { locationId: 'bank' as const, bonus: 1_500 }, heistsSinceTip: 4 };
    expect(advanceTips(state, 5, true, [], always)).toEqual(NO_TIPS);
  });

  test('pays only on an escape at the tipped location', () => {
    const tip = { locationId: 'bank' as const, bonus: 1_500 };
    expect(tipPayout(tip, 'bank', true)).toBe(1_500);
    expect(tipPayout(tip, 'bank', false)).toBe(0);
    expect(tipPayout(tip, 'jewelry', true)).toBe(0);
    expect(tipPayout(null, 'bank', true)).toBe(0);
  });
});

describe('tips without the Hideout', () => {
  test('the Casino never counts as the best open location, so the Jewelers get no tip', () => {
    expect(bestOpenLocation(12, false)).toBe('jewelry');
    expect(tipCandidates(12, false)).toEqual(['bank']);
    expect(tipCandidates(12, true)).toEqual(['bank', 'jewelry']);
  });
});
