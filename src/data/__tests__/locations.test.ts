import {
  ACT1_VARIANTS,
  ACT2_VARIANTS,
  ACT3_VARIANTS,
  BANK_RUN,
  BUILT_VARIANTS,
  buildRunConfig,
  getLocation,
  isLocationPlayable,
  LOCATION_IDS,
  LOCATIONS,
  locationStatus,
  mintRunConfig,
  rollMintJob,
  scoutMintJob,
  openLocations,
} from '../locations';
import { isLocationReleased, RELEASED_LOCATIONS, releaseFullGame, restoreRelease } from '../../constants/release';

import { getJobModifier } from '../jobModifiers';

const ALL_VARIANTS = [...ACT1_VARIANTS, ...ACT2_VARIANTS, ...ACT3_VARIANTS];

describe('locations', () => {
  test('ladder order: notoriety, fee and payout all rise', () => {
    for (let i = 1; i < LOCATIONS.length; i++) {
      const prev = LOCATIONS[i - 1];
      const cur = LOCATIONS[i];
      expect(cur.notorietyLevel).toBeGreaterThan(prev.notorietyLevel);
      expect(cur.entryFee).toBeGreaterThan(prev.entryFee);
      expect(cur.payoutMultiplier).toBeGreaterThan(prev.payoutMultiplier);
    }
  });

  test('the Bank is free, level 1 and pays 1x', () => {
    const bank = getLocation('bank');
    expect(bank.notorietyLevel).toBe(1);
    expect(bank.entryFee).toBe(0);
    expect(bank.payoutMultiplier).toBe(1);
  });

  test('every non-Mint variant belongs to exactly one fixed location', () => {
    const fixed = LOCATIONS.filter(l => l.id !== 'mint');
    for (const [act, all] of [['act1', ACT1_VARIANTS], ['act2', ACT2_VARIANTS], ['act3', ACT3_VARIANTS]] as const) {
      const used = fixed.flatMap(l => l.variantPool[act] as string[]);
      expect(used.sort()).toEqual([...all].sort());
    }
  });

  test('The Mint pools every variant', () => {
    const mint = getLocation('mint');
    expect(mint.variantPool.act1).toEqual(ACT1_VARIANTS);
    expect(mint.variantPool.act2).toEqual(ACT2_VARIANTS);
    expect(mint.variantPool.act3).toEqual(ACT3_VARIANTS);
  });

  test('getLocation throws on an unknown id', () => {
    expect(() => getLocation('moon' as never)).toThrow(/Unknown location/);
  });

  test('every location is playable', () => {
    expect(ALL_VARIANTS.every(v => BUILT_VARIANTS.has(v))).toBe(true);
    expect(LOCATION_IDS.filter(isLocationPlayable)).toEqual(['bank', 'jewelry', 'casino', 'museum', 'mint']);
  });

  test('the Mint opens at L25 and rolls a job with heat', () => {
    expect(locationStatus('mint', 24, true)).toBe('locked');
    expect(locationStatus('mint', 25, true)).toBe('open');
    expect(buildRunConfig('mint', () => 0)).toEqual({
      locationId: 'mint',
      act1: 'sneak-in',
      act2: 'crack-the-vaults',
      act3: 'escape',
      modifiers: ['silent-alarm'],
    });
  });

  test('rollMintJob picks a game per act from every game, and a modifier on one of them', () => {
    let state = 1;
    const random = () => {
      state = (state * 16807) % 2147483647;
      return state / 2147483647;
    };
    for (let i = 0; i < 200; i++) {
      const job = rollMintJob(random);
      expect(ACT1_VARIANTS).toContain(job.act1);
      expect(ACT2_VARIANTS).toContain(job.act2);
      expect(ACT3_VARIANTS).toContain(job.act3);
      expect([job.act1, job.act2, job.act3]).toContain(getJobModifier(job.modifier).variant);
    }
  });

  test('scoutMintJob swaps one act for a different game and keeps the heat elsewhere', () => {
    const job = { act1: 'tripwires', act2: 'tumblers', act3: 'the-chase', modifier: 'trimmed-deck' } as const;
    for (const r of [0, 0.4, 0.99]) {
      const scouted = scoutMintJob(job, 'act1', () => r);
      expect(scouted.act1).not.toBe('tripwires');
      expect(ACT1_VARIANTS).toContain(scouted.act1);
      expect(scouted).toMatchObject({ act2: 'tumblers', act3: 'the-chase', modifier: 'trimmed-deck' });
    }
  });

  test('scoutMintJob rerolls the heat when it was on the scouted act', () => {
    const job = { act1: 'tripwires', act2: 'tumblers', act3: 'the-chase', modifier: 'trimmed-deck' } as const;
    const scouted = scoutMintJob(job, 'act2', () => 0);
    expect(scouted.act2).toBe('crack-the-vaults');
    expect([scouted.act1, scouted.act2, scouted.act3]).toContain(getJobModifier(scouted.modifier).variant);
    expect(scouted.modifier).not.toBe('trimmed-deck');
  });

  test('the Mint plays the job it is given', () => {
    const job = { act1: 'tripwires', act2: 'tumblers', act3: 'the-chase', modifier: 'trimmed-deck' } as const;
    expect(mintRunConfig(job)).toEqual({
      locationId: 'mint', act1: 'tripwires', act2: 'tumblers', act3: 'the-chase', modifiers: ['trimmed-deck'],
    });
    expect(buildRunConfig('mint', () => 0, job)).toEqual(mintRunConfig(job));
  });

  test('only the Mint rolls a job modifier', () => {
    for (const id of LOCATION_IDS.filter(id => id !== 'mint')) expect(buildRunConfig(id).modifiers).toBeUndefined();
  });

  test('the Mint costs 4,000 to enter and pays 6x', () => {
    expect(getLocation('mint').entryFee).toBe(4_000);
    expect(getLocation('mint').payoutMultiplier).toBe(6);
  });

  test('locationStatus: locked below the level, coming soon until built, else open', () => {
    expect(locationStatus('bank', 1, true)).toBe('open');
    expect(locationStatus('jewelry', 4, true)).toBe('locked');
    expect(locationStatus('jewelry', 5, true)).toBe('open');
    expect(locationStatus('casino', 11, true)).toBe('locked');
    expect(locationStatus('casino', 12, true)).toBe('open');
    expect(locationStatus('museum', 17, true)).toBe('locked');
    expect(locationStatus('museum', 18, true)).toBe('open');
    expect(locationStatus('mint', 24, true)).toBe('locked');
    expect(locationStatus('mint', 25, true)).toBe('open');
  });

  test('openLocations lists what the player can run', () => {
    expect(openLocations(1, true)).toEqual(['bank']);
    expect(openLocations(4, true)).toEqual(['bank']);
    expect(openLocations(5, true)).toEqual(['bank', 'jewelry']);
    expect(openLocations(12, true)).toEqual(['bank', 'jewelry', 'casino']);
    expect(openLocations(18, true)).toEqual(['bank', 'jewelry', 'casino', 'museum']);
    expect(openLocations(24, true)).toEqual(['bank', 'jewelry', 'casino', 'museum']);
    expect(openLocations(25, true)).toEqual(['bank', 'jewelry', 'casino', 'museum', 'mint']);
  });

  test('risk stars rise with the ladder', () => {
    expect(LOCATIONS.map(l => l.riskStars)).toEqual([1, 2, 3, 4, 5]);
  });

  test('the Bank run uses the original three games', () => {
    expect(BANK_RUN).toEqual({ locationId: 'bank', act1: 'sneak-in', act2: 'crack-the-vaults', act3: 'escape' });
    expect(buildRunConfig('bank', () => 0.99)).toEqual(BANK_RUN);
  });

  test('the Museum always runs its own three games', () => {
    expect(buildRunConfig('museum')).toEqual({ locationId: 'museum', act1: 'tripwires', act2: 'combination', act3: 'sewer-tunnels' });
  });

  test('the Jewelry Store always runs its own three games', () => {
    expect(buildRunConfig('jewelry')).toEqual({ locationId: 'jewelry', act1: 'showroom', act2: 'jewel-cases', act3: 'rooftop-run' });
  });

  test('every built variant is a real variant id', () => {
    const all = new Set<string>([...ACT1_VARIANTS, ...ACT2_VARIANTS, ...ACT3_VARIANTS]);
    for (const v of BUILT_VARIANTS) expect(all.has(v)).toBe(true);
  });
});

describe('release gate', () => {
  beforeEach(restoreRelease);

  test('this release opens the Bank, the Jewelers and the Casino', () => {
    expect(RELEASED_LOCATIONS).toEqual(['bank', 'jewelry', 'casino']);
    expect(openLocations(30, true)).toEqual(['bank', 'jewelry', 'casino']);
  });

  test('held-back locations stay locked below their level, then show as coming soon', () => {
    expect(locationStatus('museum', 17, true)).toBe('locked');
    expect(locationStatus('museum', 18, true)).toBe('coming-soon');
    expect(locationStatus('mint', 25, true)).toBe('coming-soon');
    expect(locationStatus('jewelry', 5, true)).toBe('open');
  });

  test('held-back locations are still built and playable for the sim', () => {
    expect(isLocationReleased('museum')).toBe(false);
    expect(isLocationPlayable('museum')).toBe(true);
  });

  test('the full game opens every location, and restoring goes back to the release', () => {
    releaseFullGame();
    expect(locationStatus('mint', 25, true)).toBe('open');
    restoreRelease();
    expect(locationStatus('mint', 25, true)).toBe('coming-soon');
  });
});

describe('the Hideout requirement', () => {
  test('the Casino and everything past it wait for the Hideout', () => {
    expect(openLocations(30, false)).toEqual(['bank', 'jewelry']);
    expect(locationStatus('casino', 12, false)).toBe('needs-hideout');
    expect(locationStatus('casino', 12, true)).toBe('open');
  });

  test('a location below its level reads as locked, not as needing the Hideout', () => {
    expect(locationStatus('casino', 11, false)).toBe('locked');
  });

  test('a held-back location says coming soon, never buy the Hideout', () => {
    restoreRelease();
    expect(locationStatus('museum', 18, false)).toBe('coming-soon');
  });
});
