import { restoreRelease } from '../../constants/release';
import { crewHiringOpen, crewMet } from '../../utils/crewRules';
import { crewMembers } from '../crew';
import { LOCATION_IDS, locationStatus, openLocations } from '../locations';

const env = globalThis as unknown as { __DEV__: boolean; document?: unknown; window?: unknown };

describe('dev builds', () => {
  beforeEach(() => {
    restoreRelease();
    env.__DEV__ = true;
  });

  afterEach(() => {
    env.__DEV__ = false;
    delete env.document;
    delete env.window;
  });

  test('every location is open on a fresh save', () => {
    expect(openLocations(1, false)).toEqual(LOCATION_IDS);
  });

  test('every crew member can be hired on a fresh save', () => {
    expect(crewHiringOpen(1)).toBe(true);
    expect(crewMembers.every(m => crewMet(m, 1, false))).toBe(true);
  });

  test('no location charges a fee', () => {
    jest.isolateModules(() => {
      const { LOCATIONS } = require('../locations') as typeof import('../locations');
      expect(LOCATIONS.every(l => l.entryFee === 0)).toBe(true);
    });
  });

  test('clip replays keep the real unlocks', () => {
    env.document = {};
    env.window = { location: { search: '?clip=42' } };
    expect(openLocations(1, false)).toEqual(['bank']);
    expect(crewHiringOpen(1)).toBe(false);
    expect(crewMembers.some(m => crewMet(m, 1, false))).toBe(false);
  });

  test('release builds keep the real unlocks', () => {
    env.__DEV__ = false;
    expect(openLocations(1, false)).toEqual(['bank']);
    expect(crewHiringOpen(1)).toBe(false);
    expect(crewMembers.some(m => crewMet(m, 1, false))).toBe(false);
    expect(locationStatus('mint', 25, true)).toBe('coming-soon');
  });
});
