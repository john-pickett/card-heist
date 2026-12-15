import { WHATS_NEW, WHATS_NEW_1_1, whatsNewItems } from '../../constants/whatsNew';
import { getLocation } from '../../data/locations';
import { featureReleased, isLocationReleased, restoreRelease } from '../../constants/release';
import { crewMembers } from '../../data/crew';
import { expo } from '../../../app.json';

const ALL = { cloudSaves: true, obolStore: true };
const NONE = { cloudSaves: false, obolStore: false };

describe("What's New", () => {
  beforeEach(() => restoreRelease());

  test('matches the app version', () => {
    expect(expo.version.startsWith(`${WHATS_NEW.version}.`)).toBe(true);
  });

  test('names the Casino and the level that opens it', () => {
    const casino = getLocation('casino');
    expect(isLocationReleased('casino')).toBe(true);
    expect(WHATS_NEW.items.find(i => i.heading === casino.name)?.text).toContain(`Level ${casino.notorietyLevel}`);
  });

  test('names every released specialist across the two releases', () => {
    const text = whatsNewItems(true, ALL).map(i => i.text).join(' ');
    crewMembers
      .filter(m => m.locationId && isLocationReleased(m.locationId))
      .forEach(m => expect(text).toContain(m.nickname));
  });

  test('only promises features this release ships', () => {
    expect(featureReleased('hideoutRooms')).toBe(true);
    expect(featureReleased('trophyRoom')).toBe(true);
  });

  test('players who skipped 1.1 also get its news', () => {
    expect(whatsNewItems(false, NONE)).toEqual(WHATS_NEW.items);
    expect(whatsNewItems(true, NONE)).toEqual([...WHATS_NEW.items, ...WHATS_NEW_1_1]);
  });

  test('cloud saves and the Obol store are only news when the build has them', () => {
    const headings = (has: typeof ALL) => whatsNewItems(false, has).map(i => i.heading);
    expect(headings(NONE)).not.toContain('More Obols');
    expect(headings(ALL)).toEqual(expect.arrayContaining(['Back Up Your Progress', 'More Obols']));
  });
});
