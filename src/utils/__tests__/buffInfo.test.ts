import { buffInfoFor } from '../buffInfo';

const chip = (id: string, isCrew = false) => ({ id, icon: '•', initials: 'XX', isActive: true, isPassive: true, isDisabled: false, isCrew });

describe('buffInfoFor', () => {
  test('lists items before crew and labels perks', () => {
    const list = buffInfoFor([chip('whisper', true), chip('feather-touch'), chip('stethoscope')]);
    expect(list.map(b => b.name)).toEqual(['Feather Touch', 'Stethoscope', 'Whisper']);
    expect(list.map(b => b.label)).toEqual(['perk', undefined, 'crew']);
  });

  test('skips chips that are neither an item nor crew', () => {
    expect(buffInfoFor([chip('not-a-thing')])).toEqual([]);
  });
});
