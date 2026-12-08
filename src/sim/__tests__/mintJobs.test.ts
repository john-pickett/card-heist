import { RunConfig } from '../../types/location';
import { HeistResult } from '../heist';
import { mintJobValue, mintJobValuesFrom } from '../mintJobs';

function result(run: Omit<RunConfig, 'locationId'>, payoutGold: number): HeistResult {
  return { run: { locationId: 'mint', ...run }, payoutGold } as HeistResult;
}

describe('mintJobs', () => {
  const results = [
    result({ act1: 'sneak-in', act2: 'tumblers', act3: 'escape', modifiers: ['silent-alarm'] }, 6_000),
    result({ act1: 'tripwires', act2: 'tumblers', act3: 'escape', modifiers: ['trimmed-deck'] }, 4_000),
  ];

  test('values each game and modifier as its average payout against the overall average', () => {
    const values = mintJobValuesFrom(results);
    expect(values.games['sneak-in']).toBe(1_000);
    expect(values.games.tripwires).toBe(-1_000);
    expect(values.games.tumblers).toBe(0);
    expect(values.modifiers['silent-alarm']).toBe(1_000);
    expect(values.modifiers['trimmed-deck']).toBe(-1_000);
  });

  test('a job is worth the sum of its games and modifier; unknown ones count as average', () => {
    const values = mintJobValuesFrom(results);
    expect(mintJobValue({ act1: 'tripwires', act2: 'tumblers', act3: 'escape', modifier: 'trimmed-deck' }, values)).toBe(-2_000);
    expect(mintJobValue({ act1: 'disguise', act2: 'combination', act3: 'the-chase', modifier: 'spotter' }, values)).toBe(0);
  });
});
