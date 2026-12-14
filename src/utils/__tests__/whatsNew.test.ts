import { WHATS_NEW } from '../../constants/whatsNew';
import { getLocation } from '../../data/locations';
import { isLocationReleased, restoreRelease } from '../../constants/release';
import { CREW_HIRE_LEVEL } from '../crewRules';
import { crewMembers } from '../../data/crew';

describe("What's New", () => {
  beforeEach(() => restoreRelease());

  test('names the Jewelers and the level that opens them', () => {
    const jewelers = getLocation('jewelry');
    expect(isLocationReleased('jewelry')).toBe(true);
    const item = WHATS_NEW.items.find(i => i.heading === jewelers.name);
    expect(item?.text).toContain(`Level ${jewelers.notorietyLevel}`);
  });

  test('names every released specialist and the hiring level', () => {
    const crewText = WHATS_NEW.items.find(i => i.heading === 'New Crew')!.text;
    expect(crewText).toContain(`Level ${CREW_HIRE_LEVEL}`);
    crewMembers
      .filter(m => m.locationId && isLocationReleased(m.locationId) && m.locationId !== 'bank')
      .forEach(m => expect(crewText).toContain(m.nickname));
  });
});
