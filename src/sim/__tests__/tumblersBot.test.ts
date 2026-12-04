import { useTumblersStore } from '../../store/tumblersStore';
import { SKILL_LEVELS, SKILL_PROFILES, TumblersProfile } from '../profiles';
import { seedGlobalRandom } from '../rng';
import { playTumblers } from '../tumblersBot';

function play(profile: TumblersProfile, seed: number) {
  const restore = seedGlobalRandom(seed);
  try {
    useTumblersStore.getState().initGame();
    return playTumblers(profile);
  } finally {
    restore();
  }
}

describe('tumblersBot', () => {
  test.each(SKILL_LEVELS)('%s closes every safe', skill => {
    for (let seed = 1; seed <= 20; seed++) {
      const result = play(SKILL_PROFILES[skill].tumblers, seed);
      expect(useTumblersStore.getState().phase).toBe('done');
      expect(useTumblersStore.getState().safes.every(s => s.status !== 'open')).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(0);
    }
  });

  test('perfect play earns more than the simple rule over the same deals', () => {
    let optimal = 0;
    let oneStep = 0;
    for (let seed = 1; seed <= 300; seed++) {
      optimal += play({ strategy: 'optimal', bankAt: 0 }, seed).score;
      oneStep += play({ strategy: 'one-step', bankAt: 0 }, seed).score;
    }
    expect(optimal).toBeGreaterThan(oneStep);
  });
});
