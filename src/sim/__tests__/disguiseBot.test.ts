import { useDisguiseStore } from '../../store/disguiseStore';
import { Card, Rank, Suit } from '../../types/card';
import { installSimClock, SimClock } from '../clock';
import { lineEstimate, playDisguise } from '../disguiseBot';
import { DisguiseProfile, SKILL_LEVELS, SKILL_PROFILES } from '../profiles';
import { seedGlobalRandom } from '../rng';

const SUIT: Record<string, Suit> = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const card = (spec: string): Card => {
  const rank = spec.slice(0, -1) as Rank;
  const suit = SUIT[spec.slice(-1)];
  return { rank, suit, id: `${rank}-${suit}` };
};
const line = (spec: string) => (spec ? spec.split(' ').map(card) : []);

let clock: SimClock;
beforeEach(() => {
  clock = installSimClock();
});
afterEach(() => clock.restore());

function play(profile: DisguiseProfile, seed: number) {
  const restore = seedGlobalRandom(seed);
  try {
    useDisguiseStore.getState().initGame();
    return playDisguise(profile, clock);
  } finally {
    restore();
  }
}

describe('disguiseBot', () => {
  test('a pair is worth more than a dead line, and a flush draw grows with each card', () => {
    expect(lineEstimate(line('9s 9h'))).toBeGreaterThan(lineEstimate(line('2s 9h')));
    expect(lineEstimate(line('2h 9h 5h'))).toBeGreaterThan(lineEstimate(line('2h 9h')));
    expect(lineEstimate(line('2h 9h 5h Jh Kh'))).toBe(20);
    expect(lineEstimate([])).toBe(0);
  });

  test.each(SKILL_LEVELS)('%s fills the grid before the clock runs out', skill => {
    for (let seed = 1; seed <= 10; seed++) {
      const result = play(SKILL_PROFILES[skill].disguise, seed);
      expect(result.completed).toBe(true);
      expect(useDisguiseStore.getState().grid.every(cell => cell !== null)).toBe(true);
      expect(result.elapsedMs).not.toBeNull();
    }
  });

  test('a slow player is spotted when the clock runs out', () => {
    const result = play({ strategy: 'greedy', mistakeChance: 0, placeMs: 10_000 }, 1);
    expect(result.timedOut).toBe(true);
    expect(result.completed).toBe(false);
  });

  test('greedy placement outscores random placement over the same deals', () => {
    let greedy = 0;
    let random = 0;
    for (let seed = 1; seed <= 40; seed++) {
      greedy += play({ strategy: 'greedy', mistakeChance: 0, placeMs: 1_000 }, seed).score;
      random += play({ strategy: 'random', mistakeChance: 0, placeMs: 1_000 }, seed).score;
    }
    expect(greedy).toBeGreaterThan(random);
  });
});
