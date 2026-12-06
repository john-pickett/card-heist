import { useCombinationStore } from '../../store/combinationStore';
import { useInventoryStore } from '../../store/inventoryStore';
import { playCombination } from '../combinationBot';
import { CombinationProfile, SKILL_LEVELS, SKILL_PROFILES } from '../profiles';
import { seedGlobalRandom } from '../rng';

function play(profile: CombinationProfile, seed: number, crew: string[] = []) {
  const restore = seedGlobalRandom(seed);
  try {
    useCombinationStore.getState().initGame(crew);
    return playCombination(profile);
  } finally {
    restore();
  }
}

describe('combinationBot', () => {
  beforeEach(() => useInventoryStore.setState({ items: [] }));

  test.each(SKILL_LEVELS)('%s plays every act to an ending', skill => {
    for (let seed = 1; seed <= 6; seed++) {
      const result = play(SKILL_PROFILES[skill].combination, seed);
      expect(useCombinationStore.getState().phase).toBe('done');
      expect(result.cracked === 3 || result.poolLeft === 0).toBe(true);
    }
  });

  test('guessing codes that fit every clue beats ignoring the yellow clues', () => {
    const loot = (profile: CombinationProfile) => {
      let total = 0;
      for (let seed = 1; seed <= 30; seed++) total += play(profile, seed).loot;
      return total;
    };
    expect(loot({ strategy: 'consistent', slipChance: 0 })).toBeGreaterThan(loot({ strategy: 'greens-only', slipChance: 0 }));
  });

  test('the bot spends its tools on the richest vault', () => {
    useInventoryStore.setState({
      items: [
        { itemId: 'uv-lamp', quantity: 1 },
        { itemId: 'smudge-powder', quantity: 1 },
        { itemId: 'practice-run', quantity: 1 },
      ],
    });
    const result = play(SKILL_PROFILES.average.combination, 2);
    expect(result.toolsUsed).toEqual(['uv-lamp', 'smudge-powder', 'practice-run']);
  });
});
