import { WHATS_NEW, WHATS_NEW_1_1, whatsNewItems } from '../../constants/whatsNew';
import { getLocation } from '../../data/locations';
import { featureReleased, isLocationReleased, restoreRelease } from '../../constants/release';
import { crewMembers } from '../../data/crew';
import { expo } from '../../../app.json';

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
    const text = whatsNewItems(true).map(i => i.text).join(' ');
    crewMembers
      .filter(m => m.locationId && isLocationReleased(m.locationId))
      .forEach(m => expect(text).toContain(m.nickname));
  });

  test('only promises features this release ships', () => {
    expect(featureReleased('hideoutRooms')).toBe(true);
    expect(featureReleased('trophyRoom')).toBe(true);
  });

  test('players who skipped 1.1 also get its news', () => {
    expect(whatsNewItems(false)).toEqual(WHATS_NEW.items);
    expect(whatsNewItems(true)).toEqual([...WHATS_NEW.items, ...WHATS_NEW_1_1]);
  });
});
