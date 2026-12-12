import { FIXERS_CALL_PRICE, SCOUT_THE_JOB_PRICE } from '../../constants/mintBalance';
import { RunConfig } from '../../types/location';
import { HeistResult } from '../heist';
import { mintJobValue, mintJobValuesFrom } from '../mintJobs';
import { resetAccount, takeMintJob } from '../modes';
import { useHistoryStore } from '../../store/historyStore';
import { useMintStore } from '../../store/mintStore';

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

  test('takeMintJob calls the Fixer, then scouts the weakest act, before paying for rerolls', () => {
    resetAccount();
    useHistoryStore.setState({ lifetimeGold: 100_000 });
    useMintStore.setState({ job: { act1: 'tripwires', act2: 'tumblers', act3: 'escape', modifier: 'trimmed-deck' }, fixerCalled: false, scouted: false });
    // Every job looks poor, so the bot reworks until it runs out of services and affordable rerolls
    const values = { games: { 'sneak-in': -5_000, showroom: -5_000, disguise: -5_000, tripwires: -5_000 }, modifiers: {} };
    const taken = takeMintJob({ rerollBelow: 0, maxPrice: 1_000 }, values, 4_000, () => 0.5);
    expect(taken).toMatchObject({ fixerCalls: 1, scouts: 1, rerolls: 2, rerollGold: FIXERS_CALL_PRICE + SCOUT_THE_JOB_PRICE + 1_500 });
  });

  test('takeMintJob skips a service its policy turns off', () => {
    resetAccount();
    useHistoryStore.setState({ lifetimeGold: 100_000 });
    useMintStore.setState({ job: { act1: 'tripwires', act2: 'tumblers', act3: 'escape', modifier: 'trimmed-deck' }, fixerCalled: false, scouted: false });
    const values = { games: { 'sneak-in': -5_000, showroom: -5_000, disguise: -5_000, tripwires: -5_000 }, modifiers: {} };
    const taken = takeMintJob({ rerollBelow: 0, maxPrice: 1_000, fixer: false, scout: false }, values, 4_000, () => 0.5);
    expect(taken).toMatchObject({ fixerCalls: 0, scouts: 0, rerolls: 2, rerollGold: 1_500 });
  });

  test('takeMintJob keeps a good job as it is', () => {
    resetAccount();
    useMintStore.setState({ job: { act1: 'tripwires', act2: 'tumblers', act3: 'escape', modifier: 'trimmed-deck' } });
    const taken = takeMintJob({ rerollBelow: -800, maxPrice: 1_000 }, { games: {}, modifiers: {} }, 4_000, () => 0.5);
    expect(taken).toMatchObject({ fixerCalls: 0, scouts: 0, rerolls: 0, rerollGold: 0 });
    expect(taken.job.act1).toBe('tripwires');
  });
});
