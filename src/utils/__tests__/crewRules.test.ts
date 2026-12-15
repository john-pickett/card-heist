import { crewMembers } from '../../data/crew';
import { buildRunConfig, getLocation, LOCATIONS, mintRunConfig } from '../../data/locations';
import { releaseFullGame, restoreRelease } from '../../constants/release';
import { CREW_STORIES } from '../../constants/crewStories';
import { CREW_HIRE_LEVEL, crewByMeetLevel, crewHiringOpen, crewMeetLevel, crewMet, crewOnRoster, crewWorksIn, hideoutOpen } from '../crewRules';

const magpie = crewMembers.find(m => m.id === 'magpie')!;
const tico = crewMembers.find(m => m.id === 'tico')!;
const bishop = crewMembers.find(m => m.id === 'bishop')!;

describe('crewRules', () => {
  const runAt = (id: 'bank' | 'jewelry') => buildRunConfig(id, () => 0);
  const mintJob = (act1: 'showroom' | 'sneak-in') =>
    mintRunConfig({ act1, act2: 'tumblers', act3: 'escape', modifier: 'trimmed-deck' });

  test('regular crew work every job, the Mint included', () => {
    expect(crewWorksIn(tico, runAt('bank'))).toBe(true);
    expect(crewWorksIn(tico, runAt('jewelry'))).toBe(true);
    expect(crewWorksIn(tico, mintJob('sneak-in'))).toBe(true);
  });

  test('specialists work their own location', () => {
    expect(crewWorksIn(magpie, runAt('jewelry'))).toBe(true);
    expect(crewWorksIn(magpie, runAt('bank'))).toBe(false);
  });

  test('at the Mint a specialist joins only when their game is rolled', () => {
    expect(crewWorksIn(magpie, mintJob('showroom'))).toBe(true);
    expect(crewWorksIn(magpie, mintJob('sneak-in'))).toBe(false);
  });

  test("every specialist's game belongs to their home location", () => {
    for (const m of crewMembers.filter(c => c.locationId)) {
      const { act1, act2, act3 } = getLocation(m.locationId!).variantPool;
      expect([...act1, ...act2, ...act3]).toContain(m.variant);
    }
    for (const m of crewMembers.filter(c => !c.locationId)) expect(m.variant).toBeUndefined();
  });

  test('hiring opens at level 8', () => {
    expect(CREW_HIRE_LEVEL).toBe(8);
    expect(crewHiringOpen(7)).toBe(false);
    expect(crewHiringOpen(8)).toBe(true);
  });

  test('every regular crew member is for hire from the Notary\'s letter on', () => {
    for (const m of crewMembers.filter(c => !c.locationId)) {
      expect(crewMet(m, CREW_HIRE_LEVEL - 1, true)).toBe(false);
      expect(crewMet(m, CREW_HIRE_LEVEL, true)).toBe(true);
    }
  });

  test('specialists wait for the letter even when their location opened earlier', () => {
    expect(getLocation('jewelry').notorietyLevel).toBeLessThan(CREW_HIRE_LEVEL);
    expect(crewMeetLevel(magpie)).toBe(CREW_HIRE_LEVEL);
    expect(crewMet(magpie, 7, true)).toBe(false);
    expect(crewMet(magpie, 8, true)).toBe(true);
  });

  test('specialists from a later location wait for it to be scouted', () => {
    const velvet = crewMembers.find(m => m.id === 'velvet')!;
    expect(crewMeetLevel(velvet)).toBe(getLocation('casino').notorietyLevel);
    for (const l of LOCATIONS) expect(l.notorietyLevel === 1 || l.notorietyLevel !== CREW_HIRE_LEVEL).toBe(true);
  });

  test('Casino specialists wait for the Hideout; Jewelers specialists do not', () => {
    const velvet = crewMembers.find(m => m.id === 'velvet')!;
    expect(crewMet(velvet, 12, false)).toBe(false);
    expect(crewMet(velvet, 12, true)).toBe(true);
    expect(crewMet(magpie, 12, false)).toBe(true);
  });

  test('every specialist without art still has a nickname for its placeholder', () => {
    for (const m of crewMembers.filter(c => !c.imageSource)) expect(m.nickname.length).toBeGreaterThan(0);
  });

  test('every crew member this release can hire has a story', () => {
    restoreRelease();
    const hireable = crewMembers.filter(m => crewMet(m, 99, true));
    releaseFullGame();
    expect(hireable.map(m => m.id)).toEqual(expect.arrayContaining(['magpie', 'morrow', 'spider', 'velvet', 'whisper', 'wheels']));
    for (const m of hireable) expect(CREW_STORIES[m.id]).toBeDefined();
  });

  test('crew are listed in the order the ladder meets them, cheapest first within a level', () => {
    const list = crewByMeetLevel();
    const levels = list.map(crewMeetLevel);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(list.slice(0, 3).map(m => m.id)).toEqual(['knuckles', 'tico', 'magpie']);
  });
});

describe('hideoutOpen', () => {
  test('opens at level 2', () => {
    expect(hideoutOpen(1)).toBe(false);
    expect(hideoutOpen(2)).toBe(true);
  });

  test('a Hideout bought with gold on an old save stays open', () => {
    expect(hideoutOpen(1, true)).toBe(true);
  });
});

describe('crewMet with held-back locations', () => {
  const lacey = crewMembers.find(m => m.id === 'lacey')!;

  beforeEach(restoreRelease);

  test('specialists from a held-back location are never met', () => {
    expect(crewMet(lacey, 30, true)).toBe(false);
    expect(crewMet(magpie, 8, true)).toBe(true);
    expect(crewMet(bishop, 8, true)).toBe(true);
  });

  test('they are met at their location\'s level once it is released', () => {
    releaseFullGame();
    expect(crewMet(lacey, 17, true)).toBe(false);
    expect(crewMet(lacey, 18, true)).toBe(true);
  });
});

describe('crewOnRoster', () => {
  const fingers = crewMembers.find(m => m.id === 'fingers')!;

  test('crew hired before the ladder keep their seat below their meet level', () => {
    expect(crewOnRoster(fingers, 2, true, ['fingers'])).toBe(true);
  });

  test('crew not hired wait for their level', () => {
    expect(crewOnRoster(fingers, 2, true, [])).toBe(false);
    expect(crewOnRoster(fingers, crewMeetLevel(fingers), true, [])).toBe(true);
  });
});
