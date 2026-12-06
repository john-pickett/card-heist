import { useInventoryStore } from '../../store/inventoryStore';
import { useSewerTunnelsStore } from '../../store/sewerTunnelsStore';
import { SKILL_LEVELS, SKILL_PROFILES, SewerProfile } from '../profiles';
import { seedGlobalRandom } from '../rng';
import { playSewerTunnels } from '../sewerBot';

function play(profile: SewerProfile, seed: number, crew: string[] = []) {
  const restore = seedGlobalRandom(seed);
  try {
    useSewerTunnelsStore.getState().initGame(crew);
    return playSewerTunnels(profile);
  } finally {
    restore();
  }
}

describe('sewerBot', () => {
  beforeEach(() => useInventoryStore.setState({ items: [] }));

  test.each(SKILL_LEVELS)('%s plays every run to an ending', skill => {
    for (let seed = 1; seed <= 15; seed++) {
      const result = play(SKILL_PROFILES[skill].sewer, seed);
      expect(useSewerTunnelsStore.getState().phase).not.toBe('playing');
      expect(result.won).toBe(useSewerTunnelsStore.getState().phase === 'won');
      if (result.won) expect(result.closestGap).toBeGreaterThan(0);
    }
  });

  test('searching ahead escapes more often than careless play over the same deals', () => {
    const escapes = (profile: SewerProfile) => {
      let won = 0;
      for (let seed = 1; seed <= 60; seed++) if (play(profile, seed).won) won++;
      return won;
    };
    expect(escapes(SKILL_PROFILES.expert.sewer)).toBeGreaterThan(escapes(SKILL_PROFILES.novice.sewer));
  });

  test('the bot spends its getaway tools', () => {
    useInventoryStore.setState({
      items: [
        { itemId: 'ex-machina', quantity: 1 },
        { itemId: 'smoke-bomb', quantity: 1 },
      ],
    });
    const result = play(SKILL_PROFILES.average.sewer, 4);
    expect(result.toolsUsed).toEqual(expect.arrayContaining(['ex-machina', 'smoke-bomb']));
  });
});
