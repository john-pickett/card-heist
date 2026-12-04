import { CHASE_TRICKS_TO_CATCH, CHASE_TRICKS_TO_ESCAPE } from '../../constants/casinoBalance';
import { useChaseStore } from '../../store/chaseStore';
import { playChase } from '../chaseBot';
import { SKILL_LEVELS, SKILL_PROFILES } from '../profiles';
import { seedGlobalRandom } from '../rng';

describe('chaseBot', () => {
  test.each(SKILL_LEVELS)('%s plays every chase to an ending', skill => {
    const profile = { ...SKILL_PROFILES[skill].chase, samples: Math.min(4, SKILL_PROFILES[skill].chase.samples) };
    for (let seed = 1; seed <= 15; seed++) {
      const restore = seedGlobalRandom(seed);
      useChaseStore.getState().initGame();
      const result = playChase(profile);
      restore();
      if (result.won) expect(result.playerTricks).toBe(CHASE_TRICKS_TO_ESCAPE);
      else expect(result.policeTricks).toBe(CHASE_TRICKS_TO_CATCH);
      expect(result.tricksPlayed).toBe(result.playerTricks + result.policeTricks);
    }
  });

  test('counting beats random play over the same deals', () => {
    const escapes = (strategy: 'random' | 'counting') => {
      let won = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const restore = seedGlobalRandom(seed);
        useChaseStore.getState().initGame();
        if (playChase({ strategy, samples: 8 }).won) won++;
        restore();
      }
      return won;
    };
    expect(escapes('counting')).toBeGreaterThan(escapes('random'));
  });
});
