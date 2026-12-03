import { crewMembers } from '../../data/crew';
import { LOCATIONS } from '../../data/locations';
import { crewMeetLevel, crewMet, crewWorksAt } from '../crewRules';

const magpie = crewMembers.find(m => m.id === 'magpie')!;
const tico = crewMembers.find(m => m.id === 'tico')!;
const bishop = crewMembers.find(m => m.id === 'bishop')!;

describe('crewRules', () => {
  test('regular crew work every job', () => {
    expect(crewWorksAt(tico, 'bank')).toBe(true);
    expect(crewWorksAt(tico, 'jewelry')).toBe(true);
  });

  test('specialists only work their own location', () => {
    expect(crewWorksAt(magpie, 'jewelry')).toBe(true);
    expect(crewWorksAt(magpie, 'bank')).toBe(false);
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
});
