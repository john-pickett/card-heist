import { crewMembers } from '../../data/crew';
import { buildRunConfig, getLocation, LOCATIONS, mintRunConfig } from '../../data/locations';
import { releaseFullGame, restoreRelease } from '../../constants/release';
import { CREW_STORIES } from '../../constants/crewStories';
import { crewByMeetLevel, crewMeetLevel, crewMet, crewOnRoster, crewWorksIn, hideoutOpen, nextCrewIntro } from '../crewRules';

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

  test('regular crew are met at their own Notoriety level', () => {
    expect(crewMet(bishop, 5)).toBe(false);
    expect(crewMet(bishop, 6)).toBe(true);
    expect(crewMet(tico, 6)).toBe(false);
    expect(crewMet(tico, 7)).toBe(true);
  });

  test('specialists are met once their location is scouted', () => {
    expect(crewMeetLevel(magpie)).toBe(4);
    expect(crewMet(magpie, 3)).toBe(false);
    expect(crewMet(magpie, 4)).toBe(true);
  });

  test('every regular crew member has a level, and none shares a location unlock level', () => {
    const locationLevels = LOCATIONS.map(l => l.notorietyLevel);
    for (const m of crewMembers.filter(c => !c.locationId)) {
      expect(m.notorietyLevel).toBeGreaterThan(1);
      expect(locationLevels).not.toContain(m.notorietyLevel);
    }
  });

  test('every specialist without art still has a nickname for its placeholder', () => {
    for (const m of crewMembers.filter(c => !c.imageSource)) expect(m.nickname.length).toBeGreaterThan(0);
  });

  test('every regular crew member has a story; specialists are met in their location story', () => {
    for (const m of crewMembers) expect(CREW_STORIES[m.id] !== undefined).toBe(!m.locationId);
  });

  test('crew are listed in the order the ladder meets them', () => {
    const levels = crewByMeetLevel().map(crewMeetLevel);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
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

describe('nextCrewIntro', () => {
  const hasStory = (id: string) => CREW_STORIES[id as keyof typeof CREW_STORIES] !== undefined;

  test('nobody is waiting before the first crew level', () => {
    expect(nextCrewIntro(5, [], [], hasStory)).toBeNull();
  });

  test('the earliest met crew member whose story is unseen comes first', () => {
    expect(nextCrewIntro(12, [], [], hasStory)!.id).toBe('bishop');
    expect(nextCrewIntro(12, ['bishop'], [], hasStory)!.id).toBe('tico');
  });

  test('crew already hired on an old save are skipped', () => {
    expect(nextCrewIntro(7, [], ['bishop'], hasStory)!.id).toBe('tico');
    expect(nextCrewIntro(7, [], ['bishop', 'tico'], hasStory)).toBeNull();
  });

  test('specialists never queue a crew story', () => {
    expect(nextCrewIntro(4, [], [], () => true)).toBeNull();
  });
});

describe('crewMet with held-back locations', () => {
  const velvet = crewMembers.find(m => m.id === 'velvet')!;

  beforeEach(restoreRelease);

  test('specialists from a held-back location are never met', () => {
    expect(crewMet(velvet, 30)).toBe(false);
    expect(crewMet(magpie, 4)).toBe(true);
    expect(crewMet(bishop, 6)).toBe(true);
  });

  test('they are met at their location\'s level once it is released', () => {
    releaseFullGame();
    expect(crewMet(velvet, 7)).toBe(false);
    expect(crewMet(velvet, 8)).toBe(true);
  });
});

describe('crewOnRoster', () => {
  const fingers = crewMembers.find(m => m.id === 'fingers')!;

  test('crew hired before the ladder keep their seat below their meet level', () => {
    expect(crewOnRoster(fingers, 2, ['fingers'])).toBe(true);
  });

  test('crew not hired wait for their level', () => {
    expect(crewOnRoster(fingers, 2, [])).toBe(false);
    expect(crewOnRoster(fingers, crewMeetLevel(fingers), [])).toBe(true);
  });
});
