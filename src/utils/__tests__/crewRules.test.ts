import { crewMembers } from '../../data/crew';
import { crewScouted, crewWorksAt } from '../crewRules';

const magpie = crewMembers.find(m => m.id === 'magpie')!;
const tico = crewMembers.find(m => m.id === 'tico')!;

describe('crewRules', () => {
  test('regular crew work every job', () => {
    expect(crewWorksAt(tico, 'bank')).toBe(true);
    expect(crewWorksAt(tico, 'jewelry')).toBe(true);
    expect(crewScouted(tico, 1)).toBe(true);
  });

  test('specialists only work their own location', () => {
    expect(crewWorksAt(magpie, 'jewelry')).toBe(true);
    expect(crewWorksAt(magpie, 'bank')).toBe(false);
  });

  test('specialists can be hired once their location is scouted', () => {
    expect(crewScouted(magpie, 3)).toBe(false);
    expect(crewScouted(magpie, 4)).toBe(true);
  });

  test('every specialist without art still has a nickname for its placeholder', () => {
    for (const m of crewMembers.filter(c => !c.imageSource)) expect(m.nickname.length).toBeGreaterThan(0);
  });
});
