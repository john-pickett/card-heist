import { useInventoryStore } from '../../store/inventoryStore';
import { useTripwiresStore } from '../../store/tripwiresStore';
import { tripwiresBaseBonus } from '../../utils/tripwiresRules';
import { installSimClock, SimClock } from '../clock';
import { SKILL_LEVELS, SKILL_PROFILES, TripwiresProfile } from '../profiles';
import { seedGlobalRandom } from '../rng';
import { playTripwires } from '../tripwiresBot';

let clock: SimClock;

function play(profile: TripwiresProfile, seed: number, crew: string[] = []) {
  const restore = seedGlobalRandom(seed);
  try {
    useTripwiresStore.getState().initGame(crew);
    return playTripwires(profile, clock);
  } finally {
    restore();
  }
}

describe('tripwiresBot', () => {
  beforeEach(() => {
    useInventoryStore.setState({ items: [] });
    clock = installSimClock();
  });
  afterEach(() => clock.restore());

  test.each(SKILL_LEVELS)('%s plays every act to an ending', skill => {
    for (let seed = 1; seed <= 15; seed++) {
      const result = play(SKILL_PROFILES[skill].tripwires, seed);
      expect(['done', 'timeout']).toContain(useTripwiresStore.getState().phase);
      expect(result.timedOut).toBe(useTripwiresStore.getState().phase === 'timeout');
      expect(result.cleared).toBeGreaterThanOrEqual(result.sensors);
    }
  });

  test('planning ahead earns more than clearing at random', () => {
    const bonus = (profile: TripwiresProfile) => {
      let total = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const result = play(profile, seed);
        total += tripwiresBaseBonus(result.score, result.sensors);
      }
      return total;
    };
    const pace = { actionMs: 1_200, missChance: 0 };
    expect(bonus({ strategy: 'planner', ...pace })).toBeGreaterThan(bonus({ strategy: 'random', ...pace }));
  });

  test('a slow player runs into the clock', () => {
    const result = play({ strategy: 'greedy', actionMs: 5_000, missChance: 0 }, 3);
    expect(result.timedOut).toBe(true);
  });

  test('the bot spends its tools', () => {
    useInventoryStore.setState({
      items: [
        { itemId: 'thermal-goggles', quantity: 1 },
        { itemId: 'false-alarm', quantity: 1 },
      ],
    });
    const result = play({ strategy: 'greedy', actionMs: 3_000, missChance: 0 }, 5);
    expect(result.toolsUsed).toEqual(expect.arrayContaining(['thermal-goggles', 'false-alarm']));
  });
});
